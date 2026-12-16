"""Checks the AI key in .env with one real question. Run from backend/: .venv/bin/python check_llm.py"""

import asyncio

import lib.db  # noqa: F401  reads .env
from lib import llm


async def main() -> None:
    try:
        s = llm.settings()
    except llm.SetupError as e:
        return print(f"Not ready: {e}")
    if s is None:
        return print("No key yet. Put one after LLM_API_KEY= in backend/.env")
    print(f"Asking {s.provider}, model {s.model} ...")
    used = []

    async def call(name: str, args: dict) -> dict:
        used.append(name)
        return {"emi_inr": 161838}

    tools = {"get_emi": ("The monthly EMI for a program", {"program": {"type": "string"}}, ["program"])}
    try:
        answer = await llm.run("Use the tool, then answer in one short sentence.", [{"role": "user", "content": "What is the EMI for Georgia Tech?"}], tools, call)
    except Exception as e:
        return print(f"That did not work: {type(e).__name__}: {str(e).replace(s.key, '[key]')[:300]}")
    print(f"It answered: {answer}")
    print("Ready. Restart the app and the chat will use it." if used and answer else "It answered but did not use the tool. Pick a model that supports tool calling, in LLM_MODEL.")


asyncio.run(main())
