import { Router } from "express";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import { requireAuth, signUser } from "../middleware/auth.js";

const r = Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function publicUser(user) {
  return { id: user._id, email: user.email, name: user.name, picture: user.picture };
}

r.post("/google", wrap(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.JWT_SECRET) {
    return res.status(500).json({ error: "Google sign-in is not configured" });
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({
      idToken: req.body.credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ error: "Google sign-in failed" });
  }
  if (!payload?.sub) return res.status(401).json({ error: "Google sign-in failed" });
  const user = await User.findOneAndUpdate(
    { googleId: payload.sub },
    { email: payload.email, name: payload.name, picture: payload.picture },
    { upsert: true, new: true }
  );
  signUser(res, user);
  res.json(publicUser(user));
}));

r.get("/me", requireAuth, wrap(async (req, res) => {
  const user = await User.findById(req.user.id).select("email name picture");
  if (!user) return res.status(401).json({ error: "Not signed in" });
  res.json(publicUser(user));
}));

r.post("/logout", (_req, res) => {
  res.clearCookie("token", { httpOnly: true, sameSite: "lax", path: "/" });
  res.json({ ok: true });
});

export default r;
