// LLM client built around a POOL OF OPENROUTER KEYS. Put as many keys as you like in .env
// (OPENROUTER_API_KEYS=key1,key2,key3). Calls are spread across the keys, and when one key hits
// its rate limit or daily quota it is rested and the next key is used straight away.
//
// Other OpenAI-compatible providers (Groq, Gemini, ...) are optional extras: they are used only if
// you add a key for them, and only after every OpenRouter key has failed.

import { AsyncLocalStorage } from "node:async_hooks";
import { GROUND_RULES } from "./guardrails.js";

// Keys the signed-in user added in the app. The route layer runs each request inside userKeys.run({ groq: [...] }),
// so askJson sees that user's keys without every agent function having to pass them along.
export const userKeys = new AsyncLocalStorage();

const csv = (v, d = "") => (v || d).split(",").map((s) => s.trim()).filter(Boolean);

// All keys for a provider: PREFIX_API_KEYS (comma, space or newline separated), PREFIX_API_KEY,
// and PREFIX_API_KEY_1, _2, _3 ... Duplicates and the commented-out ones in .env are ignored.
function keysFor(prefix) {
  const env = process.env;
  const found = [
    ...(env[`${prefix}_API_KEYS`] || "").split(/[\s,]+/),
    env[`${prefix}_API_KEY`],
    ...Object.keys(env).filter((k) => new RegExp(`^${prefix}_API_KEY_\\d+$`).test(k)).sort().map((k) => env[k]),
  ];
  return [...new Set(found.map((k) => (k || "").trim()).filter(Boolean))];
}
const tail = (k) => `…${k.slice(-4)}`;
const OR_BASE = "https://openrouter.ai/api/v1";

const PINNED = {
  segmenter: () => process.env.SEGMENTER_MODEL,
  persona: () => process.env.PERSONA_MODEL,
  evaluator: () => process.env.EVALUATOR_MODEL,
  clarifier: () => process.env.CLARIFIER_MODEL || process.env.SEGMENTER_MODEL,
  assumer: () => process.env.ASSUMER_MODEL || process.env.EVALUATOR_MODEL,
  tester: () => process.env.TESTER_MODEL || process.env.PERSONA_MODEL,
  planner: () => process.env.PLANNER_MODEL || process.env.EVALUATOR_MODEL,
};
// Analytical agents should be steady, not creative: lower temperature means fewer invented details.
const TEMPS = { clarifier: 0.2, assumer: 0.3, planner: 0.3, tester: 0.6, evaluator: 0.6, segmenter: 0.5 };
// Speed first. Big or "thinking" models can take minutes to answer, so they are pushed to the back of
// the list (still available as a last resort). Small/fast instruct models go first.
const SLOW = /reason|think|r1\b|ultra|super|405b|235b|120b|large|deepseek|qwq|o1|o3|opus/i;
const FAST = /20b|flash|lite|mini|small|nano|gemma|llama|mistral|qwen|nemotron|glm|instruct/i;
const speedScore = (id) => (SLOW.test(id) ? -2 : 0) + (FAST.test(id) ? 1 : 0);

// OpenRouter: discover the live free models, since their IDs change often.
let orCache = { at: 0, ids: [], vision: [] };
async function liveFreeModels() {
  if (Date.now() - orCache.at < 30 * 60 * 1000 && orCache.ids.length) return orCache.ids;
  try {
    const res = await fetch(`${OR_BASE}/models`, { signal: AbortSignal.timeout(15000) });
    const { data } = await res.json();
    orCache = {
      at: Date.now(),
      ids: data.filter((m) => m.id.endsWith(":free") && m.architecture?.output_modalities?.includes("text")).map((m) => m.id),
      // Models that can also read images, used when the researcher attaches screenshots.
      vision: data.filter((m) => m.id.endsWith(":free") && m.architecture?.input_modalities?.includes("image") && m.architecture?.output_modalities?.includes("text")).map((m) => m.id),
    };
  } catch (e) { console.warn("Could not refresh free model list:", e.message); }
  return orCache.ids;
}

// Model names change often; every list can be overridden in .env (comma separated).
const PROVIDERS = {
  openrouter: {
    base: OR_BASE,
    keys: () => keysFor("OPENROUTER"),
    models: async (agent) => {
      const ranked = [...(await liveFreeModels())].sort((a, b) => speedScore(b) - speedScore(a));
      return [PINNED[agent]?.(), ...ranked.slice(0, 3), ...csv(process.env.FALLBACK_MODELS), "openrouter/free"];
    },
    vision: async () => { await liveFreeModels(); return [...csv(process.env.VISION_MODELS), ...orCache.vision.slice(0, 4)]; },
  },
  groq: {
    base: "https://api.groq.com/openai/v1",
    // The user's own keys (added in the app) come first, in the order they were added; keys from .env follow.
    keys: () => [...new Set([...(userKeys.getStore()?.groq || []), ...keysFor("GROQ")])],
    models: () => csv(process.env.GROQ_MODELS, "openai/gpt-oss-120b,openai/gpt-oss-20b,llama-3.3-70b-versatile,meta-llama/llama-4-scout-17b-16e-instruct,qwen/qwen3-32b,llama-3.1-8b-instant"),
    vision: () => csv(process.env.GROQ_VISION_MODELS, "meta-llama/llama-4-scout-17b-16e-instruct"),
  },
  gemini: {
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    keys: () => keysFor("GEMINI"),
    models: () => csv(process.env.GEMINI_MODELS, "gemini-2.5-flash,gemini-2.5-flash-lite"),
    vision: () => csv(process.env.GEMINI_VISION_MODELS, "gemini-2.5-flash,gemini-2.5-flash-lite"),
  },
  mistral: {
    base: "https://api.mistral.ai/v1",
    keys: () => keysFor("MISTRAL"),
    models: () => csv(process.env.MISTRAL_MODELS, "mistral-small-latest"),
    vision: () => csv(process.env.MISTRAL_VISION_MODELS, "mistral-small-latest"),
  },
  openai: {
    base: "https://api.openai.com/v1",
    keys: () => keysFor("OPENAI"),
    models: () => csv(process.env.OPENAI_MODELS, "gpt-4o-mini"),
    vision: () => csv(process.env.OPENAI_VISION_MODELS, "gpt-4o-mini"),
  },
  // Anything else OpenAI-compatible (Together, Cerebras, DeepInfra, a local Ollama...).
  custom: {
    base: process.env.CUSTOM_LLM_BASE_URL,
    keys: () => (process.env.CUSTOM_LLM_BASE_URL ? [process.env.CUSTOM_LLM_API_KEY || "none"] : []),
    models: () => csv(process.env.CUSTOM_LLM_MODELS),
    vision: () => csv(process.env.CUSTOM_LLM_VISION_MODELS),
  },
};

// Names are cleaned up so a stray full stop or space in .env ("groq,openrouter.") cannot silently drop a provider.
const order = () => csv(process.env.PROVIDER_ORDER, "openrouter,groq,gemini,mistral,openai,custom").map((n) => n.toLowerCase().replace(/[^a-z]/g, "")).filter((n) => PROVIDERS[n]);
const active = () => order().filter((n) => PROVIDERS[n].base && PROVIDERS[n].keys().length);
export const configuredProviders = () => active().map((n) => `${n} (${PROVIDERS[n].keys().length} key${PROVIDERS[n].keys().length > 1 ? "s" : ""})`);

const cooldown = {}; // "provider:<org|key>:<model or empty>" -> timestamp it may be tried again
const keyOrg = {}; // key -> organization id learned from rate-limit errors. Keys of one org share ONE limit.
const scope = (key) => keyOrg[key] || key;
const coolFor = (name, key, ms, model = "") => { cooldown[`${name}:${scope(key)}:${model}`] = Date.now() + ms; };
// ms until this key may be used for this model (0 = ready now)
const readyIn = (name, key, model = "") => {
  const t = Date.now(), id = scope(key);
  return Math.max(0, (cooldown[`${name}:${id}:`] || 0) - t, (cooldown[`${name}:${id}:${model}`] || 0) - t);
};
let turn = 0; // rotates which key goes first, so load is spread evenly

// What the app shows next to each key: ready, resting (rate limited / quota used up) or invalid (rejected).
const health = {}; // key -> { invalid?: timestamp until we stop trusting a 401, msg }
export function keyStatus(name, key) {
  const t = Date.now();
  if ((health[key]?.invalid || 0) > t) return { state: "invalid", message: health[key].msg };
  const prefix = `${name}:${scope(key)}:`;
  let until = 0;
  for (const [k, v] of Object.entries(cooldown)) if (k.startsWith(prefix) && v > until) until = v;
  return until > t ? { state: "resting", retryInSec: Math.ceil((until - t) / 1000), message: health[key]?.msg } : { state: "ready" };
}

// Models that were dead (404 / empty / bad JSON) or too slow (timed out) are skipped for a while, so a
// broken model is not retried on every one of the keys, which used to multiply the wait.
const badModels = new Map(); // "provider:model" -> timestamp it may be tried again
const isBad = (name, model) => (badModels.get(`${name}:${model}`) || 0) > Date.now();
const markBad = (name, model, ms) => badModels.set(`${name}:${model}`, Date.now() + ms);

function parseJson(text) {
  const cleaned = String(text || "").replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```json|```/g, "");
  const s = cleaned.search(/[\[{]/);
  const e = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
  if (s < 0 || e < s) throw new Error("no JSON in reply");
  return JSON.parse(cleaned.slice(s, e + 1));
}

class KeyDown extends Error { // this key (or its org) is rate limited / spent; `wait` = ms until it works again
  constructor(msg, wait = 0) { super(msg); this.wait = wait; }
}
class ModelBusy extends Error {} // the MODEL's shared free pool is rate limited upstream: try another model

// Max simultaneous requests. Free models throttle bursts hard, so 9 persona calls at once all got 429.
const MAX_PARALLEL = Number(process.env.LLM_CONCURRENCY) || 5;
let running = 0;
const waiters = [];
async function withSlot(fn) {
  if (running >= MAX_PARALLEL) await new Promise((r) => waiters.push(r)); // slot is handed over directly
  else running++;
  try { return await fn(); }
  finally { const next = waiters.shift(); if (next) next(); else running--; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// How long to rest a key after a key-level 429. OpenRouter reports when a limit resets; daily caps rest longer.
function restFor(res, data) {
  const msg = String(data.error?.message || "");
  const reset = Number(data.error?.metadata?.headers?.["X-RateLimit-Reset"] || res.headers.get("x-ratelimit-reset"));
  if (reset > Date.now()) return Math.min(reset - Date.now() + 2000, 6 * 3600_000);
  const wait = Number(res.headers.get("retry-after"));
  if (wait > 0) return wait * 1000;
  return /per-day|daily|quota|credit/i.test(msg) ? 30 * 60_000 : 60_000;
}

async function call(name, key, model, system, user, maxTokens, images = [], temperature = 0.8) {
  const p = PROVIDERS[name];
  const res = await withSlot(() => fetch(`${p.base}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    // A free model that has not finished in ~45 s is not going to be quick; move on to the next one.
    signal: AbortSignal.timeout(Number(process.env.LLM_TIMEOUT_MS) || 45000),
    body: JSON.stringify({
      model, temperature, max_tokens: maxTokens,
      ...(name === "groq" && /gpt-oss/i.test(model) ? { reasoning_effort: "low" } : {}),
      messages: [{ role: "system", content: GROUND_RULES + "\n\n" + system + "\nReply with valid JSON only. No prose, no markdown." }, { role: "user", content: images.length ? [{ type: "text", text: user }, ...images.map((url) => ({ type: "image_url", image_url: { url } }))] : user }],
    }),
  }).then(async (r) => ({ r, data: await r.json().catch(() => ({})) })));
  const { r, data } = res;
  if (!r.ok) {
    const msg = data.error?.message || data.message || r.statusText;
    if (r.status === 429) {
      // "Provider returned error" = the upstream provider (e.g. Google) is throttling this free MODEL for
      // everyone. Switching keys does not help, so do NOT rest the key; just move to another model.
      const upstream = data.error?.metadata?.provider_name || /provider returned error|upstream|temporarily/i.test(msg);
      if (upstream) throw new ModelBusy(`model busy (${msg})`);
      // Groq: "...in organization `org_x`... on tokens per minute (TPM)... Please try again in 6.06s".
      // The limit belongs to the ORGANIZATION and the MODEL, so rest that pair for just that long.
      const org = msg.match(/organization `?(org_\w+)/)?.[1];
      if (org) keyOrg[key] = org;
      const long = /per day|daily|TPD|RPD|quota|credit/i.test(msg);
      const said = msg.match(/try again in\s+([\d.]+)\s*(ms|s|m)\b/i);
      const saidMs = said ? Number(said[1]) * ({ ms: 1, s: 1000, m: 60000 }[said[2].toLowerCase()]) + 400 : 0;
      if (!long && (saidMs || /per minute|TPM|RPM/i.test(msg))) {
        const wait = Math.min(saidMs || restFor(r, data), 60_000);
        coolFor(name, key, wait, model);
        throw new KeyDown(`rate limited, retry in ${(wait / 1000).toFixed(0)}s (${msg.slice(0, 140)})`, wait);
      }
      const rest = restFor(r, data);
      health[key] = { ...health[key], msg: msg.slice(0, 160) };
      coolFor(name, key, rest);
      throw new KeyDown(`key rate limited (${msg.slice(0, 140)})`, rest);
    }
    if ([401, 402, 403].includes(r.status)) {
      coolFor(name, key, 30 * 60_000);
      health[key] = { invalid: r.status === 402 ? 0 : Date.now() + 30 * 60_000, msg: `${r.status} ${msg}`.slice(0, 160) };
      throw new KeyDown(`${r.status} ${msg}`, 30 * 60_000);
    }
    throw new Error(`${r.status} ${msg}`); // problem with this model only: try the next model
  }
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("empty reply");
  if (health[key]?.invalid) delete health[key];
  return { json: parseJson(content), model: data.model || model };
}

// images: optional data: URLs. When present, only models that can read images are used.
export async function askJson(agent, system, user, maxTokens = 4000, images = []) {
  const names = active();
  if (!names.length) throw new Error("No API key is configured. Add OPENROUTER_API_KEYS=key1,key2,... to server/.env (see .env.example).");

  const failures = [];
  let soonestEver = Infinity;
  for (const name of names) {
    const all = PROVIDERS[name].keys();
    // Rotate the starting key AND the starting model, so parallel calls spread over different keys and
    // different models (each model has its own rate-limit pool) instead of piling onto the same one.
    // Groq keys are used in the order they were added: the first one until it is spent, then the next, and so on.
    // Other providers rotate so load is spread evenly.
    const t = turn++;
    const start = name === "groq" ? 0 : t % all.length;
    const keys = all.map((_, i) => all[(start + i) % all.length]);
    let models;
    const pick = images.length ? PROVIDERS[name].vision : PROVIDERS[name].models;
    try { models = [...new Set(((await pick?.(agent)) || []).filter(Boolean))].slice(0, 6); } catch { models = []; }
    if (!models.length) { failures.push(`${name}: no ${images.length ? "vision " : ""}models configured`); continue; }
    const h = Math.min(3, models.length), r0 = t % h;
    models = [...models.slice(0, h).slice(r0), ...models.slice(0, h).slice(0, r0), ...models.slice(h)];

    for (let round = 0; round < 4; round++) {
      let soonest = Infinity; // shortest wait until something becomes usable again
      const live = models.filter((m) => !isBad(name, m));
      // For each model: try keys until one answers. A limited key -> next key. A bad/busy model -> next model.
      nextModel: for (const model of live.length ? live : models) {
        for (const key of keys) {
          const wait = readyIn(name, key, model);
          if (wait > 0) { soonest = Math.min(soonest, wait); continue; } // resting: skip without a request
          const t0 = Date.now();
          try {
            const out = await call(name, key, model, system, user, maxTokens, images, TEMPS[agent] ?? 0.8);
            console.log(`[${agent}] answered by ${name} ${tail(key)} / ${out.model} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
            return out.json;
          } catch (e) {
            const secs = ((Date.now() - t0) / 1000).toFixed(1);
            console.warn(`[${agent}] ${name} ${tail(key)} / ${model}: ${e.message} (${secs}s)`);
            failures.push(`${model}: ${e.message}`);
            if (e instanceof KeyDown) { soonest = Math.min(soonest, e.wait || 5000); continue; } // next key, same model
            if (e instanceof ModelBusy) { markBad(name, model, 45_000); soonest = Math.min(soonest, 5000); continue nextModel; }
            // timeout, 404, empty reply, bad JSON: the model is broken or slow
            markBad(name, model, /abort|timeout/i.test(`${e.name} ${e.message}`) ? 5 * 60_000 : 10 * 60_000);
            continue nextModel;
          }
        }
      }
      soonestEver = Math.min(soonestEver, soonest);
      // Everything is just rate limited for a few seconds (e.g. Groq's per-minute budget): wait and retry.
      if (soonest === Infinity || soonest > 20_000 || round === 3) break;
      await sleep(soonest + Math.random() * 1200);
    }
  }
  const hint = soonestEver < Infinity ? ` Limits reset in about ${Math.max(1, Math.ceil(soonestEver / 1000))}s.` : "";
  const spent = names.includes("groq") ? " All your Groq keys are used up or resting; add another key in Settings to keep going." : "";
  throw new Error(`The AI providers are rate limited right now. Try again in a minute.${hint}${spent} (${[...new Set(failures)].slice(-3).join(" | ")})`);
}