import { askJson } from "./llm.js";
import { briefOf, fence, clip, noUrls, noInventedStats, sourceText, assertAccepted, REFUSAL_RULE } from "./guardrails.js";

const str = (v) => (v == null ? "" : String(v).trim());
const list = (v, max = 6) => (Array.isArray(v) ? v : typeof v === "string" && v.trim() ? [v] : []).map(str).filter(Boolean).slice(0, max);
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined; };
const plain = (x) => (x?.toObject ? x.toObject() : x);

export const CATEGORIES = ["desirability", "viability", "feasibility", "go-to-market"];
export const EVIDENCE = ["none", "weak", "some"];
export const STATUSES = ["untested", "researching", "supported", "refuted"];
export const MAX_ASSUMPTIONS = 12;

// How far a panel of simulated people can speak to each kind of assumption.
// Feasibility (can it be built or delivered?) is not something customers can judge, so it is never simulated.
export const PANEL_FIT = { desirability: "good", viability: "partial", "go-to-market": "partial", feasibility: "none" };

// ---- scoring is done here, never by the model ----
const GAP = { none: 3, weak: 2, some: 1 };
export function score({ importance, evidence }) {
  const imp = num(importance, 1, 5) ?? 3;
  const ev = EVIDENCE.includes(evidence) ? evidence : "none";
  const riskScore = imp * GAP[ev];
  return { importance: imp, evidence: ev, riskScore, risk: riskScore >= 10 ? "high" : riskScore >= 5 ? "medium" : "low" };
}

// Fields every assumption carries, whoever wrote it. Used for AI output and for founder edits.
export function shape(a, src = "") {
  const category = CATEGORIES.includes(str(a.category).toLowerCase()) ? str(a.category).toLowerCase() : "desirability";
  const basis = ["stated", "implied", "founder"].includes(a.basis) ? a.basis : "implied";
  return {
    statement: clip(noUrls(a.statement), 400),
    category, basis,
    whyItMatters: clip(noInventedStats(noUrls(a.whyItMatters), src), 300),
    panelFit: PANEL_FIT[category],
    ...score(a),
  };
}

// What to look for, per business model. These are prompts to the model to CHECK, not assumptions to add.
const HINTS = {
  b2b: `Areas to consider ONLY where the material gives a reason: a budget owner exists and will approve spend; the champion and the buyer want the same thing; switching from the current tool or spreadsheet is worth the effort; security, compliance or integration review will not block it; a pilot turns into a paid contract; the sales cycle is survivable; the target buyers can be reached.`,
  b2c: `Areas to consider ONLY where the material gives a reason: the problem is felt often enough; people will change a habit; they will pay when free or cheaper options exist; they will come back after the first use; they will trust a new brand; the channels that reach them cost an acceptable amount.`,
};

// ---------------- Agent: assumption extractor ----------------
export async function generateAssumptions(input, ctx) {
  const out = await askJson("assumer",
`You are a startup risk analyst using assumption mapping. List the things that must be TRUE for this business to work, so the founder knows what to go and check. You are not judging whether the idea is good.
${HINTS[ctx.businessModel]}
Rules:
- Give 6 to 8 assumptions. Each is one plain, testable sentence about customers, price, delivery or reach. Write only what the material supports. If the founder has not said who, how much or where, do not invent it: leave it out of the sentence and put the missing fact in "gaps".
- "category" is one of desirability (customers have the problem and want this solution), viability (they will pay and the money can work), feasibility (it can be built or delivered), go-to-market (customers can be reached at acceptable effort). Cover each category the material gives something to say about.
- "basis" is "stated" if the founder says it outright, or "implied" if the idea only works when it is true but the founder did not say it. Do not add assumptions about things the idea does not touch.
- "importance" is 1-5: 5 means the whole idea fails if this is false.
- "evidence" is "none", "weak" or "some", judged ONLY from evidence the founder reports (their own interviews, sales, pilots, waitlists, usage). The founder's belief or enthusiasm is not evidence. If none is reported, use "none".
- "whyItMatters" is one sentence on what breaks if the assumption is false.
- "gaps" lists up to 6 facts missing from the material that you did NOT fill in. Each is a short question the founder could answer.
${REFUSAL_RULE}
Format: {"assumptions":[{"statement":"","category":"","basis":"","importance":1,"evidence":"","whyItMatters":""}],"gaps":[""]}`,
    briefOf(input, ctx),
    3000
  );
  assertAccepted(out);
  const src = sourceText(input, ctx);
  const items = (Array.isArray(out.assumptions) ? out.assumptions : [])
    .map((a) => shape(a, src))
    .filter((a) => a.statement.length > 8)
    .sort((x, y) => y.riskScore - x.riskScore)
    .slice(0, 8);
  if (!items.length) throw new Error("The model did not return any assumptions. Try again.");
  return { assumptions: items, gaps: list(out.gaps, 6).map((g) => clip(noUrls(g), 240)) };
}

// ---------------- Agent: panel stress test ----------------
const slimPerson = (p, i) => { const { _id, reaction, dayInLife, ...rest } = plain(p); return { i, ...rest }; };

const TEST_SYSTEM = `You simulate how each person on a panel would answer, from their own life, to a list of ASSUMPTIONS the founder is making. For each assumption and each person, say whether it is true for THAT person, judged only from their profile and the founder's material.
- "stance" is "holds" (true for them), "unsure" (it depends, or they cannot know), or "fails" (not true for them).
- Judge from the profile, not from politeness. Do not make everyone agree, and do not invent doubt the profile does not support.
- If an assumption turns on something a customer cannot know (costs, technology, competitors, regulation), answer "unsure" and say why.
- Where the fit is "partial" (viability, go-to-market), speak only to what this person would do with their own money, time or approval (in B2B: what they could approve or would champion). Do not judge the business's economics.
- If the material does not give a fact the person would need (such as the price), they say it is unclear to them. Never invent product details.
- "reason" is 1-2 sentences in the first person, citing a specific detail from their profile. No statistics.
Format: {"checks":[{"a":0,"i":0,"stance":"holds|unsure|fails","reason":""}]}`;

const STANCES = ["holds", "unsure", "fails"];

// Returns, per assumption (same order as input), the rows of what each person said. Not-testable ones get [].
async function runPanel(input, segments, assumptions, ctx) {
  const segs = segments.map(plain);
  const testable = assumptions.map((a, idx) => ({ a: idx, statement: a.statement, category: a.category, fit: a.panelFit })).filter((x) => x.fit !== "none");
  const rows = assumptions.map(() => []);
  if (!testable.length) return rows;
  const valid = new Set(testable.map((t) => t.a));
  const src = sourceText(input, ctx);

  const jobs = segs.map(async (seg, si) => {
    if (!seg.personas?.length) return;
    const out = await askJson("tester", TEST_SYSTEM,
      `${briefOf(input, ctx)}\n\n${fence("assumptions", JSON.stringify(testable))}\n\n${fence("personas", JSON.stringify(seg.personas.map(slimPerson)))}`,
      Math.min(7000, seg.personas.length * testable.length * 110 + 600));
    (Array.isArray(out.checks) ? out.checks : []).forEach((c) => {
      const a = Number(c.a), p = seg.personas[Number(c.i)];
      if (!valid.has(a) || !p) return;
      const stance = STANCES.includes(str(c.stance).toLowerCase()) ? str(c.stance).toLowerCase() : "unsure";
      rows[a].push({
        personaId: String(p._id), name: p.name, segment: seg.name, segmentIndex: si, stance,
        reason: clip(noInventedStats(noUrls(c.reason), src), 400) || "(no reason given)",
      });
    });
  });
  const settled = await Promise.allSettled(jobs);
  if (settled.every((s) => s.status === "rejected")) throw settled[0].reason;
  settled.forEach((s, si) => { if (s.status === "rejected") console.warn(`[assumption test] segment ${si} failed: ${s.reason?.message}`); });
  return rows;
}

// ---- the lean is computed here, never by the model, and is never stronger than "leans true" ----
export function summarise(rows, fit) {
  const counts = { holds: 0, unsure: 0, fails: 0 };
  rows.forEach((r) => counts[r.stance]++);
  let lean;
  if (fit === "none") lean = "not_testable";
  else if (rows.length < 3) lean = "unclear";
  else if (counts.fails / rows.length >= 0.5) lean = "leans_false";
  else if (counts.holds / rows.length >= 0.67 && counts.fails === 0) lean = "leans_true";
  else lean = "contested";
  return { counts, lean };
}

// ---------------- Agent: validation planner ----------------
const METHODS = {
  b2b: `Choose methods a founder can run with real buyers: problem-discovery calls with people in the target role; budget-owner interviews; a letter of intent or paid-pilot request; a security or procurement walkthrough with a real buyer; asking customers how they handle the incumbent tool today; a small outbound test (cold email or LinkedIn) measuring replies and meetings booked; a concierge pilot done by hand; desk research on public sources.`,
  b2c: `Choose methods a founder can run with real people: customer interviews about past behaviour; a landing page with a price (smoke test); a waitlist or pre-order; a short survey to a recruited sample; a concierge or manual MVP; a fake-door test; a small paid-ad test; an observation or diary study; desk research on public sources.`,
};

const PLAN_SYSTEM = (bm) => `You are a lean-startup coach. A simulated panel has been run against each assumption, but simulated people are NOT evidence. Your job is to tell the founder what they must verify in the real world, and how, before spending time and money.
${METHODS[bm]}
For EVERY assumption listed, write:
- "read": 1-2 sentences on what the simulated panel suggests and why. Say plainly that it is a simulation. If the lean is "not_testable" or "unclear", say the panel cannot settle it and what real research is needed instead. Do not call anything validated.
- "method": one method from the list above.
- "who": the specific kind of real people to recruit and where a founder can find them. No made-up names or organisations.
- "how": one or two sentences on exactly what to do.
- "questions": up to 3 questions to ask, about past behaviour and real decisions, never "would you use this?".
- "successSignal": an observable real-world result that would raise confidence (a commitment, a payment, a booking, a signed pilot), written as a SUGGESTED TARGET the founder should set for themselves. Do not cite industry benchmarks or conversion rates.
- "killSignal": the observable result that should make the founder rethink or drop this assumption.
- "effort": "hours", "days" or "weeks".
Also write "headline": one sentence on the overall picture, with no praise and no prediction.
Format: {"headline":"","plans":[{"a":0,"read":"","method":"","who":"","how":"","questions":[""],"successSignal":"","killSignal":"","effort":"hours|days|weeks"}]}`;

async function plan(input, assumptions, signals, ctx) {
  const slim = assumptions.map((a, idx) => ({
    a: idx, statement: a.statement, category: a.category, risk: a.risk, evidenceSoFar: a.evidence, panelFit: a.panelFit,
    lean: signals[idx].lean, counts: signals[idx].counts,
    pushback: signals[idx].rows.filter((r) => r.stance !== "holds").slice(0, 3).map((r) => `${r.name}: ${r.reason}`),
  }));
  const out = await askJson("planner", PLAN_SYSTEM(ctx.businessModel),
    `${briefOf(input, ctx)}\n\n${fence("assumptions", JSON.stringify(slim))}`, Math.min(7000, assumptions.length * 450 + 500));
  const src = sourceText(input, ctx);
  const plans = new Map();
  (Array.isArray(out.plans) ? out.plans : []).forEach((p) => {
    const a = Number(p.a);
    if (!Number.isInteger(a) || a < 0 || a >= assumptions.length) return;
    plans.set(a, {
      read: clip(noInventedStats(noUrls(p.read), src), 500),
      method: clip(noUrls(p.method), 160), who: clip(noUrls(p.who), 300), how: clip(noUrls(p.how), 400),
      questions: list(p.questions, 3).map((q) => clip(noUrls(q), 240)),
      successSignal: clip(noUrls(p.successSignal), 300), killSignal: clip(noUrls(p.killSignal), 300),
      effort: ["hours", "days", "weeks"].includes(str(p.effort).toLowerCase()) ? str(p.effort).toLowerCase() : "days",
    });
  });
  return { headline: clip(noInventedStats(noUrls(out.headline), src), 300), plans };
}

// ---------------- Entry point ----------------
// Returns one update per assumption (same order) plus a report. A failed planner still saves the panel results.
export async function testAssumptions(input, segments, assumptions, ctx) {
  const asm = assumptions.map(plain);
  const rows = await runPanel(input, segments, asm, ctx);
  const signals = asm.map((a, i) => ({ rows: rows[i], ...summarise(rows[i], a.panelFit) }));

  let planned = { headline: "", plans: new Map() }, planError = "";
  try { planned = await plan(input, asm, signals, ctx); }
  catch (e) { planError = e.message; console.warn(`[assumption plan] failed: ${e.message}`); }

  const items = asm.map((a, i) => {
    const p = planned.plans.get(i);
    return {
      signal: { checks: rows[i], counts: signals[i].counts, lean: signals[i].lean, testedAt: new Date(), read: p?.read || (a.panelFit === "none" ? "Customers cannot judge this. It needs real research." : "") },
      plan: p ? { method: p.method, who: p.who, how: p.how, questions: p.questions, successSignal: p.successSignal, killSignal: p.killSignal, effort: p.effort } : undefined,
    };
  });
  return { items, headline: planned.headline, planError };
}