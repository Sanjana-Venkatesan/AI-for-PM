# Persona Lab (MERN + OpenRouter free models)

Flow: product description or PRD -> Agent 1 proposes segments (you edit/add/remove) -> Agent 2 writes 3 personas per segment -> Agent 3 evaluates each persona's reaction to the product.

## Run
Use Node.js `^20.19.0` or `>=22.12.0` for the Vite 8 client.

1. Get a free key at https://openrouter.ai/keys
2. In one terminal, run `cd server && cp .env.example .env` (add key, Mongo URI), then `npm install && npm run dev`.
3. In a second terminal, run `cd client && npm install && npm run dev` -> http://localhost:5173

Each agent has its own model in `server/services/llm.js` (override via `.env`). Free model IDs change often; check https://openrouter.ai/models?max_price=0 if a call fails.
