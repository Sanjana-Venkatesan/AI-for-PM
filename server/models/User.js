import mongoose from "mongoose";

export default mongoose.model("User", new mongoose.Schema({
  googleId: { type: String, required: true, unique: true },
  email: String,
  name: String,
  picture: String,
}, { timestamps: true }));
