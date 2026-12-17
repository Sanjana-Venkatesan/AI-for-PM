import { useState } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "./api.js";
import TopBar from "./TopBar.jsx";
import HeroSlider from "./HeroSlider.jsx";

const STEPS = [
  { t: "Assumptions", d: "Describe your idea and answer a few questions. Varyant lists what has to be true for it to work and ranks the riskiest bets." },
  { t: "Simulated customers", d: "Three customer segments with detailed personas react to your idea and weigh in on each assumption. A simulation, not proof." },
  { t: "Real-world checks", d: "For each risky assumption, who to talk to, what to ask, and what result would support or rule it out, before you spend time and money." },
];

export default function Landing({ onUser }) {
  const [error, setError] = useState("");
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  const cta = (
    <>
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
          theme="outline"
          size="large"
        />
      ) : (
        <p className="pl-error">
          Set <code>VITE_GOOGLE_CLIENT_ID</code> (same value as{" "}
          <code>GOOGLE_CLIENT_ID</code> on your server).
        </p>
      )}
      {error && (
        <p className="pl-error" role="alert" style={{ marginTop: 14 }}>
          {error}
        </p>
      )}
      <div className="hs-sub">
        <span className="hs-fine">Free to start. No credit card.</span>
        <a className="hs-ghost" href="#how">See how it works ↓</a>
      </div>
    </>
  );

  return (
    <>
      <TopBar />
      <HeroSlider cta={cta} />
      <main className="lp">
        <h2 className="lp-how" id="how">How it works</h2>
        <ol className="lp-steps">
          {STEPS.map(({ t, d }, i) => (
            <li key={t}>
              <span className="lp-num">0{i + 1}</span>
              <strong>{t}</strong>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}