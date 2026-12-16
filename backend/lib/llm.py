"""One way to call any AI provider.

Put a key in LLM_API_KEY and the provider is worked out from how the key starts. Claude uses Anthropic's
own API; everyone else speaks the OpenAI chat format. The key stays on the server: it is never sent to the
browser, logged or put in an error.

Check a key with: python check_llm.py
"""

import json
import os
from collections.abc import Awaitable, Callable
from dataclasses import dataclass

import httpx

TURNS = 6  # tool rounds before giving up


@dataclass(frozen=True)
class Provider:
    name: str
    url: str
    model: str
    starts: tuple[str, ...] = ()


# The order matters: "sk-" is the start of several providers' keys, so it comes last.
PROVIDERS = [
    Provider("anthropic", "", "claude-sonnet-5-5", ("sk-ant-",)),
    Provider("groq", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b", ("gsk_",)),
    Provider("gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.8-flash", ("AIza", "AQ.")),
    Provider("openrouter", "https://openrouter.ai/api/v1", "", ("sk-or-",)),
    Provider("openai", "https://api.openai.com/v1", "gpt-6-luna", ("sk-",)),
]


@dataclass(frozen=True)
class Settings:
    provider: str
    url: str
    model: str
    key: str

    def __repr__(self) -> str:  # so a stray log line cannot show the key
        return f"Settings({self.provider}, {self.model})"


class SetupError(Exception):
    """The settings cannot work. The message is safe to show: it never holds the key."""


def settings() -> Settings | None:
    """None when there is no key. Raises SetupError when there is one that cannot be used."""
    env = lambda name: os.environ.get(name, "").strip()  # noqa: E731
    key = env("LLM_API_KEY") or env("ANTHROPIC_API_KEY")
    if not key:
        return None
    name, url, model = env("LLM_PROVIDER").lower(), env("LLM_BASE_URL").rstrip("/"), env("LLM_MODEL") or env("CHAT_MODEL")
    if url:
        if not url.startswith(("https://", "http://localhost", "http://127.0.0.1")):
            raise SetupError("LLM_BASE_URL must start with https://")
        if not model:
            raise SetupError("Set LLM_MODEL as well as LLM_BASE_URL")
        return Settings(name or "custom", url, model, key)
    if name:
        found = next((p for p in PROVIDERS if p.name == name), None)
        if not found:
            raise SetupError(f"LLM_PROVIDER must be one of {', '.join(p.name for p in PROVIDERS)}, or set LLM_BASE_URL and LLM_MODEL")
    else:
        found = next((p for p in PROVIDERS if key.startswith(p.starts)), None)
        if not found:
            raise SetupError("Could not tell which provider this key is for. Set LLM_PROVIDER, or LLM_BASE_URL and LLM_MODEL")
    if not (model or found.model):
        raise SetupError(f"Set LLM_MODEL to the {found.name} model you want. It must support tool calling")
    return Settings(found.name, found.url, model or found.model, key)


def problem() -> str:
    try:
        settings()
        return ""
    except SetupError as e:
        return str(e)


def anthropic_client(s: Settings):
    import anthropic

    return anthropic.AsyncAnthropic(api_key=s.key, timeout=40, max_retries=1)


def http_client(s: Settings) -> httpx.AsyncClient:
    return httpx.AsyncClient(base_url=s.url + "/", timeout=40, headers={"Authorization": f"Bearer {s.key}"})


async def run(system: str, messages: list[dict], tools: dict[str, tuple], call: Callable[[str, dict], Awaitable[dict]]) -> str:
    """Let the model use the tools until it answers. `tools` maps a name to (description, properties, required)."""
    s = settings()
    if s is None:
        raise SetupError("No key is set")
    return await (_anthropic if s.provider == "anthropic" and not s.url else _openai)(s, system, list(messages), tools, call)


def _schema(properties: dict, required: list) -> dict:
    return {"type": "object", "properties": properties, "required": required}


async def _anthropic(s, system, messages, tools, call) -> str:
    specs = [{"name": n, "description": d, "input_schema": _schema(p, r)} for n, (d, p, r) in tools.items()]
    client = anthropic_client(s)
    for _ in range(TURNS):
        reply = await client.messages.create(model=s.model, max_tokens=900, system=system, tools=specs, messages=messages)
        if reply.stop_reason != "tool_use":
            return "".join(b.text for b in reply.content if b.type == "text").strip()
        messages.append({"role": "assistant", "content": reply.content})
        messages.append({"role": "user", "content": [{"type": "tool_result", "tool_use_id": b.id, "content": json.dumps(await call(b.name, dict(b.input)))} for b in reply.content if b.type == "tool_use"]})
    raise RuntimeError("the model did not finish")


async def _openai(s, system, messages, tools, call) -> str:
    specs = [{"type": "function", "function": {"name": n, "description": d, "parameters": _schema(p, r)}} for n, (d, p, r) in tools.items()]
    body = {"model": s.model, "messages": [{"role": "system", "content": system}, *messages], "tools": specs}
    if s.provider == "openai" and s.model.startswith("gpt-6"):
        body["reasoning_effort"] = "none"  # these models only use tools on this endpoint with reasoning off
    async with http_client(s) as client:
        for _ in range(TURNS):
            response = await client.post("chat/completions", json=body)
            if response.is_error:
                raise RuntimeError(f"{s.provider} answered {response.status_code}: {_reason(response).replace(s.key, '[key]')}")
            message = response.json()["choices"][0]["message"]
            if not message.get("tool_calls"):
                return (message.get("content") or "").strip()
            body["messages"].append(message)  # sent back untouched: Gemini keeps its thought signatures in here
            for c in message["tool_calls"]:
                try:
                    args = json.loads(c["function"].get("arguments") or "{}")
                    result = await call(c["function"]["name"], args if isinstance(args, dict) else {})
                except json.JSONDecodeError:
                    result = {"error": "Those inputs are not valid JSON"}
                body["messages"].append({"role": "tool", "tool_call_id": c["id"], "content": json.dumps(result)})
    raise RuntimeError("the model did not finish")


def _reason(response: httpx.Response) -> str:
    try:
        data = response.json()
        data = data[0] if isinstance(data, list) else data
        return str(data["error"].get("message", data["error"]))[:300]
    except Exception:
        return "no details"
