import { Router } from "express";
import Project from "../models/Project.js";
import Attachment from "../models/Attachment.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { decrypt } from "../services/secrets.js";
import { userKeys } from "../services/llm.js";
import { runTest } from "../services/tests.js";
import { askPanel, scopeLabel } from "../services/chat.js";
import { generateSegments, generateAllPersonas, evaluatePersonas } from "../services/agents.js";
import { clarify, MAX_QUESTIONS } from "../services/intake.js";
import { generateAssumptions, testAssumptions, shape, STATUSES, MAX_ASSUMPTIONS } from "../services/assumptions.js";
import { BUSINESS_MODELS, clip, sourceText } from "../services/guardrails.js";
import { rejectGibberish, gibberishReason } from "../services/gibberish.js";

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

r.use(requireAuth);

// Run the rest of the request with the user's own Groq keys available to the LLM client.
r.use(async (req, _res, next) => {
  try {
    const u = await User.findById(req.user.id).select("apiKeys");
    const groq = (u?.apiKeys || []).filter((k) => k.provider === "groq").map((k) => decrypt(k.enc)).filter(Boolean);
    userKeys.run({ groq }, next);
  } catch (e) { next(e); }
});

async function owned(req) {
  let p;
  try {
    p = await Project.findOne({ _id: req.params.id, owner: req.user.id });
  } catch (e) {
    if (e.name !== "CastError") throw e;
  }
  if (!p) {
    const err = new Error("Project not found");
    err.status = 404;
    throw err;
  }
  return p;
}

const bad = (msg, status = 400, code) => { const e = new Error(msg); e.status = status; if (code) e.code = code; throw e; };

// Everything a project needs the model to know besides the brief: the founder's confirmed business model and their answers.
// A project without a business model cannot be analysed: the AI is never allowed to guess it.
function needModel(p) {
  if (!p.businessModel) bad("Choose whether this project is B2B or B2C first.", 409, "MODEL_REQUIRED");
  return { businessModel: p.businessModel, clarifications: (p.clarifications || []).map((c) => c.toObject()) };
}

// Validates the brief the founder submitted. Business model is mandatory. Unanswered questions are recorded as "unknown".
function readBrief(body) {
  const input = String(body.input || "").trim();
  if (!input) bad("Input is required");
  if (input.length > 30000) bad("That brief is too long. Keep it under 30,000 characters.");
  rejectGibberish(input, "brief", { minWords: 4 }); // nonsense never reaches the model
  const businessModel = String(body.businessModel || "").toLowerCase();
  if (!BUSINESS_MODELS.includes(businessModel)) bad("Choose whether this is B2B or B2C.", 400, "MODEL_REQUIRED");
  const inputType = ["description", "prd"].includes(body.inputType) ? body.inputType : "description";
  const clarifications = (Array.isArray(body.clarifications) ? body.clarifications : []).slice(0, MAX_QUESTIONS).map((c, i) => {
    let answer = c?.unknown ? "" : clip(c?.answer, 600);
    if (answer.replace(/[^\p{L}]/gu, "").length >= 4 && gibberishReason(answer)) answer = ""; // gibberish answer = "unknown"
    return { id: clip(c?.id || `q${i + 1}`, 20), question: clip(c?.question, 300), why: clip(c?.why, 200), answer, unknown: !answer };
  }).filter((c) => c.question);
  return { input, inputType, businessModel, clarifications };
}

// Home page list: a light summary per project (no full personas), enough to draw a rich card.
r.get("/", wrap(async (req, res) => {
  const list = await Project.find({ owner: req.user.id }).sort("-updatedAt")
    .select("input title imagePrompt stage businessModel assumptions.risk assumptions.status createdAt updatedAt segments.name segments.personas._id segments.personas.reaction.interestScore");
  res.json(list.map((p) => {
    const segs = p.segments || [];
    const people = segs.flatMap((s) => s.personas || []);
    const scores = people.map((x) => x.reaction?.interestScore).filter((n) => Number.isFinite(n));
    return {
      _id: p._id, input: p.input, title: p.title || "", imagePrompt: p.imagePrompt || "", stage: p.stage,
      createdAt: p.createdAt, updatedAt: p.updatedAt,
      businessModel: p.businessModel || null,
      assumptionCount: (p.assumptions || []).length,
      highRiskCount: (p.assumptions || []).filter((a) => a.risk === "high" && !["supported", "refuted"].includes(a.status)).length,
      segmentNames: segs.map((s) => s.name).filter(Boolean),
      personaCount: people.length,
      avgScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
    };
  }));
}));

r.get("/:id", wrap(async (req, res) => res.json(await owned(req))));

r.delete("/:id", wrap(async (req, res) => {
  const p = await owned(req);
  await Attachment.deleteMany({ project: p._id });
  await p.deleteOne();
  res.json({ ok: true, _id: p._id });
}));

// Step 0: before anything is analysed, find out what the founder has not told us. Nothing is saved.
r.post("/intake", wrap(async (req, res) => {
  const { input, inputType, businessModel } = readBrief({ ...req.body, clarifications: [] });
  res.json(await clarify(input, inputType, businessModel));
}));

// Step 1: brief + confirmed business model + answers -> segments AND assumptions
r.post("/", wrap(async (req, res) => {
  const { input, inputType, businessModel, clarifications } = readBrief(req.body);
  const ctx = { businessModel, clarifications };
  const [gen, asm] = await Promise.all([generateSegments(input, inputType, ctx), generateAssumptions(input, ctx)]);
  res.json(await Project.create({
    owner: req.user.id, input, inputType, businessModel, clarifications,
    title: gen.title, imagePrompt: gen.imagePrompt, segments: gen.segments,
    assumptions: asm.assumptions, gaps: asm.gaps, stage: "assumptions",
  }));
}));

// Rename the project (the heading is editable). An empty title is rejected.
r.put("/:id/title", wrap(async (req, res) => {
  const title = String(req.body.title || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!title) return res.status(400).json({ error: "Title can't be empty" });
  const p = await owned(req);
  p.title = title;
  p.titleEdited = true;
  await p.save();
  res.json({ _id: p._id, title: p.title, titleEdited: true });
}));

// Step 2: save user-edited segments (add / rename / delete)
r.put("/:id/segments", wrap(async (req, res) => {
  const p = await owned(req);
  p.segments = req.body.segments.map(({ name, oneLiner }) => ({ name, oneLiner, personas: [] }));
  p.stage = "segments";
  res.json(await p.save());
}));

// Step 3: 3 personas per segment
r.post("/:id/personas", wrap(async (req, res) => {
  const p = await owned(req);
  const results = await generateAllPersonas(p.input, p.segments, needModel(p));
  p.segments.forEach((s, i) => (s.personas = results[i]));
  // New people mean the old panel results no longer apply. The founder's own notes and statuses are kept.
  p.assumptions.forEach((a) => { a.signal = undefined; a.plan = undefined; });
  p.assumptionReport = undefined;
  p.stage = "personas";
  res.json(await p.save());
}));

// Step 4: evaluate reactions
r.post("/:id/evaluate", wrap(async (req, res) => {
  const p = await owned(req);
  const ctx = needModel(p);
  const results = await Promise.all(p.segments.map((s) => evaluatePersonas(p.input, s, ctx)));
  p.segments.forEach((s, si) => results[si].forEach((rx) => { if (s.personas[rx.i]) s.personas[rx.i].reaction = rx; }));
  p.stage = "evaluated";
  res.json(await p.save());
}));

// ---- Assumptions ----
// Re-extract the assumptions from the brief (also how projects made before this feature get theirs).
r.post("/:id/assumptions/generate", wrap(async (req, res) => {
  const p = await owned(req);
  const asm = await generateAssumptions(p.input, needModel(p));
  p.assumptions = asm.assumptions;
  p.gaps = asm.gaps;
  p.assumptionReport = undefined;
  res.json(await p.save());
}));

// Save the founder's edits (add / rewrite / re-rate / delete). Results survive only for assumptions whose wording and category did not change.
r.put("/:id/assumptions", wrap(async (req, res) => {
  const p = await owned(req);
  const ctx = needModel(p);
  if (!Array.isArray(req.body.assumptions)) bad("Send the list of assumptions");
  const src = sourceText(p.input, ctx);
  let changed = req.body.assumptions.length !== p.assumptions.length;
  const next = req.body.assumptions.slice(0, MAX_ASSUMPTIONS).map((a) => {
    const old = a._id ? p.assumptions.id(a._id) : null;
    const f = shape({ ...a, basis: old ? old.basis : "founder" }, src);
    if (!old) { changed = true; return f; }
    const o = old.toObject();
    const same = o.statement === f.statement && o.category === f.category;
    if (!same) changed = true;
    return { _id: old._id, ...f, whyItMatters: f.whyItMatters || o.whyItMatters, status: o.status, notes: o.notes, ...(same && o.signal?.lean ? { signal: o.signal, plan: o.plan } : {}) };
  }).filter((a) => a.statement.length >= 8);
  if (!next.length) bad("Keep at least one assumption (8 characters or more).");
  p.assumptions = next;
  if (changed) p.assumptionReport = undefined;
  if (p.stage === "assumptions") p.stage = "segments";
  res.json(await p.save());
}));

// Run the simulated panel against every assumption, then write the real-world validation plan.
r.post("/:id/assumptions/test", wrap(async (req, res) => {
  const p = await owned(req);
  const ctx = needModel(p);
  if (!p.assumptions.length) bad("Add some assumptions first");
  if (!p.segments.some((s) => s.personas?.length)) bad("Write the personas first");
  const out = await testAssumptions(p.input, p.segments, p.assumptions, ctx);
  out.items.forEach((it, i) => { p.assumptions[i].signal = it.signal; p.assumptions[i].plan = it.plan; });
  const testFirst = p.assumptions
    .filter((a) => ["untested", "researching"].includes(a.status))
    .sort((x, y) => y.riskScore - x.riskScore).slice(0, 3).map((a) => String(a._id));
  p.assumptionReport = { headline: out.headline, testFirst, at: new Date(), planError: out.planError };
  p.markModified("assumptionReport");
  res.json(await p.save());
}));

// The founder logs what they learned from real research: a status and notes.
r.patch("/:id/assumptions/:aid", wrap(async (req, res) => {
  const p = await owned(req);
  const a = p.assumptions.id(req.params.aid);
  if (!a) bad("Assumption not found", 404);
  if (req.body.status !== undefined) {
    if (!STATUSES.includes(req.body.status)) bad("Invalid status");
    a.status = req.body.status;
  }
  if (req.body.notes !== undefined) a.notes = clip(req.body.notes, 1500);
  await p.save();
  res.json(a);
}));

// Test lab: run one question / feature / price / message past the WHOLE panel; everyone reacts on their own.
r.post("/:id/tests", wrap(async (req, res) => {
  const p = await owned(req);
  const prompt = String(req.body.prompt || "").trim().slice(0, 2000);
  if (!prompt) return res.status(400).json({ error: "Write what you want to test" });
  rejectGibberish(prompt, "test");
  if (!p.segments.some((s) => s.personas?.length)) return res.status(400).json({ error: "Write the personas first" });
  const result = await runTest(p.input, p.segments, prompt, needModel(p));
  p.tests.push(result);
  if (p.tests.length > 30) p.tests.splice(0, p.tests.length - 30); // keep the latest 30
  await p.save();
  res.json(p.tests[p.tests.length - 1]);
}));

r.delete("/:id/tests/:testId", wrap(async (req, res) => {
  const p = await owned(req);
  p.tests.pull({ _id: req.params.testId });
  await p.save();
  res.json({ ok: true });
}));

   // ---- Interview: one shared chat per project. Ask everyone, a segment, or specific people; screenshots allowed. ----
const IMG = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;
const MAX_IMAGES = 4, MAX_IMAGE_BYTES = 3_000_000, MAX_TURNS = 60;

r.post("/:id/chat", wrap(async (req, res) => {
  const p = await owned(req);
  const question = String(req.body.question || "").trim().slice(0, 1000);
  if (!question) return res.status(400).json({ error: "Write a question" });
  rejectGibberish(question, "question");

  const urls = (Array.isArray(req.body.images) ? req.body.images : []).slice(0, MAX_IMAGES);
  const parsed = urls.map((u) => {
    const m = IMG.exec(String(u));
    if (!m) return null;
    const data = Buffer.from(m[2], "base64");
    return data.length <= MAX_IMAGE_BYTES ? { mime: m[1], data, url: String(u) } : null;
  });
  if (parsed.some((x) => !x)) return res.status(400).json({ error: "Screenshots must be PNG, JPEG, WebP or GIF images under 3 MB each" });

  const everyone = p.segments.flatMap((s) => s.personas);
  const known = new Set(everyone.map((x) => String(x._id)));
  const ids = new Set((Array.isArray(req.body.personaIds) ? req.body.personaIds : []).map(String).filter((id) => known.has(id)));
  if (!ids.size) return res.status(400).json({ error: "Choose who to ask" });

  // Ask first, store the screenshots only once there is an answer, so a failed call leaves nothing behind.
  const replies = await askPanel(p.input, p.segments, ids, question, parsed.map((x) => x.url), p.chat.slice(-12), needModel(p));
  const saved = parsed.length ? await Attachment.insertMany(parsed.map((x) => ({ project: p._id, mime: x.mime, data: x.data, size: x.data.length }))) : [];

  p.chat.push({ question, to: scopeLabel(p.segments, ids), imageIds: saved.map((a) => String(a._id)), replies });
  if (p.chat.length > MAX_TURNS) {
    const dropped = p.chat.splice(0, p.chat.length - MAX_TURNS).flatMap((t) => t.imageIds);
    if (dropped.length) await Attachment.deleteMany({ project: p._id, _id: { $in: dropped } });
  }
  await p.save();
  res.json(p.chat[p.chat.length - 1]);
}));

r.delete("/:id/chat/:turnId", wrap(async (req, res) => {
  const p = await owned(req);
  const t = p.chat.id(req.params.turnId);
  if (t?.imageIds?.length) await Attachment.deleteMany({ project: p._id, _id: { $in: t.imageIds } });
  p.chat.pull({ _id: req.params.turnId });
  await p.save();
  res.json({ ok: true });
}));

// Screenshots are served only to the project's owner (the session cookie is sent with <img> requests).
r.get("/:id/attachments/:attId", wrap(async (req, res) => {
  const p = await owned(req);
  let a = null;
  try { a = await Attachment.findOne({ _id: req.params.attId, project: p._id }); }
  catch (e) { if (e.name !== "CastError") throw e; }
  if (!a) return res.status(404).json({ error: "Not found" });
  res.set({ "Content-Type": a.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" }).send(a.data);
}));

// Edit the brief or the business model: rebuilds segments and assumptions and resets the project to the first stage.
r.put("/:id/input", wrap(async (req, res) => {
  const { input, inputType, businessModel, clarifications } = readBrief(req.body);
  const p = await owned(req);
  const ctx = { businessModel, clarifications };
  const [gen, asm] = await Promise.all([generateSegments(input, inputType, ctx), generateAssumptions(input, ctx)]);
  p.segments = gen.segments;
  p.imagePrompt = gen.imagePrompt;
  if (!p.titleEdited) p.title = gen.title; // never overwrite a title the user typed themselves
  p.input = input;
  p.inputType = inputType;
  p.businessModel = businessModel;
  p.clarifications = clarifications;
  p.assumptions = asm.assumptions;
  p.gaps = asm.gaps;
  p.assumptionReport = undefined;
  p.stage = "assumptions";
  res.json(await p.save());
}));

export default r;