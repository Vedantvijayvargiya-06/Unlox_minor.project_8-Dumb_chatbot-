# Smart Study Buddy — AI Study Assistant

Smart Study Buddy is a fast, modern AI-powered academic study assistant built with **React 19, Vite, Tailwind CSS v4, and Google Gemini (`@google/genai`)**, deployed live on **Vercel** using stateless Node.js serverless API routes with real-time Server-Sent Events (SSE) streaming.

The repository also retains a **Python + LangChain (LCEL) + Streamlit** version (`app.py`, `chatbot/`, `render.yaml`) for local Python usage or optional Render hosting.

- **Live App (Vercel):** [dumb-chatbot-brown.vercel.app](https://dumb-chatbot-brown.vercel.app/)
- **GitHub Repository:** [Vedantvijayvargiya-06/AI_ChatBot](https://github.com/Vedantvijayvargiya-06/AI_ChatBot)
- **Render (Streamlit — Currently Suspended):** `https://dumb-chatbot.onrender.com/` *(HTTP 503 — suspended by owner after migrating to Vercel)*

---

## Features

- **7 Functional Study Modes** powered by tailored Gemini system prompts:
  - **General Chat** — Clear definitions, key points, and examples
  - **Study Mode** — Step-by-step concept walkthroughs with reflection prompts
  - **Short Notes** — Exam-ready concise revision notes and quick recall facts
  - **Quiz Generator** — 5 multiple-choice questions (A–D) with an answer key and explanations
  - **Explain Like I'm a Beginner** — Plain-language analogies and zero-jargon examples
  - **Code Explainer** — Line-by-line code walkthroughs with time/space complexity
  - **Interview Preparation** — Technical questions with answer outlines and pitfalls
- **10 Subject Focus Presets:** Python, Java, C, C++, DBMS, DSA, OS, CN, AI/ML, and Mathematics
- **Dynamic Starter Questions** tailored to the selected subject
- **Live Streaming Responses** over SSE (`/api/chat/stream`) with an immediate `: connected` flush and a **Stop** button
- **One-Click Follow-Up Actions** (**Simplify**, **Give example**, **Quiz me**, **Short notes**) under the latest answer
- **Modern Dual-Theme UI** (Dark & Light mode) featuring **Fraunces**, **Plus Jakarta Sans**, and **IBM Plex Mono**, ambient canvas styling, and WCAG-audited contrast
- **Markdown & Syntax-Highlighted Code Blocks** with one-click copy buttons for both answers and code snippets
- **Session-Based Conversation Memory** (retains the last 10 successful turns and excludes failed responses; sent on each request so memory works across serverless cold starts)
- **Clear Chat Confirmation** and **Retry Question** button on errors
- **Hardened Gemini Integration:**
  - Server-side API key validation (`GEMINI_API_KEY` or `GOOGLE_API_KEY`)
  - Bounded `25s` per-attempt SDK timeout with `retryOptions: { attempts: 1 }` and a `52s` total request budget (prevents `504 FUNCTION_INVOCATION_TIMEOUT`)
  - Automatic model fallback (`gemini-helium` → `gemini-3.5-flash-lite`) on `404`, `5xx`, timeout, or empty responses
  - Non-streaming fallback when a stream omits `step.delta` text chunks
  - Safe redacted runtime logging (`[study-buddy] model failure`)

---

## Technology Stack

### Production Stack (Vercel + Local Web)
| Technology | Purpose |
| --- | --- |
| React 19 + Vite 6 + Tailwind CSS v4 | Dual-theme responsive SPA |
| Vercel Node.js Functions (`api/*.js`) | Native ESM serverless routes (`/api/health`, `/api/chat`, `/api/chat/stream`, `/api/chat/clear`) |
| Express 5 (`server.ts`) | Local dev & preview server on port `3000` |
| `@google/genai` (`^2.4.0`) | Server-side Gemini Interactions API with streaming |
| `react-markdown`, `remark-gfm`, `highlight.js` | Safe Markdown & syntax-highlighted code rendering |

### Optional Python Stack (Local / Render)
| Technology | Purpose |
| --- | --- |
| Python 3.10–3.12 | Runtime |
| Streamlit (`>=1.40,<2`) | Interactive web UI & WebSocket server |
| LangChain (`langchain-core`, `langchain-google-genai`) | Prompt templates & LCEL pipeline |
| `python-dotenv` & `pytest` | Local `.env` loading & offline tests |

---

## Architecture & API Routes

```text
Student Question + Study Mode + Subject Focus + Last 10 Turns
                          │
                          ▼
  React/Vite Frontend (https://dumb-chatbot-brown.vercel.app/)
                          │
                          ▼
   Vercel Serverless Functions (api/*.js) / Express (server.ts)
     • GET  /api/health       -> { ok: true, runtime: "vercel" }
     • POST /api/chat         -> JSON response (non-streaming)
     • POST /api/chat/stream  -> Live SSE stream (: connected, delta, done, error)
     • POST /api/chat/clear   -> Clears session memory
                          │
                          ▼
        Shared Gemini Helper (server/assistant.js)
     • 25s attempt timeout, 52s budget, retryOptions: { attempts: 1 }
     • Fallback chain: gemini-helium -> gemini-3.5-flash-lite
     • Redacted error logging & stream -> non-stream recovery
                          │
                          ▼
                 Google Gemini API
```

---

## Project Structure

```text
├── api/
│   ├── _lib.js            # Shared body reader (1MB cap) & JSON helpers
│   ├── health.js          # GET /api/health (zero-dependency check)
│   ├── chat.js            # POST /api/chat
│   └── chat/
│       ├── stream.js      # POST /api/chat/stream (SSE + : connected flush)
│       └── clear.js       # POST /api/chat/clear
├── server/
│   ├── assistant.js       # Shared Gemini Interactions client (native ESM)
│   └── assistant.d.ts     # TypeScript declarations for server.ts
├── src/                   # React 19 UI, Markdown/CodeBlock, studyConfig
├── server.ts              # Local Express + Vite middleware server
├── vercel.json            # Vite build config, function maxDuration: 60, SPA rewrite
├── package.json           # Node >=20.0.0, scripts: dev, build, start, lint
├── app.py & chatbot/      # Optional Python/LangChain/Streamlit app
├── render.yaml            # Optional Render Blueprint (service currently suspended)
├── tests/                 # Offline Python unit & UI tests
└── screenshots/           # App screenshots
```

---

## Local Development

### Web / Vercel Runtime (Recommended)

```bash
git clone https://github.com/Vedantvijayvargiya-06/AI_ChatBot.git
cd AI_ChatBot
npm install
cp .env.example .env
```

Set your Gemini API key in `.env` (never commit `.env`):

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=
STUDY_BUDDY_DEBUG=0
```

Run locally:

```bash
npm run dev
```

Open `http://localhost:3000`.

### Optional Python / Streamlit Runtime

```bash
python -m venv venv
venv\Scripts\activate      # Windows (or source venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
streamlit run app.py
```

Open `http://localhost:8501`.

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes *(or `GOOGLE_API_KEY`)* | — | Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `GOOGLE_API_KEY` | Alternative / Python | — | Used automatically if `GEMINI_API_KEY` is unset; required for Streamlit/Render |
| `GEMINI_MODEL` | No | `gemini-helium` → `gemini-3.5-flash-lite` | Optional override to try a specific Gemini model first |
| `STUDY_BUDDY_DEBUG` | No | `0` | Set to `1` to enable extra redacted debug logs |
| `PYTHON_VERSION` | Render only | `"3.11.9"` | Python runtime version for `render.yaml` |

---

## Deploying to Vercel

1. Push your latest code to GitHub (`Vedantvijayvargiya-06/AI_ChatBot`).
2. Open [vercel.com/new](https://vercel.com/new) and import the repository.
3. Confirm the settings auto-detected from `vercel.json`:
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Under **Environment Variables**, add `GEMINI_API_KEY` (or `GOOGLE_API_KEY`), and optionally `GEMINI_MODEL`.
5. Click **Deploy**.
6. Verify `https://<your-project>.vercel.app/api/health` returns `{"ok":true,"runtime":"vercel"}`.

> **Note:** Vercel serverless functions host the **React/Vite + `api/*.js`** runtime. The Python **Streamlit** app (`app.py`) requires persistent WebSockets and cannot run on Vercel serverless functions — use Render (or local Python) if you want to run the Streamlit version.

---

## Verification & Testing

Build and type-check the Node.js/React app:

```bash
npm run lint
npm run build
```

Syntax-check the native ESM serverless handlers:

```bash
node --check server/assistant.js api/_lib.js api/health.js api/chat.js api/chat/stream.js api/chat/clear.js
```

Run offline Python checks (requires Python dependencies installed):

```bash
python3 -m py_compile app.py chatbot/__init__.py chatbot/assistant.py tests/test_chatbot.py tests/test_ui.py
python -m pytest -v
```

---

## Security Practices

- API keys are read strictly on the server from environment variables (`GEMINI_API_KEY` / `GOOGLE_API_KEY`), never hardcoded or shipped to the browser.
- `.env` and `.streamlit/secrets.toml` are ignored via `.gitignore`.
- Runtime error logs redact configured API keys before output.
- Failed responses are never added to follow-up conversation context.
- Request body parsing enforces a `1 MB` size limit.

---

## Troubleshooting

- **`500 FUNCTION_INVOCATION_FAILED` on Vercel:** Ensure all files inside `api/` and `server/assistant.js` are plain `.js` native ESM modules and no stale `.ts` duplicates exist in `api/`.
- **`504 FUNCTION_INVOCATION_TIMEOUT` or busy/unavailable errors:** `server/assistant.js` caps each call at `25s` with `retryOptions: { attempts: 1 }` and a `52s` total budget before falling back from `gemini-helium` to `gemini-3.5-flash-lite`. Check **Vercel → Project → Logs** for `[study-buddy] model failure` to inspect the exact redacted upstream error.
- **Model not found (`404`):** Set `GEMINI_MODEL` in **Vercel → Settings → Environment Variables** to a model enabled for your key in Google AI Studio, then redeploy.
- **Missing / rejected API key (`401`/`503`):** Verify `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) has no extra quotes or spaces, then redeploy.
- **Rate limit (`429`):** Wait a minute for free-tier quota reset or use a billing-enabled API key.

---

## Screenshots

Existing screenshots are located in `/screenshots/`:
- `screenshots/01_home.png`
- `screenshots/02_chatbot_conversation.png`
- `screenshots/03_invalid_api_key.png`
- `screenshots/04_pytest_results.png`

---

## Final Deployment Checklist

- [x] Production app live on Vercel at `https://dumb-chatbot-brown.vercel.app/` (`HTTP 200`, `text/html`)
- [x] `GET /api/health` returns `200` `{"ok":true,"runtime":"vercel"}`
- [x] `GET /api/chat` returns `405` and empty `POST /api/chat` returns `400` (`empty`)
- [x] Empty `POST /api/chat/stream` returns SSE `error` (`empty`) and `POST /api/chat/clear` returns `200` `{"ok":true}`
- [x] Live `POST /api/chat/stream` verified end-to-end on Vercel (`: connected` flush, live `delta` chunks, full `done` answer, `HTTP 200`)
- [x] Serverless routes migrated to native ESM `.js` (`api/*.js` + `server/assistant.js`), old `.ts` duplicates removed
- [x] Timeout & fallback hardened (`25s` per attempt, `retryOptions: { attempts: 1 }`, `52s` total budget, fallback `gemini-helium` → `gemini-3.5-flash-lite` on timeout/5xx/404/empty)
- [x] `npm run lint` (`tsc --noEmit`), `npm run build` (`vite build`), and `node --check` pass
- [x] Python syntax (`py_compile`) passes for `app.py`, `chatbot/`, and `tests/`
- [x] Confirmed no `.pdf` documentation files exist in the repository
- [x] Legacy Render deployment (`https://dumb-chatbot.onrender.com/`) checked — currently `503 Service Suspended` by owner
- [ ] Run `python -m pytest -v` locally if using the optional Python/Streamlit version

---

## Future Enhancements

- PDF / lecture notes upload (RAG with embeddings)
- Saved multi-conversation history across devices
- Voice input and multi-language explanations
- Downloadable study notes & quiz exports (Markdown / PDF)
