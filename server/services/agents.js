import { askJson } from "./llm.js";
import { briefOf, assertAccepted, REFUSAL_RULE } from "./guardrails.js";

// ---- helpers: free models return messy JSON, so coerce everything to the schema ----
const str = (v) => (v == null ? "" : String(v).trim());
const list = (v, max = 6) =>
  (Array.isArray(v) ? v : typeof v === "string" && v.trim() ? [v] : []).map(str).filter(Boolean).slice(0, max);
const num = (v, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined;
};

function cleanPersona(p = {}) {
  return {
    name: str(p.name), age: num(p.age, 1, 110), gender: str(p.gender), occupation: str(p.occupation),
    company: str(p.company), buyingRole: str(p.buyingRole),
    location: str(p.location), education: str(p.education), household: str(p.household), income: str(p.income),
    tagline: str(p.tagline), bio: str(p.bio), quirk: str(p.quirk), selfQuote: str(p.selfQuote),
    personality: list(p.personality, 6), values: list(p.values, 5),
    goals: list(p.goals), motivations: list(p.motivations), painPoints: list(p.painPoints), behaviors: list(p.behaviors),
    dayInLife: (Array.isArray(p.dayInLife) ? p.dayInLife : [])
      .map((d) => (typeof d === "string" ? { time: "", moment: str(d) } : { time: str(d?.time), moment: str(d?.moment) }))
      .filter((d) => d.moment).slice(0, 7),
    tools: list(p.tools, 8), hangouts: list(p.hangouts, 6), influences: list(p.influences, 5),
    currentSolution: str(p.currentSolution), buyingStyle: str(p.buyingStyle), techComfort: num(p.techComfort, 1, 5),
  };
}

// Agent 1: segmenter. Also names the project and describes a cover picture, in the same call (no extra cost).
const fallbackTitle = (input = "") => {
  const l = input.trim().split("\n")[0].replace(/^#+\s*/, "");
  return l.length > 50 ? l.slice(0, 47) + "…" : l || "Untitled project";
};
export async function generateSegments(input, inputType, ctx) {
  const b2b = ctx.businessModel === "b2b";
  const out = await askJson("segmenter",
    `You are a product researcher. From the ${inputType === "prd" ? "PRD" : "product description"}, do three things. (1) Write "title": a clear, specific project name of 2-6 words (like a product or campaign name, Title Case, no quotes, no trailing punctuation; do not just copy the first sentence). (2) Write "imagePrompt": one sentence of 12-25 words describing a single illustration that captures what the product is and who uses it (concrete objects, setting and mood; no text, no logos, no brand names, no real people). (3) Identify exactly 3 major, clearly distinct target ${b2b ? "organisation segments (types of company or institution by industry, size and situation; the people inside them come later)" : "customer segments (groups of people by situation, need and behaviour)"}. Base them ONLY on the material and the founder's answers. If the material does not say who the customer is, do not invent a market: choose the three most clearly supported groups and keep each description to what is stated. Each segment gets a short name and ONE line describing who they are and what they need. ${REFUSAL_RULE} Format: {"title":"","imagePrompt":"","segments":[{"name":"","oneLiner":""}]}`,
    briefOf(input, ctx),
    1500
  );
  assertAccepted(out);
  const segments = (Array.isArray(out.segments) ? out.segments : []).slice(0, 3).map((x) => ({ name: str(x?.name), oneLiner: str(x?.oneLiner) })).filter((x) => x.name);
  if (!segments.length) throw new Error("The model did not return any segments");
  return {
    title: str(out.title).replace(/^["'“]+|["'”.]+$/g, "").slice(0, 80) || fallbackTitle(input),
    imagePrompt: str(out.imagePrompt).slice(0, 300),
    segments,
  };
}

// Agent 2: persona writer. ONE persona per call, so a whole project runs 9 small calls in parallel
// instead of 3 big ones (wall time = time to write one persona, not three). Because the calls are
// independent, each gets its own slot (attitude, age band, income) so the three still differ.
export const PERSONAS_PER_SEGMENT = 3;

// Each call writes one persona independently, so each gets its own slot to keep the three different.
// B2C slots vary attitude, age and income. B2B slots are the three roles in a buying decision.
const SLOTS = {
  b2c: [
    { attitude: "keen on the product", age: "20s to early 30s", income: "modest for their city" },
    { attitude: "skeptical of the product", age: "mid 40s to 60s", income: "comfortable for their city" },
    { attitude: "undecided, somewhere in between", age: "mid 30s to early 40s", income: "middle for their city" },
  ],
  b2b: [
    { role: "economic buyer, who controls or signs off the budget", attitude: "open to it but accountable for the spend", seniority: "senior" },
    { role: "champion or day-to-day user, who would live with it", attitude: "keen on it", seniority: "mid-level" },
    { role: "gatekeeper or skeptic (IT, security, finance, procurement or operations, whichever fits the product)", attitude: "skeptical of it", seniority: "mid to senior" },
  ],
};

const PERSONA_COMMON = `You write deeply realistic personas, the kind a seasoned UX researcher builds after dozens of real interviews. Write exactly 1 persona inside the given segment, fitting the slot you are given. Make them feel like a real person: messy, specific and a little contradictory. Use concrete details (routines, times of day, tools, worries) instead of generalities. No stereotypes, no marketing language, no filler. Lists hold 3-5 specific items each. Their day-in-the-life has exactly 5 moments with clock times, and each moment should touch the need the product addresses.
WHAT IS GIVEN VERSUS INVENTED: facts about the PRODUCT (price, features, how it is sold) and about the MARKET (country, city) come only from the founder's material and answers. If a country or city is not given, set "location" to "Not specified" and do not name local neighbourhoods, local brands or currencies; describe things generically. The person's own life details are fictional and may be invented, but must fit the segment and must not rely on stereotypes.`;

const SHARED_FIELDS = `"name":"","age":0,"gender":"","tagline":"one line on who they are","bio":"5-6 sentences: background, how they got here, what life or work is like now, what they care about","quirk":"one oddly specific habit or contradiction","selfQuote":"something they would say about their situation, in their own voice","personality":[""],"values":[""],"goals":[""],"motivations":[""],"painPoints":[""],"behaviors":[""],"dayInLife":[{"time":"7:10 am","moment":""}],"tools":["apps, devices, brands, stores they use"],"hangouts":["where they spend time or get information, online and offline"],"influences":["who or what they trust when choosing"],"currentSolution":"how they handle this need today and what annoys them about it","buyingStyle":"how they research, decide and pay","techComfort":1`;

const PERSONA_SYSTEM = {
  b2c: `${PERSONA_COMMON} Format: {"persona":{${SHARED_FIELDS},"occupation":"job title and kind of employer","location":"neighbourhood, city, country, or Not specified","education":"","household":"who they live with, dependents","income":"rough range, in local currency only if the country is given"}} where techComfort is 1 (low) to 5 (high).`,
  b2b: `${PERSONA_COMMON} This is a B2B product: write a professional who works inside a target organisation of the given segment, and who plays the buying role in your slot. "buyingRole" is one of: economic buyer, champion, end user, gatekeeper. Format: {"persona":{${SHARED_FIELDS},"occupation":"job title","company":"the kind of organisation they work for: industry, rough size, situation (no real company names)","buyingRole":"","location":"city, country, or Not specified","education":"professional background","household":"who they report to and who reports to them","income":"what they can approve alone and what needs sign-off, described without amounts unless the material gives them"}} where techComfort is 1 (low) to 5 (high).`,
};

export async function generatePersona(input, seg, slotIndex, ctx) {
  const slots = SLOTS[ctx.businessModel];
  const slot = slots[slotIndex % slots.length];
  const slotText = ctx.businessModel === "b2b"
    ? `SLOT: buying role: ${slot.role}. Attitude to the product: ${slot.attitude}. Seniority: ${slot.seniority}.`
    : `SLOT: attitude to the product: ${slot.attitude}. Age: ${slot.age}. Income: ${slot.income}.`;
  const out = await askJson("persona", PERSONA_SYSTEM[ctx.businessModel],
    `${briefOf(input, ctx)}\n\nSEGMENT: ${seg.name}\nONE-LINER: ${seg.oneLiner}\n\n${slotText}`,
    2500
  );
  const persona = out.persona || out.personas?.[0] || out;
  if (!persona || typeof persona !== "object" || !persona.name) throw new Error("persona reply had no persona");
  return cleanPersona(persona);
}

// All personas for all segments at once. Returns one array of personas per segment, in order.
export async function generateAllPersonas(input, segments, ctx) {
  const jobs = segments.flatMap((seg, si) =>
    Array.from({ length: PERSONAS_PER_SEGMENT }, (_, k) => generatePersona(input, seg, k, ctx).then((p) => ({ si, k, p })))
  );
  const done = await Promise.all(jobs);
  const bySeg = segments.map(() => []);
  done.forEach(({ si, k, p }) => (bySeg[si][k] = p));
  return bySeg;
}

// Agent 3: evaluator (one call per segment, all 3 personas together)
export async function evaluatePersonas(input, seg, ctx) {
  const slim = seg.personas.map((p, i) => {
    const { _id, reaction, ...rest } = p.toObject ? p.toObject() : p;
    return { i, ...rest };
  });
  const out = await askJson("evaluator",
    `You simulate how each persona honestly reacts to the product, using everything in their profile (budget or budget authority, habits, current solution, worries, quirks). React only to what the founder's material actually says: if something a person would need to know (such as the price or how it works) is not stated, they say it is unclear to them instead of inventing it. Be critical, not flattering: spread the scores, and let weak fits be lukewarm or negative. Quotes are first-person, in the persona's own voice, specific to their life (2-3 sentences). Format: {"reactions":[{"i":0,"sentiment":"positive|mixed|negative","interestScore":1,"wouldAdopt":"yes|maybe|no, then a short reason","quote":"","likes":[""],"concerns":[""],"winThem":"the single change that would most raise their interest"}]} where interestScore is 1-10.`,
    `${briefOf(input, ctx)}\n\nPERSONAS:\n${JSON.stringify(slim)}`,
    6000
  );
  return (Array.isArray(out.reactions) ? out.reactions : []).map((r) => {
    const s = str(r.sentiment).toLowerCase();
    return {
      i: Number(r.i),
      sentiment: ["positive", "mixed", "negative"].includes(s) ? s : "mixed",
      interestScore: num(r.interestScore, 1, 10) ?? 5,
      wouldAdopt: str(r.wouldAdopt), quote: str(r.quote),
      likes: list(r.likes), concerns: list(r.concerns), winThem: str(r.winThem),
    };
  });
}