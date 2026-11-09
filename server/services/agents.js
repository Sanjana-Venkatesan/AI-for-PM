import { askJson } from "./llm.js";

// Agent 1: segmenter
export async function generateSegments(input, inputType) {
  const out = await askJson("segmenter",
    `You are a product researcher. From the ${inputType === "prd" ? "PRD" : "product description"}, identify 4-6 distinct target customer segments. The product may be online, offline, physical, or a service. Each segment gets a short name and ONE line describing who they are and what they need. Format: {"segments":[{"name":"","oneLiner":""}]}`,
    input
  );
  return out.segments;
}

// Agent 2: persona writer (one call per segment)
export async function generatePersonas(input, seg) {
  const out = await askJson("persona",
    `You create realistic, specific user personas. Write exactly 3 meaningfully different personas inside the given segment (vary age, context, and attitude). Avoid stereotypes. Format: {"personas":[{"name":"","age":0,"occupation":"","location":"","bio":"2 sentences","goals":["",""],"painPoints":["",""],"behaviors":["",""]}]}`,
    `PRODUCT:\n${input}\n\nSEGMENT: ${seg.name}\nONE-LINER: ${seg.oneLiner}`
  );
  return out.personas.slice(0, 3);
}

// Agent 3: evaluator (one call per segment, all 3 personas together)
export async function evaluatePersonas(input, seg) {
  const slim = seg.personas.map((p, i) => ({ i, name: p.name, age: p.age, occupation: p.occupation, bio: p.bio, goals: p.goals, painPoints: p.painPoints, behaviors: p.behaviors }));
  const out = await askJson("evaluator",
    `You simulate how each persona honestly reacts to the product. Be critical, not flattering: some personas should be lukewarm or negative if the fit is weak. Quote is first-person, in the persona's voice. Format: {"reactions":[{"i":0,"sentiment":"positive|mixed|negative","interestScore":1-10,"wouldAdopt":"yes|maybe|no, with a short reason","quote":"","likes":[""],"concerns":[""]}]}`,
    `PRODUCT:\n${input}\n\nPERSONAS:\n${JSON.stringify(slim)}`
  );
  return out.reactions;
}
