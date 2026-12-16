"""Any provider's key works the same way. A stand-in server speaks the OpenAI chat format."""
import json

import httpx
import pytest

from lib import llm
from routers import chat


@pytest.fixture(autouse=True)
def fresh():
    chat._hits.clear()
    chat._model_use.update(day=None, count=0)


@pytest.mark.parametrize("key, provider, model", [
    ("sk-ant-api03-x", "anthropic", "claude-sonnet-5-5"), ("gsk_x", "groq", "openai/gpt-oss-120b"), ("AIzaSyX", "gemini", "gemini-3.8-flash"), ("sk-proj-x", "openai", "gpt-6-luna"),
])
def test_the_key_names_its_provider(monkeypatch, key, provider, model):
    monkeypatch.setenv("LLM_API_KEY", f"  {key} ")  # pasted with spaces
    s = llm.settings()
    assert (s.provider, s.model, s.key) == (provider, model, key)
    assert key not in repr(s)
    monkeypatch.setenv("LLM_MODEL", "another")
    assert llm.settings().model == "another"


@pytest.mark.parametrize("env, says", [
    ({"LLM_API_KEY": "mystery"}, "LLM_PROVIDER"), ({"LLM_API_KEY": "sk-or-x"}, "LLM_MODEL"), ({"LLM_API_KEY": "x", "LLM_PROVIDER": "nope"}, "must be one of"),
    ({"LLM_API_KEY": "x", "LLM_BASE_URL": "https://ai.example/v1"}, "LLM_MODEL"), ({"LLM_API_KEY": "x", "LLM_BASE_URL": "http://ai.example/v1", "LLM_MODEL": "m"}, "https"),
])
def test_bad_settings_say_what_to_fix_and_the_chat_still_works(api, monkeypatch, env, says):
    for k, v in env.items():
        monkeypatch.setenv(k, v)
    assert says in llm.problem() and "mystery" not in llm.problem()
    assert api.post("/api/chat", json={"message": "is cmu worth it"}).json()["mode"] == "template"


def serve(monkeypatch, key, *replies):
    """Answers each request with the next reply, and keeps what was sent."""
    sent, queue = [], list(replies)

    def handle(request):
        sent.append((str(request.url), request.headers["authorization"], json.loads(request.content)))
        status, body = queue.pop(0)
        return httpx.Response(status, json=body)

    monkeypatch.setenv("LLM_API_KEY", key)
    monkeypatch.setattr(llm, "http_client", lambda s: httpx.AsyncClient(base_url=s.url + "/", headers={"Authorization": f"Bearer {s.key}"}, transport=httpx.MockTransport(handle)))
    return sent


def say(text):
    return 200, {"choices": [{"message": {"role": "assistant", "content": text}}]}


def use(name, arguments, **extra):
    return 200, {"choices": [{"message": {"role": "assistant", "content": None, "tool_calls": [{"id": "c1", "type": "function", "function": {"name": name, "arguments": arguments}, **extra}]}}]}


@pytest.mark.parametrize("key, host", [("gsk_x", "https://api.groq.com/openai/v1/"), ("AIzaX", "https://generativelanguage.googleapis.com/v1beta/openai/"), ("sk-x", "https://api.openai.com/v1/")])
def test_a_full_conversation(api, monkeypatch, key, host):
    pid = next(p["id"] for p in api.get("/api/programs?data=real&limit=50").json()["items"] if "Carnegie" in p["university_name"])
    sent = serve(monkeypatch, key, use("analyze_program", json.dumps({"program_id": pid}), extra_content={"google": {"thought_signature": "abc"}}), say("CMU costs about ₹1.55 crore in all."))
    r = api.post("/api/chat", json={"message": "is cmu worth it"}).json()
    assert (r["mode"], r["answer"]) == ("model", "CMU costs about ₹1.55 crore in all.") and r["sources"]
    assert [u for u, _, _ in sent] == [host + "chat/completions"] * 2 and sent[0][1] == f"Bearer {key}"
    messages = sent[1][2]["messages"]
    assert messages[0]["role"] == "system" and messages[-1]["role"] == "tool" and "total_cost_inr" in messages[-1]["content"]
    assert messages[-2]["tool_calls"][0]["extra_content"]["google"]["thought_signature"] == "abc"
    assert sent[0][2].get("reasoning_effort") == ("none" if key == "sk-x" else None)


def test_guardrails_hold_for_every_provider(api, monkeypatch):
    serve(monkeypatch, "gsk_x", say("You will earn $187,500, it is guaranteed."))
    assert api.post("/api/chat", json={"message": "is cmu worth it"}).json()["mode"] == "template"


def test_broken_arguments_are_handed_back_to_the_model(api, monkeypatch):
    sent = serve(monkeypatch, "gsk_x", use("search_programs", "{not json"), say("Which program do you mean?"))
    assert api.post("/api/chat", json={"message": "hello there"}).json()["mode"] == "model"
    assert "not valid JSON" in sent[1][2]["messages"][-1]["content"]


def test_a_refused_key_falls_back_and_is_never_shown(api, monkeypatch, caplog):
    key = "gsk_supersecretvalue"
    serve(monkeypatch, key, (401, {"error": {"message": f"Invalid API Key {key}"}}))
    r = api.post("/api/chat", json={"message": "is cmu worth it"})
    assert r.json()["mode"] == "template" and "not available" in r.json()["note"]
    assert "401" in caplog.text and key not in r.text + caplog.text
