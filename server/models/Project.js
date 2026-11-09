import mongoose from "mongoose";

const persona = new mongoose.Schema({
  name: String, age: Number, occupation: String, location: String,
  bio: String, goals: [String], painPoints: [String], behaviors: [String],
  reaction: {
    sentiment: { type: String, enum: ["positive", "mixed", "negative"] },
    interestScore: Number, // 1-10
    wouldAdopt: String,
    quote: String,
    likes: [String], concerns: [String],
  },
}, { _id: true });

const segment = new mongoose.Schema({
  name: String, oneLiner: String, personas: [persona],
}, { _id: true });

export default mongoose.model("Project", new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  inputType: { type: String, enum: ["description", "prd"] },
  input: String,
  segments: [segment],
  stage: { type: String, default: "segments" }, // segments | personas | evaluated
}, { timestamps: true }));
