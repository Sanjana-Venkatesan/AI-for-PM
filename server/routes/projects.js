import { Router } from "express";
import Project from "../models/Project.js";
import { requireAuth } from "../middleware/auth.js";
import { generateSegments, generatePersonas, evaluatePersonas } from "../services/agents.js";

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

r.use(requireAuth);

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

r.get("/", wrap(async (req, res) => {
  res.json(await Project.find({ owner: req.user.id }).sort("-createdAt").select("input stage createdAt"));
}));

r.get("/:id", wrap(async (req, res) => res.json(await owned(req))));

// Step 1: input -> segments
r.post("/", wrap(async (req, res) => {
  const { input, inputType } = req.body;
  if (!input?.trim()) return res.status(400).json({ error: "Input is required" });
  const segments = await generateSegments(input, inputType);
  res.json(await Project.create({ owner: req.user.id, input, inputType, segments }));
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
  const results = await Promise.all(p.segments.map((s) => generatePersonas(p.input, s)));
  p.segments.forEach((s, i) => (s.personas = results[i]));
  p.stage = "personas";
  res.json(await p.save());
}));

// Step 4: evaluate reactions
r.post("/:id/evaluate", wrap(async (req, res) => {
  const p = await owned(req);
  const results = await Promise.all(p.segments.map((s) => evaluatePersonas(p.input, s)));
  p.segments.forEach((s, si) => results[si].forEach((rx) => { if (s.personas[rx.i]) s.personas[rx.i].reaction = rx; }));
  p.stage = "evaluated";
  res.json(await p.save());
}));

export default r;
