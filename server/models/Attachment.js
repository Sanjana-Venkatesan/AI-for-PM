import mongoose from "mongoose";

// Screenshots attached to interview questions. Kept out of the project document so it stays small.
export default mongoose.model("Attachment", new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", index: true },
  mime: String,
  data: Buffer,
  size: Number,
}, { timestamps: { createdAt: true, updatedAt: false } }));