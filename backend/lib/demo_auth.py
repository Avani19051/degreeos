"""Local demo sign-in, so the whole app can be tried before Clerk keys exist.

On only when DEMO_AUTH=true, no Clerk secret is set, AND the app is not running from the hosted image
(which sets STATIC_DIR). Anyone who can reach the server can pick any persona, admin included: never set
DEMO_AUTH on a public host. Tokens die with the process.
"""

import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, HTTPException, Request

from clerk_auth import require_user as clerk_user
from lib.db import db

demo_router = APIRouter(prefix="/api/demo")
_SECRET = secrets.token_hex(32)

# user_id -> (label, profile). "demo_new" has not picked a pathway yet, so it shows onboarding.
PERSONAS: dict[str, tuple[str, dict]] = {
    "demo_student": ("Student", {"name": "Demo Student", "role": "student"}),
    "demo_sponsor": ("Parent or sponsor", {"name": "Demo Sponsor", "role": "sponsor"}),
    "demo_consultant": ("Verified consultant", {
        "name": "Demo Consultant", "role": "consultant", "requested_role": "consultant",
        "verification_status": "approved", "agency_name": "Demo STEM Advisors"}),
    "demo_admin": ("Administrator", {"name": "Demo Admin", "role": "admin"}),
    "demo_new": ("New account", {"name": "Demo Newcomer", "role": "student", "role_chosen": False}),
}


def demo_enabled() -> bool:
    return os.environ.get("DEMO_AUTH", "").lower() == "true" and not os.environ.get("CLERK_SECRET_KEY") and not os.environ.get("STATIC_DIR")


async def seed_personas() -> None:
    for uid, (_, profile) in PERSONAS.items():
        await db.users.update_one({"user_id": uid}, {"$setOnInsert": {
            "user_id": uid, "email": f"{uid.removeprefix('demo_')}@demo.invalid", "verification_status": "none",
            "requested_role": None, "agency_name": "", "role_chosen": True, "env": "demo",
            "created_at": datetime.now(timezone.utc), **profile}}, upsert=True)


@demo_router.get("/config")
def demo_config():
    on = demo_enabled()
    return {"enabled": on, "personas": [{"id": k, "label": v[0]} for k, v in PERSONAS.items()] if on else []}


@demo_router.post("/session/{persona}")
def demo_session(persona: str):
    if not demo_enabled() or persona not in PERSONAS:
        raise HTTPException(status_code=404, detail="Not found")
    expires = datetime.now(timezone.utc) + timedelta(hours=12)
    return {"token": jwt.encode({"sub": persona, "exp": expires}, _SECRET, algorithm="HS256"), "user_id": persona}


def require_user(request: Request) -> dict:
    """The signed-in user: from Clerk, or from a demo token while demo sign-in is on."""
    if not demo_enabled():
        return clerk_user(request)
    auth = request.headers.get("authorization", "")
    try:
        claims = jwt.decode(auth.removeprefix("Bearer "), _SECRET, algorithms=["HS256"])
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Not signed in")
    return {"user_id": claims["sub"], "session_id": None, "claims": claims}
