import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { Target, Users, MessageSquareQuote } from "lucide-react";
import { api } from "./api.js";
import TopBar from "./TopBar.jsx";

const FEATURES = [
  {
    icon: Target,
    t: "Segments",
    d: "Who the product is for, in one line each.",
  },
  {
    icon: Users,
    t: "Personas",
    d: "Three different people inside every segment.",
  },
  {
    icon: MessageSquareQuote,
    t: "Reactions",
    d: "Honest interest, likes, and concerns.",
  },
];

export default function Landing({ onUser }) {
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;

  return (
    <>
      <TopBar>
        {clientId ? (
          <GoogleLogin
            onSuccess={async (res) => {
              setError("");
              try {
                onUser(await api.google(res.credential));
              } catch (e) {
                setError(e.message);
              }
            }}
            onError={() => setError("Google sign-in failed")}
            text="continue_with"
            shape="rectangular"
            theme={dark ? "filled_black" : "outline"}
            size="large"
          />
        ) : (
          <span className="pl-hint pl-small">
            Google sign-in not configured
          </span>
        )}
      </TopBar>
      <main className="pl-main pl-gate">
        <p className="pl-eyebrow">Customer research, in minutes</p>
        <h1>See who your product is really for.</h1>
        <p className="pl-lead">
          Paste a product description or upload a PRD. Persona Lab finds
          distinct customer segments, writes three specific personas for each,
          and asks how they would actually react.
        </p>
        {error && (
          <p className="pl-error" role="alert">
            {error}
          </p>
        )}
        {!clientId && (
          <p className="pl-error">
            Set <code>VITE_GOOGLE_CLIENT_ID</code> (same value as{" "}
            <code>GOOGLE_CLIENT_ID</code> on your server).
          </p>
        )}
        <ol className="pl-features">
          {FEATURES.map(({ icon: I, t, d }, i) => (
            <li key={t}>
              <span className="pl-feature-icon">
                <I size={18} />
              </span>
              <span className="pl-feature-num">Step {i + 1}</span>
              <strong>{t}</strong>
              <span className="pl-hint">{d}</span>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
