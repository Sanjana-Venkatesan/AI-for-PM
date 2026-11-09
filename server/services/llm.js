const BASE = "https://openrouter.ai/api/v1";

const PINNED = {
  segmenter: process.env.SEGMENTER_MODEL,
  persona: process.env.PERSONA_MODEL,
  evaluator: process.env.EVALUATOR_MODEL,
};

const PREFER = {
  segmenter: /ultra|super|235b|120b|large/i,
  persona: /gemma|llama|mistral|nemotron|qwen/i,
  evaluator: /reasoning|ultra|r1|super|thinking/i,
};

let cache = { at: 0, ids: [] };

async function liveFreeModels() {
  if (Date.now() - cache.at < 30 * 60 * 1000 && cache.ids.length) return cache.ids;
  try {
    const res = await fetch(`${BASE}/models`);
    const { data } = await res.json();
    cache = {
      at: Date.now(),
      ids: data
        .filter((m) => m.id.endsWith(":free") && m.architecture?.output_modalities?.includes("text"))
        .map((m) => m.id),
    };
  } catch (e) { console.warn("Could not refresh free model list:", e.message); }
  return cache.ids;
}

async function candidates(agent) {
  const live = await liveFreeModels();
  const ranked = [...live].sort((a, b) => Number(PREFER[agent].test(b)) - Number(PREFER[agent].test(a)));
  const list = [PINNED[agent], ...ranked.slice(0, 4), "openrouter/free"].filter(Boolean);
  return [...new Set(list)];
}

function parseJson(text) {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/```json|```/g, "");
  const s = cleaned.search(/[\[{]/);
  const e = Math.max(cleaned.lastIndexOf("}"), cleaned.lastIndexOf("]"));
  return JSON.parse(cleaned.slice(s, e + 1));
}

export async function askJson(agent, system, user) {
  let lastErr;
  for (const model of await candidates(agent)) {
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model, temperature: 0.7,
          messages: [{ role: "system", content: system + "\nReply with valid JSON only. No prose, no markdown." }, { role: "user", content: user }],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || res.statusText);
      console.log(`[${agent}] answered by ${data.model || model}`);
      return parseJson(data.choices[0].message.content);
    } catch (e) { lastErr = new Error(`${model}: ${e.message}`); console.warn(lastErr.message); }
  }
  throw lastErr;
}