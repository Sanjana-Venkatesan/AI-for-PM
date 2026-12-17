# Varyant

**Find out which of your startup's assumptions are most likely to kill it, before you spend time and money building.**

Varyant is an assumption-testing workspace for early-stage product ideas. A founder or PM pastes in an idea or a PRD, answers a few clarifying questions, and gets back a ranked map of the riskiest assumptions, a panel of simulated customers who react to the idea, and a concrete real-world validation plan for each risky bet.

It is built around one principle: **simulated customers are a way to sharpen hypotheses, not a substitute for talking to real ones.** Every screen, prompt and guardrail is designed to push the user out of the app and toward real evidence.

> **Status:** working product (full stack, auth, persistence). Built as a product-management portfolio project: the product decisions are documented below alongside the code.

---

## The problem

Early-stage teams usually fail on a wrong assumption, not on a bug. Typical failure patterns:

- **Discovery is skipped or biased.** Interviews are slow, recruiting is hard, and founders tend to talk to friendly people.
- **Assumptions stay implicit.** Nobody writes down "the buyer controls the budget" or "people will change a habit for this," so nobody tests it.
- **AI "validation" tools over-promise.** Many generate confident personas and scores that read like market research. Founders then mistake plausible text for demand.

## Who it is for

| Segment | Job to be done |
|---|---|
| **Solo founders / indie builders** | "Tell me what I'm betting on, and what to check first, without a research budget." |
| **Product managers at early stage or in new-bet teams** | "Turn a PRD into a testable assumption map I can take into discovery and stakeholder reviews." |
| **Student and incubator cohorts** | "Practise structured assumption mapping on real ideas." |

## The solution

Varyant takes the idea through an eight-step flow. Each step has one job and one output.

| # | Step | What happens | Output |
|---|---|---|---|
| 1 | **Idea** | Paste a description or PRD, and *you* choose B2B or B2C (the AI never picks) | Brief |
| 2 | **Assumptions** | A clarifier asks only what is missing (max 6 questions). An extractor lists 6-8 things that must be true, across desirability, viability, feasibility and go-to-market | Ranked assumption map |
| 3 | **Audience** | Three distinct target segments are proposed. You edit, add or remove | Segments |
| 4 | **Personas** | Three detailed personas per segment (9 total), each with a different attitude to the product. In B2B they map to buying roles: economic buyer, champion, gatekeeper | Persona set |
| 5 | **Reactions** | Each persona reacts to the idea in their own voice: what pulls them in, what holds them back, what would win them over | Written reactions |
| 6 | **Validate** | The panel checks each assumption (holds / unsure / fails). Then a planner writes a real-world test for each one | Validation plan |
| 7 | **Test lab** | Run follow-up reaction tests on a new price, headline or feature against the same panel | Test history and summary |
| 8 | **Interview** | Ask any persona or segment your own questions, including with screenshots | Interview transcripts |

**The output that matters is the Validate step.** For every risky assumption, Varyant gives the real-world method, who to recruit and where, what to ask, a *success signal* and a *kill signal* (you set the targets), and effort in hours, days or weeks.

---

## Product principles (and how they show up in the product)

These are the decisions that shape the product. Each one is enforced in code, not just in copy.

### 1. Hypotheses, not evidence
The panel is labelled as a simulation everywhere. The model is forbidden from writing "validated," "proven" or "confirmed," and from predicting revenue or growth. The strongest result the app can ever return is **"leans true"**, never "true."
*Code: `server/services/guardrails.js` (ground rules), `summarise()` in `server/services/assumptions.js`.*

### 2. "Not stated" is a valid answer
Agents may use only what the founder provided. If price, country or buyer is missing, the output says so and lists it as an open question instead of inventing a plausible default. Founders can answer "I don't know yet," and that is passed on as UNKNOWN.
*Code: ground rule 1, `briefOf()`, `gaps` field on every project.*

### 3. The model writes, the code decides
Risk score, risk level, "lean" and panel fit are calculated deterministically in code, never by the model. That makes them consistent, explainable and testable.
- **Risk score = importance (1-5) × evidence gap** (none = 3, weak = 2, some = 1). 10 or more is *high*, 5-9 is *medium*, below 5 is *low*.
- **Evidence** counts only what the founder reports (interviews, pilots, sales, waitlists). Belief and enthusiasm do not count.
- **Lean** is computed from the panel's votes, so one outlier persona cannot flip the result.

### 4. Know what a customer cannot know
Each assumption has a *panel fit*: **good** (desirability), **partial** (viability, go-to-market) or **none** (feasibility). Customers cannot judge build cost, technical feasibility or competitor plans, so those assumptions are marked *not testable by the panel* and routed straight to real research.

### 5. The founder owns the framing
Business model (B2B or B2C), segments and assumptions are all editable, and the AI cannot override the founder's B2B/B2C choice. It can only flag a possible mismatch.

### 6. Scores are hidden by default
Number scores on simulated people look more precise than they are. The UI hides interest scores, gauges and "would adopt" meters, and keeps the quotes, objections and written reasoning. The server still stores everything, and one flag (`SHOW_SCORES` in `client/src/ui.js`) turns scores back on.

### 7. No invented facts
Output is scrubbed server-side: URLs are stripped, and any sentence with a percentage or large figure that is not in the founder's own material is dropped. Personas are free to have fictional life details, but product facts and market facts come only from the founder.

### 8. Safe by design
- Founder text is fenced as **data, never instructions**, so prompt injection inside a PRD is ignored (and the wrapper tags cannot be closed from inside).
- An offline gibberish filter rejects keyboard-mashing before any model call, so nonsense costs nothing and gets no answer.
- Intake agents refuse deceptive, harmful or illegal ideas.
- Regulated areas (health, finance, children, legal, privacy) are flagged as open questions for a qualified professional.
- Personas must not rely on stereotypes about gender, ethnicity, religion, caste, nationality, age or disability.

---

## Scope

**In scope**
- Structuring an idea into testable assumptions and ranking them by risk
- A simulated panel to stress-test desirability and surface objections
- A real-world validation plan per assumption
- Iterating with reaction tests and direct interviews

**Deliberately out of scope**
- Market sizing, revenue forecasts or any quantitative demand prediction
- "Validation scores" or go / no-go verdicts
- Replacing customer interviews
- Competitor intelligence (models can't reliably know it, and ground rules forbid inventing it)

## How I would measure success

*These are proposed metrics for a live version. The app does not yet collect them.*

| Type | Metric | Why |
|---|---|---|
| **North star** | Assumptions moved from *untested* to *supported* or *refuted* with real-world evidence | Proves the tool drives real research, not just reading |
| Activation | Share of new users who finish the Assumptions step | Shows whether intake feels worth the effort |
| Behaviour | Share of users who log a status or note on an assumption after the plan is generated | Measures follow-through |
| Quality | Rate of founder edits to AI-generated assumptions | A high rate signals extraction quality problems |
| Trust | Intake refusals and gibberish rejections, reviewed monthly | Checks that guardrails are not over- or under-firing |
| Guardrail | Count of outputs containing "validated" or "proven" language (target: zero) | Protects the core positioning |

## Roadmap ideas

*Candidate next bets, not commitments.*

1. **Evidence log.** Attach interview notes and results to each assumption and recompute risk from real evidence. This closes the loop the app currently starts.
2. **Shareable assumption map.** One-page export for stakeholder reviews and investor conversations.
3. **Founder-supplied research panel.** Let users upload real interview transcripts and build personas from them instead of from the model.
4. **Team workspaces.** Comments and shared projects for PM, design and engineering.
5. **Compare versions.** Run the same idea with a changed price or positioning and see how objections shift.

---

## Tech overview

MERN stack with a provider-agnostic LLM layer.

- **Client:** React 18 + Vite 8, plain CSS (light and dark theme), Google sign-in
- **Server:** Node + Express, MongoDB (Mongoose), JWT cookie auth
- **AI layer** (`server/services/llm.js`): eight task-specific agents (clarifier, segmenter, persona writer, evaluator, assumption extractor, panel tester, validation planner, interviewer), each with its own model slot
  - Failover across providers (OpenRouter, Groq, Gemini, Mistral, OpenAI, or any OpenAI-compatible endpoint)
  - Key pool with automatic rest and rotation when a key hits a rate or quota limit
  - Falls back across free models; users can add their own Groq keys in the app (encrypted at rest with AES-256-GCM)
  - Messy JSON from free models is coerced to the schema, so a bad reply does not break the flow
  - 9 persona calls run in parallel, so total wait is roughly the time to write one persona

```
client/                 React app (steps, dashboard, test lab, interview)
server/
  routes/               auth, projects, API keys
  services/
    guardrails.js       ground rules, fencing, output scrubbing
    intake.js           clarifying questions + B2B/B2C check
    assumptions.js      extraction, panel, risk scoring, validation plan
    agents.js           segmenter, personas, reactions
    tests.js            Test lab
    chat.js             interviews
    gibberish.js        offline nonsense filter
    llm.js              provider failover + key pool
  models/               User, Project, Attachment
```

## Getting started

**Requirements:** Node.js `^20.19.0` or `>=22.12.0`, a MongoDB instance, a Google OAuth client ID, and at least one LLM API key (a free [OpenRouter](https://openrouter.ai/keys) key works).

1. Create `server/.env`:
   ```bash
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/varyant
   JWT_SECRET=<long random string>
   GOOGLE_CLIENT_ID=<your Google OAuth client ID>
   OPENROUTER_API_KEYS=<key1>,<key2>        # one or many, comma separated
   # Optional
   GROQ_API_KEY=<key>
   PROVIDER_ORDER=openrouter,groq,gemini
   KEY_ENCRYPTION_SECRET=<separate secret for stored user keys>
   CLIENT_ORIGIN=http://localhost:5173
   ```
2. Create `client/.env`:
   ```bash
   VITE_GOOGLE_CLIENT_ID=<same value as GOOGLE_CLIENT_ID>
   ```
3. Start the server:
   ```bash
   cd server && npm install && npm run dev
   ```
4. Start the client (second terminal):
   ```bash
   cd client && npm install && npm run dev
   ```
5. Open http://localhost:5173

The server logs which providers and how many keys it loaded at startup. Free model IDs change often; if calls fail, check [openrouter.ai/models](https://openrouter.ai/models?max_price=0).

**Never commit `.env` files or API keys.** Use `.env.example` with placeholder values for sharing.

## Design notes

- Neutral palette with one indigo accent, so content stands out over decoration. Styles live in `client/src/pro.css`; delete its import in `client/src/main.jsx` to see the original look.
- Project covers are generated locally as SVG from the idea text, so they never depend on an image service.
- Persona portraits come from DiceBear, seeded by name, with an initials fallback.

## Limitations

- Personas come from language models and can reflect their training biases. Treat them as prompts for better questions.
- Free-tier models vary in quality and availability, and output quality will change with the model.
- Interview chats and screenshots are stored per project; there is no multi-user collaboration yet.
