import mongoose from "mongoose";

const moment = new mongoose.Schema({ time: String, moment: String }, { _id: false });

const persona = new mongoose.Schema({
  name: String, age: Number, gender: String, occupation: String, location: String,
  company: String, buyingRole: String, // B2B only: the organisation they work for and their role in the buying decision
  education: String, household: String, income: String,
  tagline: String, bio: String, quirk: String, selfQuote: String,
  personality: [String], values: [String],
  goals: [String], motivations: [String], painPoints: [String], behaviors: [String],
  dayInLife: [moment],
  tools: [String], hangouts: [String], influences: [String],
  currentSolution: String, buyingStyle: String, techComfort: Number,
  reaction: {
    sentiment: { type: String, enum: ["positive", "mixed", "negative"] },
    interestScore: Number, // 1-10
    wouldAdopt: String,
    quote: String,
    likes: [String], concerns: [String], winThem: String,
  },
}, { _id: true });

const segment = new mongoose.Schema({
  name: String, oneLiner: String, personas: [persona],
}, { _id: true });

// Assumptions: what must be true for the business to work. The founder reviews and edits these.
const check = new mongoose.Schema({
  personaId: String, name: String, segment: String, segmentIndex: Number,
  stance: { type: String, enum: ["holds", "unsure", "fails"] }, reason: String,
}, { _id: false });

const assumption = new mongoose.Schema({
  statement: String,
  category: { type: String, enum: ["desirability", "viability", "feasibility", "go-to-market"] },
  basis: { type: String, enum: ["stated", "implied", "founder"] }, // stated by the founder, implied by the idea, or added by the founder in the app
  whyItMatters: String,
  importance: Number,                                                // 1-5
  evidence: { type: String, enum: ["none", "weak", "some"], default: "none" },
  riskScore: Number, risk: { type: String, enum: ["high", "medium", "low"] }, // computed by the server
  panelFit: { type: String, enum: ["good", "partial", "none"] },     // can simulated people speak to this at all?
  // Result of the simulated panel. This is NOT evidence.
  signal: {
    checks: [check],
    counts: { holds: Number, unsure: Number, fails: Number },
    lean: { type: String, enum: ["leans_true", "contested", "leans_false", "unclear", "not_testable"] },
    read: String, testedAt: Date,
  },
  // What to verify in the real world.
  plan: { method: String, who: String, how: String, questions: [String], successSignal: String, killSignal: String, effort: String },
  // The founder's own log of real-world research.
  status: { type: String, enum: ["untested", "researching", "supported", "refuted"], default: "untested" },
  notes: String,
}, { _id: true });

// Questions the intake agent asked, and what the founder answered. "unknown" means they said they don't know yet.
const clarification = new mongoose.Schema({ id: String, question: String, why: String, answer: String, unknown: Boolean }, { _id: false });

// Test lab: one entry per reaction test run on the whole panel.
const take = new mongoose.Schema({
  personaId: String, name: String, age: Number, occupation: String, segment: String, segmentIndex: Number,
  sentiment: String, interestScore: Number, wouldAdopt: String, quote: String,
  likes: [String], concerns: [String], winThem: String,
}, { _id: false });

const test = new mongoose.Schema({
  prompt: String,
  rows: [take],
  stats: mongoose.Schema.Types.Mixed,
  summary: mongoose.Schema.Types.Mixed,
}, { timestamps: { createdAt: true, updatedAt: false } });

// Interview: one turn = one question put to the people the researcher chose, and their answers.
const answer = new mongoose.Schema({
  personaId: String, name: String, segment: String, segmentIndex: Number,
  text: String, failed: Boolean,
}, { _id: false });

const turn = new mongoose.Schema({
  question: String,
  to: String,          // "Everyone", a segment name, or the people's names
  imageIds: [String],  // Attachment ids (screenshots)
  replies: [answer],
}, { timestamps: { createdAt: true, updatedAt: false } });

export default mongoose.model("Project", new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  inputType: { type: String, enum: ["description", "prd"] },
  businessModel: { type: String, enum: ["b2b", "b2c"] }, // chosen by the founder; missing on projects made before this existed
  clarifications: [clarification],
  gaps: [String], // facts the AI noticed were missing and did not fill in
  assumptions: [assumption],
  assumptionReport: mongoose.Schema.Types.Mixed, // { headline, testFirst: [assumption ids], at }
  input: String,
  title: String, // short heading: written by the AI from the brief, editable by the user
  titleEdited: { type: Boolean, default: false }, // true once the user typed their own title
  imagePrompt: String, // one-line visual description used to generate the cover image
  segments: [segment],
  stage: { type: String, default: "segments" }, // assumptions | segments | personas | evaluated
  tests: [test],
  chat: [turn],
}, { timestamps: true }));