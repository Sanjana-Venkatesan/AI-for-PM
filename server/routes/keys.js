import { Router } from "express";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { encrypt, decrypt } from "../services/secrets.js";
import { keyStatus } from "../services/llm.js";

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const MAX_KEYS = 20;
const httpError = (status, message) => Object.assign(new Error(message), { status });

r.use(requireAuth);

const view = (k, i) => ({ id: k._id, label: k.label || `Key ${i + 1}`, tail: k.tail, addedAt: k.addedAt, order: i + 1 });

// Ask Groq whether the key is real before saving it. Only a clear rejection (401/403) blocks saving;
// a network hiccup does not, since the key may still be fine.
async function checkGroq(key) {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10000) });
    if (res.status === 401 || res.status === 403) return "Groq rejected that key. Check that you copied the whole key.";
  } catch { /* offline or slow: save it anyway */ }
  return null;
}

r.get("/", wrap(async (req, res) => {
  const u = await User.findById(req.user.id).select("apiKeys");
  const keys = (u?.apiKeys || []).filter((k) => k.provider === "groq");
  res.json(keys.map((k, i) => {
    const key = decrypt(k.enc);
    return { ...view(k, i), status: key ? keyStatus("groq", key) : { state: "invalid", message: "Could not be decrypted. Remove it and add it again." } };
  }));
}));

r.post("/", wrap(async (req, res) => {
  const key = String(req.body.key || "").trim();
  const label = String(req.body.label || "").trim().slice(0, 40);
  if (!/^gsk_[A-Za-z0-9]{20,}$/.test(key)) throw httpError(400, "That does not look like a Groq key. They start with gsk_.");
  const u = await User.findById(req.user.id);
  if (!u) throw httpError(401, "Not signed in");
  const have = u.apiKeys.filter((k) => k.provider === "groq");
  if (have.length >= MAX_KEYS) throw httpError(400, `You can save up to ${MAX_KEYS} keys.`);
  if (have.some((k) => decrypt(k.enc) === key)) throw httpError(409, "That key is already saved.");
  const bad = await checkGroq(key);
  if (bad) throw httpError(400, bad);
  u.apiKeys.push({ provider: "groq", label, enc: encrypt(key), tail: key.slice(-4) });
  await u.save();
  const list = u.apiKeys.filter((k) => k.provider === "groq");
  res.status(201).json(view(list[list.length - 1], list.length - 1));
}));

r.put("/:id", wrap(async (req, res) => {
  const u = await User.findById(req.user.id);
  const k = u?.apiKeys.id(req.params.id);
  if (!k) throw httpError(404, "Key not found");
  k.label = String(req.body.label || "").trim().slice(0, 40);
  await u.save();
  res.json({ ok: true });
}));

r.delete("/:id", wrap(async (req, res) => {
  const u = await User.findById(req.user.id);
  const k = u?.apiKeys.id(req.params.id);
  if (!k) throw httpError(404, "Key not found");
  k.deleteOne();
  await u.save();
  res.json({ ok: true });
}));

export default r;