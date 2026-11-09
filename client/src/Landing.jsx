import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "./api.js";

export default function Landing({ onUser }) {
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  return (
    <main className="gate">
      <p className="eyebrow">Persona Lab</p>
      <h1>See who your product is really for.</h1>
      <p className="lead">Paste a product description or a PRD. Persona Lab finds distinct customer segments, writes three specific personas for each, and asks how they would actually react.</p>
      <ol className="steps">
        <li><strong>Segments</strong><span>Who the product is for, in one line each.</span></li>
        <li><strong>Personas</strong><span>Three different people inside every segment.</span></li>
        <li><strong>Reactions</strong><span>Honest interest, likes, and concerns.</span></li>
      </ol>
      {error && <p className="error" role="alert">{error}</p>}
      {clientId ? (
        <GoogleLogin
          onSuccess={async (res) => {
            setError("");
            try { onUser(await api.google(res.credential)); }
            catch (e) { setError(e.message); }
          }}
          onError={() => setError("Google sign-in failed")}
          text="continue_with"
          shape="rectangular"
          theme="outline"
          size="large"
        />
      ) : (
        <p className="error">Add a Google client id to <code>client/.env</code> as <code>VITE_GOOGLE_CLIENT_ID</code>, and the same value as <code>GOOGLE_CLIENT_ID</code> in <code>server/.env</code>.</p>
      )}
    </main>
  );
}
