# Persona Lab (MERN + OpenRouter free models)

Flow, one stage per screen: Idea -> Audience (Agent 1 proposes the 3 major segments; you edit/add/remove) -> Personas (Agent 2 writes 3 detailed personas per segment) -> Reactions (Agent 3 scores each persona's reaction). On the personas and reactions screens you can interview any persona (Agent 4, `POST /api/projects/:id/interview`; chats are kept in the browser, not saved).

## Run
Use Node.js `^20.19.0` or `>=22.12.0` for the Vite 8 client.

1. Get a free key at https://openrouter.ai/keys
2. In one terminal, run `cd server && cp .env.example .env` (add key, Mongo URI), then `npm install && npm run dev`.
3. In a second terminal, run `cd client && npm install && npm run dev` -> http://localhost:5173

Each agent has its own model in `server/services/llm.js` (override via `.env`). Free model IDs change often; check https://openrouter.ai/models?max_price=0 if a call fails.


## Artwork
Project covers are drawn locally as SVG from the idea text (`client/src/art.js`, `Cover` in `Visuals.jsx`), so they never depend on an image service or hit a rate limit. Persona portraits come from DiceBear (seeded by name); if one fails to load, an initials avatar is shown.

## OpenRouter key pool
Put all your keys in `server/.env` as `OPENROUTER_API_KEYS=key1,key2,key3` (a single `OPENROUTER_API_KEY` or numbered `OPENROUTER_API_KEY_1`, `_2`... also work and are merged). `server/services/llm.js` spreads calls across the keys. When a key returns a rate-limit, quota or credit error it is rested (until the reset time OpenRouter reports, otherwise 60 s, or 30 min for daily or credit limits) and the next key is used immediately. Calls also fall back across several free models. The server logs how many keys it loaded at startup, and the last 4 characters of the key that answered each call. Other providers (Groq, Gemini, ...) are optional and ignored unless you add a key for them.
## User interface (professional redesign, Nov 2026)

The interface was redesigned to look like a research workspace tool. **Only the look changed.** The server, the database and the API calls are exactly as before; every button still calls the same endpoint it did.

### What you will see
- **Sidebar on every signed-in page:** New project, Projects, your 5 most recent projects, Groq API keys, dark/light mode, and your account with sign-out. On phones it folds into a menu button at the top left.
- **Breadcrumb at the top:** `Varyant › Projects › project name`, so you always know where you are. Click a part to go back.
- **Projects page (dashboard):**
  - 4 summary tiles: projects, audience segments, personas, assumptions (counted from the project list the page already loads).
  - Search box plus stage and B2B/B2C filters (these filter in the browser; nothing new is sent to the server).
  - **Cards / List switch.** Your choice is remembered in this browser.
- **Project page:** the project header (cover, title you can click to rename, B2B/B2C tag, Edit brief, Delete), the 8 steps as tabs (locked steps show a lock), and the step content. On long steps the Back / Continue buttons stay pinned to the bottom of the screen. The Assumptions step shows the list on the left and the assumption map on the right.

### Scores are hidden (one switch)
Simulated personas are not real customers, so number scores can look more precise than they are. By default the interface **hides**:
- interest scores (x/10), segment rankings, gauges and the "would adopt" meter,
- the panel's "leans yes / leans no" labels and each person's holds/fails badge,
- the score numbers in the Test lab readout and history.

Everything written stays: quotes, what pulls people in, what holds them back, what would win them over, the panel's written read, and the real-world check plans.

The server still calculates and stores all scores. To show them again, open `client/src/ui.js` and change:
```js
export const SHOW_SCORES = false;   // change to true
```

### Files involved
| File | What it does |
|---|---|
| `client/src/Shell.jsx` | New. Sidebar + top bar wrapped around signed-in pages. |
| `client/src/Home.jsx` | Projects page: summary tiles, search/filters, Cards and List views. |
| `client/src/App.jsx` | Project page now uses the shell; project header and step tabs. |
| `client/src/Assumptions.jsx` | Same fields and actions; the map moved into a right-hand panel. |
| `client/src/pro.css` | New. The professional theme (light and dark). Loaded after `styles.css`. |
| `client/src/ui.js` | New. The `SHOW_SCORES` switch. |
| `Persona.jsx`, `Validate.jsx`, `TestLab.jsx`, `HeroSlider.jsx` | Score displays wrapped in `SHOW_SCORES`; segment colours start with indigo. |
| `Intake.jsx`, `InterviewChat.jsx` (and the files above) | Step labels now say "Step N of 8" (there are 8 steps, not 6). |

### Run and check it
1. Start the server and client as in **Run** above, then open http://localhost:5173.
2. Sign in, then check: the Cards/List switch, search, opening a project from the sidebar, renaming a title, moving between step tabs, Groq API keys, dark mode, deleting a project, signing out.
3. To check a production build: `cd client && npm run build` (output goes to `client/dist`).

### Design decisions
- **Neutral colours with one accent (indigo).** Black primary buttons, grey borders, small corner radii: the usual look of workspace tools, so the content stands out more than the decoration.
- **New styles go in a separate file (`pro.css`), loaded after the old one.** Every old class name still has a style, so no screen is left unstyled. To go back to the old look, delete the `import "./pro.css";` line in `client/src/main.jsx`.
- **Scores hidden by a switch, not deleted.** It is reversible in one line, and no stored data is touched.
- **Fixed an old styling clash:** `.strip` was used both for the persona cards row and the Validate holds/fails bar, so the later rule squashed the persona row. The persona row is now styled as `.ws .strip`.
