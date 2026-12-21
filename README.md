# Smart Study Buddy — AI Study Assistant

Smart Study Buddy is an AI-powered academic study assistant supporting **two deployment targets** in one repository:
- **Vercel (React 19 + Vite + Serverless Functions)** — `src/`, `api/`, and `vercel.json` using `@google/genai` with SSE streaming
- **Render (Python + LangChain + Streamlit)** — `app.py`, `chatbot/`, and `render.yaml`

**GitHub Repository:** [Vedantvijayvargiya-06/AI_ChatBot](https://github.com/Vedantvijayvargiya-06/AI_ChatBot)
**Live Vercel URL:** [dumb-chatbot-brown.vercel.app](https://dumb-chatbot-brown.vercel.app/)
**Live Render URL:** [dumb-chatbot.onrender.com](https://dumb-chatbot.onrender.com/)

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
- **10 Subject Focus Presets**: Python, Java, C, C++, DBMS, DSA, OS, CN, AI/ML, and Mathematics
- **Dynamic Starter Questions** tailored to the selected subject
- **Live Word-by-Word Streaming** in both runtimes (`st.write_stream` on Render/Streamlit; SSE streaming + Stop button in the web preview)
- **One-Click Follow-Up Actions** (**Simplify**, **Give example**, **Quiz me**, **Short notes**) under the latest AI response
- **Modern Dual-Theme UI** (Dark & Light mode) using **Fraunces**, **Plus Jakarta Sans**, and **IBM Plex Mono**, ambient canvas styling, and audited WCAG contrast across Streamlit widgets and React components
- **Markdown & Syntax-Highlighted Code Blocks** with copy-friendly answers and code blocks
- **Session-Based Conversation Memory** (caps context at the last 10 successful turns and excludes failed responses)
- **Clear Chat Confirmation** and **Retry Question** button on failed turns
- **Hardened Gemini Integration** with API key validation, model fallback (`gemini-3.8-flash` → `gemini-3.5-flash` → `gemini-3-flash-preview` → `gemini-helium`), safe chunk extraction (`_chunk_to_text`), 60-second request timeouts, secret redaction in logs, and friendly error handling

---

## Technology Stack

### Primary Stack (Render / Local Python)
| Technology | Purpose |
| --- | --- |
| Python 3.10–3.12 | Runtime |
| Streamlit (`>=1.40,<2`) | Interactive web UI & WebSocket server |
| LangChain (`langchain-core`) | Prompt templates & LCEL pipeline |
| `langchain-google-genai` | Gemini LLM integration |
| Google Gemini API | Generative AI model |
| `python-dotenv` | Local `.env` loading |
| `pytest` | Offline unit & UI test suite |

### Web & Vercel Stack (React + Serverless Functions)
| Technology | Purpose |
| --- | --- |
| Node.js 22 + Express / Vercel Functions | Server-side API routes (`/api/health`, `/api/chat`, `/api/chat/stream`, `/api/chat/clear`) |
| `@google/genai` | Server-side Gemini Interactions API |
| React 19 + Vite + Tailwind CSS v4 | Dual-theme responsive UI |
| `highlight.js` + `react-markdown` | Safe Markdown & code highlighting |

---

## Architecture Diagram

```text
Student Question + Selected Study Mode + Subject Focus
                          │
                          ▼
   ┌─────────────────────────────────────────────┐
   │ System Prompt Builder (Mode + Subject)      │
   │ + Last 10 Successful Conversation Turns     │
   └─────────────────────────────────────────────┘
                          │
                          ▼
   ┌─────────────────────────────────────────────┐
   │ LangChain LCEL (Python/Streamlit)           │
   │ ChatPromptTemplate | ChatGoogleGenerativeAI |
   │                    | StrOutputParser        │
   │                                             │
   │ (or Express + @google/genai Interactions)   │
   └─────────────────────────────────────────────┘
                          │
                          ▼
       Google Gemini API (with model fallback)
                          │
                          ▼
        Markdown Answer + Code Blocks + Copy
```

---

## Screenshots

Existing screenshots are located in `/screenshots/`:
- `screenshots/01_home.png`
- `screenshots/02_chatbot_conversation.png`
- `screenshots/03_invalid_api_key.png`
- `screenshots/04_pytest_results.png`

---

## Installation Instructions (Windows)

1. Install **Python 3.10, 3.11, or 3.12** from [python.org](https://www.python.org/downloads/) and check **"Add Python to PATH"**.
2. Clone the repository and open a terminal in the project folder:

```cmd
git clone https://github.com/Vedantvijayvargiya-06/AI_ChatBot.git
cd AI_ChatBot
```

3. Create and activate a virtual environment:

```cmd
python -m venv venv
venv\Scripts\activate
```

4. Install dependencies:

```cmd
pip install -r requirements.txt
```

---

## Google Gemini API Key Setup

1. Open [Google AI Studio API Keys](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** and copy it.
3. Copy `.env.example` to `.env` in the project root:

```cmd
copy .env.example .env
```

4. Edit `.env` and set your key (no quotes, no extra spaces):

```env
GOOGLE_API_KEY=AIza...your_key_here
GEMINI_MODEL=
STUDY_BUDDY_DEBUG=0
```

Never commit `.env` to Git. It is already listed in `.gitignore`.

---

## Local Execution

```cmd
venv\Scripts\activate
streamlit run app.py
```

Open `http://localhost:8501` in your browser.

To run the Node.js/React web preview locally:

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GOOGLE_API_KEY` | Yes (Python/Render) | — | Your Google Gemini API key from Google AI Studio |
| `GEMINI_API_KEY` | Optional (Node.js) | Falls back to `GOOGLE_API_KEY` | API key for the Express `@google/genai` runtime |
| `GEMINI_MODEL` | No | `gemini-3.8-flash` → fallbacks | Override the default Gemini model name |
| `STUDY_BUDDY_DEBUG` | No | `0` | Set to `1` to log redacted provider errors for debugging |
| `PYTHON_VERSION` | Render Blueprint | `3.11.9` | Python runtime version on Render |

---

## Deploying to Render (Step-by-Step)

> **Live Status:** Verified online at **[dumb-chatbot.onrender.com](https://dumb-chatbot.onrender.com/)** (`/` and `/_stcore/health` returning `HTTP 200` / `ok`, `/_stcore/host-config` returning valid Streamlit config).

### Option A — Deploy via Blueprint (`render.yaml`)

1. Push your updated code to GitHub (`Vedantvijayvargiya-06/AI_ChatBot`).
2. Sign in to [Render](https://dashboard.render.com/).
3. Click **New + → Blueprint**.
4. Connect your GitHub account and select `Vedantvijayvargiya-06/AI_ChatBot`.
5. Render automatically detects `render.yaml` and configures:
   - **Runtime:** Python (`3.11.9`)
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `streamlit run app.py --server.port $PORT --server.address 0.0.0.0 --server.headless true`
   - **Health check path:** `/_stcore/health`
6. When prompted for environment variables with `sync: false`:
   - Paste your real key into **`GOOGLE_API_KEY`**.
   - Leave **`GEMINI_MODEL`** blank unless you want to force a specific model.
7. Click **Apply** and wait for the build to complete.

### Option B — Manual Web Service Setup on Render

1. Go to **New + → Web Service** and select your GitHub repository.
2. Enter these exact settings:
   - **Environment / Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `streamlit run app.py --server.port $PORT --server.address 0.0.0.0 --server.headless true`
   - **Health Check Path:** `/_stcore/health`
3. Open **Environment** (in the left sidebar of your service settings on Render) → **Add Environment Variable**:
   - Key: `GOOGLE_API_KEY`
   - Value: your Gemini API key from Google AI Studio
   - Optionally add `PYTHON_VERSION` = `3.11.9` and `STUDY_BUDDY_DEBUG` = `0`.
4. Click **Save Changes** and **Manual Deploy → Deploy latest commit**.

---

## Deploying to Vercel (Step-by-Step)

> **Live Vercel URL:** **[dumb-chatbot-brown.vercel.app](https://dumb-chatbot-brown.vercel.app/)** (`/` `200`, `/api/health` `200`, `/api/chat` GET `405` / empty POST `400`, `/api/chat/stream` empty SSE error `200`, `/api/chat/clear` `200`).

This repository includes a dedicated **React + Vite + Vercel Serverless Functions** setup (`vercel.json`, `api/health.js`, `api/chat.js`, `api/chat/stream.js`, `api/chat/clear.js`, `api/_lib.js`, and `server/assistant.js`) so it deploys cleanly to Vercel while keeping the Render Python/Streamlit files intact.

1. Push the latest code (including `vercel.json`, `api/`, `server/`, `src/`, `package.json`, `tsconfig.json`, and `vite.config.ts`) to GitHub (`Vedantvijayvargiya-06/AI_ChatBot`).
2. Sign in to [Vercel](https://vercel.com/new) and click **Add New → Project**.
3. Import your GitHub repository `Vedantvijayvargiya-06/AI_ChatBot`.
4. Confirm the build settings (auto-detected from `vercel.json`):
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm install`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Open **Environment Variables** and add:
   - **`GEMINI_API_KEY`** (or **`GOOGLE_API_KEY`**): your Gemini API key from Google AI Studio
   - **`GEMINI_MODEL`** *(optional)*: leave blank to use the default fallback chain (`gemini-helium` → `gemini-3.5-flash-lite`), or set `gemini-3.8-flash` if your key needs it
6. Click **Deploy**.
7. Once deployed, open `https://<your-project>.vercel.app/api/health` and confirm it returns:
   ```json
   { "ok": true, "runtime": "vercel" }
   ```

> **Note:** Vercel serverless functions cannot host the Python **Streamlit** app (`app.py`) because Streamlit requires persistent WebSockets. On Vercel, users run the **React/Vite** app backed by stateless `api/` serverless functions (the browser sends the last 10 turns on every request so conversation memory works across cold starts). Keep **Render** for the Python/LangChain/Streamlit version.

---

## Testing

Run the offline Python test suite (no Gemini API key or internet required):

```cmd
python -m pytest -v
```

Run Python syntax validation across all Python files:

```bash
python3 -m py_compile app.py chatbot/__init__.py chatbot/assistant.py tests/test_chatbot.py tests/test_ui.py
```

Build and type-check the Node.js/React web runtime:

```bash
npm run lint
npm run build
```

---

## Security Practices

- API keys are read strictly from environment variables (`GOOGLE_API_KEY` / `GEMINI_API_KEY`), never hardcoded.
- `.env` and `.streamlit/secrets.toml` are excluded from Git via `.gitignore`.
- Debug logging automatically redacts configured API keys before writing to logs.
- User-facing errors never expose raw stack traces or provider secrets (`showErrorDetails = false` in `.streamlit/config.toml`).
- Failed AI responses are never added to follow-up conversation context.

---

## Troubleshooting

- **Missing API key error:** Confirm `GOOGLE_API_KEY` is set in `.env` (locally) or in **Render → Environment** with no quotes or trailing spaces, then restart/redeploy.
- **Model not found (404):** Set `GEMINI_MODEL` to a model enabled for your key in Google AI Studio.
- **Rate limit (429):** Wait a minute for free-tier quota reset or switch to a billing-enabled API key.
- **504 `FUNCTION_INVOCATION_TIMEOUT` or busy/unavailable on Vercel:** `server/assistant.js` sets `timeout: 25_000` and `retryOptions: { attempts: 1 }` on the `@google/genai` client (disabling its default 5-attempt exponential backoff) with a `52s` total budget and automatic fallback from `gemini-helium` to `gemini-3.5-flash-lite` on timeout, 5xx, 404, or empty responses. If a specific model still times out, check **Vercel → Project → Logs** for `[study-buddy] model failure` and set `GEMINI_MODEL` to a model enabled for your key.
- **Inspecting unexpected errors:** Check **Vercel → Project → Logs** (runtime logs) for `[study-buddy] model failure`, or temporarily set `STUDY_BUDDY_DEBUG=1` on Render, then set it back to `0`.

---

## Final Deployment Checklist

- [x] Vercel deployment live at `https://dumb-chatbot-brown.vercel.app/` (`/` `HTTP 200`, `text/html`)
- [x] Vercel `/api/health` returns `200` `{"ok":true,"runtime":"vercel"}`
- [x] Vercel `/api/chat` GET returns `405` and empty POST returns `400` (`empty`)
- [x] Vercel `/api/chat/stream` empty POST returns `200` SSE `error` (`empty`) and `/api/chat/clear` returns `200` `{"ok":true}`
- [x] Fixed `504 FUNCTION_INVOCATION_TIMEOUT` & empty-response fallback in `server/assistant.js` (bounded `25s` SDK timeout, `retryOptions: { attempts: 1 }`, `52s` total budget, automatic fallback `gemini-helium` → `gemini-3.5-flash-lite` on timeout/5xx/404/empty)
- [x] Added immediate SSE `: connected` flush in `api/chat/stream.js`
- [x] Confirmed no `.pdf` documentation files exist in the repository
- [x] Render Python service live at `https://dumb-chatbot.onrender.com/` (`HTTP/2 200`)
- [x] Render health check `/_stcore/health` returns `ok`, `/_stcore/host-config` responds with valid JSON, `_streamlit_xsrf` configured (`SameSite=Lax`)
- [x] `render.yaml` configured (`PYTHON_VERSION: "3.11.9"`, empty optional `GEMINI_MODEL`, `sync: false` for `GOOGLE_API_KEY`)
- [x] Custom CSS/HTML switched to `st.html(...)` with zero blank lines (no leaked CSS text)
- [x] Safe Gemini chunk parsing (`_chunk_to_text`), secret redaction, model fallback, and Retry flow added
- [x] Node.js/React web app builds (`npm run build`), passes `tsc --noEmit`, and streams over SSE
- [x] Python syntax (`py_compile`) passes for `app.py`, `chatbot/`, and `tests/`
- [ ] Push updated `server/assistant.js`, `server/assistant.d.ts`, `api/chat/stream.js`, and `README.md` to GitHub so Vercel redeploys the timeout fix
- [ ] Retest a live question on `https://dumb-chatbot-brown.vercel.app/` after redeploy and check Vercel **Logs** if any model fails
- [ ] Run `python -m pytest -v` locally after installing `requirements.txt` (not available in this Node.js build container)
- [ ] Manually test one live question, follow-up button, theme switch, and Clear Chat in your browser on `https://dumb-chatbot.onrender.com/`
- [ ] Confirm `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) is saved in **Vercel → Environment Variables** and **Render → Environment**

---

## Future Enhancements

- PDF / lecture notes upload (RAG with embeddings)
- Saved multi-conversation history across devices
- Voice input and multi-language explanations
- Downloadable study notes & quiz exports (Markdown / PDF)
