import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import auth from "./routes/auth.js";
import projects from "./routes/projects.js";
import keys from "./routes/keys.js";
import { configuredProviders } from "./services/llm.js";

const app = express();

app.set("trust proxy", 1);

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  credentials: true,
}));
app.use(cookieParser());
// Interview questions can carry screenshots (up to 4, about 1.5 MB each once the browser has shrunk them).
// This runs first, so the 2 MB default below applies to every other route.
const bigJson = express.json({ limit: "12mb" });
app.use("/api/projects", (req, res, next) => (req.method === "POST" && /^\/[^/]+\/chat$/.test(req.path) ? bigJson(req, res, next) : next()));
app.use(express.json({ limit: "2mb" }));
app.use("/api/auth", auth);
app.use("/api/keys", keys);
app.use("/api/projects", projects);

const dist = path.join(__dirname, "../client/dist");
app.use(express.static(dist));
app.get("*", (req, res, next) =>
  req.path.startsWith("/api") ? next() : res.sendFile(path.join(dist, "index.html")));

app.use((err, _req, res, _next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.message, ...(err.code === "MODEL_REQUIRED" ? { code: err.code } : {}) });
});

await mongoose.connect(process.env.MONGO_URI);
app.listen(process.env.PORT || 5000, () => {
  console.log("API ready");
  console.log("LLM keys, in failover order:", configuredProviders().join(" > ") || "NONE (add OPENROUTER_API_KEYS to .env)");
});
