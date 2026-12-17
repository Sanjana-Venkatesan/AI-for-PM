import { askJson } from "./llm.js";
import { briefOf, clip, assertAccepted, REFUSAL_RULE, MODEL_LABEL } from "./guardrails.js";

const str = (v) => (v == null ? "" : String(v).trim());
export const MAX_QUESTIONS = 6;

// Asked when the model returns nothing and the brief is too thin to analyse safely.
const BASELINE = [
  { question: "Who exactly would pay for this, and is that the same person who would use it?", why: "It decides who the personas are." },
  { question: "What do you plan to charge, or how will it make money?", why: "Without a price, nobody can react to it honestly." },
  { question: "Which country or city will your first customers be in?", why: "It sets where the personas live and what they can afford." },
];

const CHECKLIST = {
  b2b: `(a) what type and size of organisation buys it, in which industry; (b) who inside it would use it, who would approve the budget, and who could block it; (c) what they use or do today instead; (d) the price or pricing model; (e) the country or region of the first customers; (f) how it is delivered and how long setup takes; (g) the stage: idea, prototype or live, and any real evidence the founder already has, such as conversations, pilots or paying customers.`,
  b2c: `(a) which individuals it is for and the situation they are in; (b) who pays and who uses it, if different; (c) what they use or do today instead, including free options; (d) the price or pricing model; (e) the country or city of the first customers; (f) how people would get it; (g) the stage: idea, prototype or live, and any real evidence the founder already has, such as conversations, waitlists or paying customers.`,
};

// Reads the brief and reports what is MISSING. It never answers its own questions.
export async function clarify(input, inputType, businessModel) {
  const out = await askJson("clarifier",
`You are the intake researcher for a startup assumption-testing tool. Before any analysis, your only job is to find out what the founder has NOT told us, so that nobody downstream has to guess.
The founder has confirmed their business model is ${MODEL_LABEL[businessModel]}. Do not change it.

Do three things.
1. Ask clarifying questions. Check the ${inputType === "prd" ? "PRD" : "description"} against this list: ${CHECKLIST[businessModel]}
   Ask only about items that are missing or ambiguous AND would change the segments, personas or assumptions. Never ask what the material already answers. Ask at most ${MAX_QUESTIONS} questions, most important first, in plain language, one fact per question. Do not suggest or assume an answer inside the question. You may give "options" (2-4 short choices) only when the answer is naturally a choice. Each question: {"question":"","why":"one short sentence on how the answer changes the analysis","options":[]}. If nothing important is missing, return an empty list.
2. Check the business model. Set "looksLike" to "b2b", "b2c" or "unclear", judging only from the words in the material. Set "mismatch" to true ONLY if the material clearly describes the other model than the one confirmed (for example the founder chose B2C but the material describes selling to companies). If true, "mismatchNote" is one sentence naming what in the material points the other way. Never override the founder's choice.
3. ${REFUSAL_RULE}
Format: {"questions":[{"question":"","why":"","options":[]}],"looksLike":"b2b|b2c|unclear","mismatch":false,"mismatchNote":""}`,
    briefOf(input, { businessModel }),
    1500
  );
  assertAccepted(out);

  let questions = (Array.isArray(out.questions) ? out.questions : [])
    .map((q) => (typeof q === "string" ? { question: q } : q))
    .map((q) => ({
      question: clip(q?.question, 300),
      why: clip(q?.why, 200),
      options: (Array.isArray(q?.options) ? q.options : []).map((o) => clip(o, 60)).filter(Boolean).slice(0, 4),
    }))
    .filter((q) => q.question)
    .slice(0, MAX_QUESTIONS);

  // A very short brief with no questions is a sign the model skipped its job, not that nothing is missing.
  if (!questions.length && input.trim().length < 200) questions = BASELINE.map((q) => ({ ...q, options: [] }));

  const looks = str(out.looksLike).toLowerCase();
  return {
    questions: questions.map((q, i) => ({ id: `q${i + 1}`, ...q })),
    looksLike: ["b2b", "b2c"].includes(looks) ? looks : "unclear",
    mismatch: out.mismatch === true && ["b2b", "b2c"].includes(looks) && looks !== businessModel,
    mismatchNote: out.mismatch === true ? clip(out.mismatchNote, 240) : "",
  };
}