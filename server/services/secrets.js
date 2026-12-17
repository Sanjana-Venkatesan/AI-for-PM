import crypto from "node:crypto";

// AES-256-GCM, so saved API keys are not readable straight from the database. The encryption key comes from
// KEY_ENCRYPTION_SECRET (preferred) or falls back to JWT_SECRET. Changing that secret makes saved keys unreadable.
const secret = () => {
  const s = process.env.KEY_ENCRYPTION_SECRET || process.env.JWT_SECRET;
  if (!s) throw new Error("Set JWT_SECRET (or KEY_ENCRYPTION_SECRET) in server/.env to store API keys");
  return crypto.createHash("sha256").update(s).digest();
};

export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
}

export function decrypt(blob) {
  try {
    const [iv, tag, body] = String(blob).split(".").map((x) => Buffer.from(x, "base64"));
    const d = crypto.createDecipheriv("aes-256-gcm", secret(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch {
    return null; // wrong secret or corrupted: skip this key instead of crashing the request
  }
}