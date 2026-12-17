import mongoose from "mongoose";

// API keys the user added in the app. The key itself is stored encrypted (see services/secrets.js);
// only the last four characters are ever sent back to the browser.
const apiKey = new mongoose.Schema({
  provider: { type: String, default: "groq" },
  label: String,
  enc: String,
  tail: String,
  addedAt: { type: Date, default: Date.now },
}, { _id: true });

export default mongoose.model("User", new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  email: String,
  name: String,
  picture: String,
  apiKeys: [apiKey],
}, { timestamps: true }));