# DegreeOS

Helps Indian students work out whether a US master's is worth the loan: the full cost, the EMI, when it pays for itself, and what happens if the H-1B does not come through.

![Landing page](docs/images/landing.jpg)

## What it does

- **Discover and compare** programs. 11 at 7 real universities carry costs read from the universities' own pages, with links. Another 200 invented ones are there to practise on.
- **Plan the money.** Change any input and the cost, loan, EMI, payback and NPV recalculate.
- **Watch it play out.** A tank drains while you study and refills once you earn, for the base case, a slow start, or a missed H-1B.
- **Ask questions** in the chat on every page. It answers from the same calculator and shows its sources.
- **Consultant workspace** for clients and branded reports, and an **admin area** for verification and data imports.

![Money story](docs/images/money-story.jpg)

## Run it

You need Python 3.11+ and Node 20.19+. On macOS, Linux or WSL:

```bash
./start.sh
```

**The app opens at http://localhost:3000**

| Address | What it is |
|---|---|
| http://localhost:3000 | The app. Open this one |
| http://localhost:8001 | The backend. It sends you to the app |
| http://localhost:8001/api/docs | Every API call, to read and try |

Windows PowerShell, in two terminals:

```powershell
cd backend; copy .env.example .env; python -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt
.venv\Scripts\uvicorn server:app --port 8001
```
```powershell
cd frontend; npm ci; npm run dev
```

Then open http://localhost:3000.

No keys are needed. You sign in by picking a persona, and data lives in memory until the server stops.

## Settings

In `backend/.env`. Restart after a change.

| Setting | What it does |
|---|---|
| `MONGO_URL` | Keeps data. `docker compose up -d` gives you a local MongoDB, or use Atlas |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Real accounts. Persona sign-in turns off by itself |
| `ADMIN_EMAIL` | These verified emails become admins at first sign-in, or at the next restart if there is no admin yet |
| `LLM_API_KEY` | Free-form chat, with a key from any of the providers below. Without it, the chat answers common questions from templates |
| `LLM_MODEL`, `LLM_PROVIDER`, `LLM_BASE_URL` | Another model, or another provider |
| `CHAT_DAILY_LIMIT` | The most AI-written answers per day, to cap the cost. Default 300 |
| `APP_ORIGINS` | Your own web address, for example `https://degreeos.onrender.com`. Sign-in tokens made for any other site are refused |
| `DEMO_AUTH` | Persona sign-in for your own computer. The hosted image ignores it |

### Adding an AI key

Put the key in `backend/.env` as `LLM_API_KEY=...`, check it with `cd backend && .venv/bin/python check_llm.py`, then restart. On a host, add it in the host's settings page. Never commit it or paste it into a chat.

| Key from | Starts with | Default model |
|---|---|---|
| Google Gemini | `AIza` or `AQ.` | `gemini-3.8-flash` |
| Groq | `gsk_` | `openai/gpt-oss-120b` |
| OpenAI | `sk-` | `gpt-6-luna` |
| Anthropic | `sk-ant-` | `claude-sonnet-5-5` |
| OpenRouter | `sk-or-` | none, so set `LLM_MODEL` |
| Anything else that speaks the OpenAI chat format | | Set `LLM_BASE_URL` and `LLM_MODEL` |

The model must support tool calling. Defaults were checked in December 2026; providers retire models, so change `LLM_MODEL` if one stops working. Free plans can have terms that let the provider use what is sent, so read them before inviting real users.

## How it fits together

```
React + TypeScript + Vite + Tailwind  ->  FastAPI  ->  MongoDB (or in memory)
                                             |-- lib/finance.py      every figure comes from here
                                             |-- routers/chat.py     chat: read-only tools on top of it
                                             |-- lib/llm.py          any AI provider
                                             `-- lib/guardrails.py   what the chat will not do
```

| Motion | Made with |
|---|---|
| River behind the headline, with ripples under the pointer | A WebGL shader, `components/water/riverShader.ts` |
| Money tank | Canvas, with a row of springs as the surface, `components/water/WaterTank.tsx` |
| Scroll scenes and gliding numbers | GSAP and ScrollTrigger |
| Globe in the closing section | Vanta and three, pinned at 0.134.0, loaded only when you get near it |
| Smooth scroll on the landing page | Lenis |

Visitors who ask their device for less motion get the finished page without it.

## Chat guardrails

1. **Before anything else:** messages about self-harm get a caring reply with Indian helplines. Forged documents, attempts to change the bot's rules, lender picks and "guarantee me a job" get a fixed, honest reply. None of these reach the AI model.
2. **Private numbers** (Aadhaar, PAN, passport, card, account, passwords) are removed before the model sees the message.
3. **Read-only tools.** The model can search, analyse and compare. It cannot change anything.
4. **Every reply is checked.** If it has a figure no tool returned, a promise, a lender's name or a web address, it is replaced with an answer straight from the calculator.
5. **Limits:** 1,000 characters a message, 20 messages a minute per address, and a daily cap on AI answers.

Pattern checks catch the common cases, not every case. Read real conversations during testing and add what they miss to `backend/lib/guardrails.py`.

## Who can do what

| | Visitor | Student, sponsor | Consultant, approved | Admin |
|---|---|---|---|---|
| Browse, compare, plan, chat | Yes | Yes | Yes | Yes |
| Save and open their own analyses | | Yes | Yes | Yes |
| Client records, notes, client reports | | | Their own only | Can open a report by its link, and that is logged |
| Approve consultants, change roles, import data, read the log | | | | Yes |

- The server decides, on every request. The role is read from the database each time, never from the sign-in token or the request, so a change takes effect at once.
- People pick student, sponsor or consultant after signing up. Consultants wait for an admin. Nobody can pick admin.
- Pausing or removing a consultant closes their client records and client reports straight away. Nothing is deleted, so restoring them brings it all back.
- The last admin cannot be demoted. Role changes, approvals and admin views of private reports go in the activity log.
- `backend/tests/test_access.py` tries every protected route as every role. A new route without a rule fails the tests.

## Put it online

The `Dockerfile` builds one image that serves the site and the API.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Avani19051/degreeos)

Click the button, sign in to Render and approve. It reads `render.yaml`, and no keys are needed to start: visitors can browse, compare, plan and chat, but not sign in or save. Add keys later in the service's Environment tab. On the free plan the site sleeps after 15 quiet minutes and takes about a minute to wake.

For accounts, add the Clerk keys and `MONGO_URL` together. Without a database, saved work is lost each time the server restarts. [docs/USER_TESTING.md](docs/USER_TESTING.md) is a plan for a first test with real students.

## Tests

```bash
cd backend && .venv/bin/python -m pytest
cd frontend && npm run build        # type check and build
```

Both run on every push. Set `TEST_MONGO_URL` to test against a real MongoDB; use an empty server, because the tests write to a database called `degreeos_test`.

## Good to know

- Salaries for real programs are national US pay for the job (BLS, 25th percentile), not that university's graduates.
- Costs were checked on 16 December 2026 and projected to 2027-28 where a university had not published them. Each program says which.
- NPV leaves out loan interest and the salary given up while studying, so real returns are lower. The planner says so.
- These are estimates, not financial or immigration advice.
