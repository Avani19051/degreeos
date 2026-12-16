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
./start.sh        # then open http://localhost:3000
```

Windows PowerShell, in two terminals:

```powershell
cd backend; copy .env.example .env; python -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt
.venv\Scripts\uvicorn server:app --port 8001
```
```powershell
cd frontend; npm ci; npm run dev
```

No keys are needed. You sign in by picking a persona, and data lives in memory until the server stops.

## Settings

In `backend/.env`. Restart after a change.

| Setting | What it does |
|---|---|
| `MONGO_URL` | Keeps data. `docker compose up -d` gives you a local MongoDB, or use Atlas |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Real accounts. Persona sign-in turns off by itself |
| `ADMIN_EMAIL` | These verified emails become admins at first sign-in |
| `ANTHROPIC_API_KEY` | Free-form chat. Without it, the chat answers common questions from templates |
| `CHAT_DAILY_LIMIT` | The most AI-written answers per day, to cap the cost. Default 300 |
| `DEMO_AUTH` | Persona sign-in. Never turn it on for a public server |

## How it fits together

```
React + TypeScript + Vite + Tailwind  ->  FastAPI  ->  MongoDB (or in memory)
                                             |-- lib/finance.py      every figure comes from here
                                             |-- routers/chat.py     chat: read-only tools on top of it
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

## Put it online

The `Dockerfile` builds one image that serves the site and the API. On [Render](https://render.com): New, Blueprint, pick this repository. It reads `render.yaml`. With no keys, visitors can browse, compare, plan and chat, but not sign in or save.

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
