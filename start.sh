#!/usr/bin/env bash
# Runs DegreeOS locally. Needs Python 3.11+ and Node 20.19+.
set -euo pipefail
cd "$(dirname "$0")/backend"
[ -f .env ] || cp .env.example .env
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q -r requirements-dev.txt
.venv/bin/uvicorn server:app --host 127.0.0.1 --port 8001 &
api=$!
trap 'kill $api' EXIT
cd ../frontend
[ -d node_modules ] || npm ci
echo "Open http://localhost:3000"
npm run dev
