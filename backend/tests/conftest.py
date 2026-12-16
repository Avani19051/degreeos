import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
# Set before the app is imported; load_dotenv never overrides these.
os.environ.update(MONGO_URL=os.environ.get("TEST_MONGO_URL", ""), DB_NAME="degreeos_test", DEMO_AUTH="true", CLERK_PUBLISHABLE_KEY="", CLERK_SECRET_KEY="", ANTHROPIC_API_KEY="", LLM_API_KEY="", LLM_MODEL="", LLM_PROVIDER="", LLM_BASE_URL="", CHAT_MODEL="")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from server import app  # noqa: E402


@pytest.fixture(scope="session")
def api():
    with TestClient(app) as client:
        yield client


@pytest.fixture(scope="session")
def as_(api):
    """as_("demo_student")("get", "/me") calls the API as that persona."""
    tokens = {}

    def persona(name):
        if name not in tokens:
            tokens[name] = api.post(f"/api/demo/session/{name}").json()["token"]
        return lambda method, path, **kw: getattr(api, method)(f"/api{path}", headers={"Authorization": f"Bearer {tokens[name]}"}, **kw)

    return persona
