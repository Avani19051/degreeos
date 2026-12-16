"""Role and tenant authorization primitives for DegreeOS.

Clerk owns identity; this module owns what the identity may see and do.
Roles live on the `users` doc (never in tokens, never in request bodies);
every query is scoped by tenant at the data layer.
"""

import os
from datetime import datetime, timezone
from uuid import uuid4

import requests
from fastapi import Depends, HTTPException
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError
from starlette.concurrency import run_in_threadpool

from lib.db import db
from lib.demo_auth import require_user

# Highest first; keep `admin` at the top.
ROLES = ["admin", "consultant", "sponsor", "student"]
DEFAULT_ROLE = "student"
RETIRED_ROLES: dict[str, str] = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
SELF_SELECTABLE = ["student", "sponsor", "consultant"]

ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_identity(user_id: str) -> tuple[str, str, bool]:
    """One Clerk lookup at first sign-in: (email, name, is_admin_email).

    Never caught-and-defaulted: if Clerk is unreachable the request fails and
    the next one retries — the role is written once and never downgraded.
    """
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    r = requests.get(
        f"https://api.clerk.com/v1/users/{user_id}",
        timeout=10,
        headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"},
    )
    r.raise_for_status()
    data = r.json()
    emails = data.get("email_addresses") or []
    primary = next((e for e in emails if e.get("id") == data.get("primary_email_address_id")), None)
    email = (primary or (emails[0] if emails else {})).get("email_address", "")
    name = " ".join(filter(None, [data.get("first_name"), data.get("last_name")])).strip()
    is_admin = any(
        e.get("email_address", "").lower() in admins and (e.get("verification") or {}).get("status") == "verified"
        for e in emails
    )
    return email, name, is_admin


async def current_member(user: dict = Depends(require_user)) -> dict:
    """The signed-in principal from the DB (role re-read every request, never from the token)."""
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        email, name, is_admin = await run_in_threadpool(_clerk_identity, uid)
        role = "admin" if is_admin else DEFAULT_ROLE
        if member is None:
            try:
                member = await db.users.find_one_and_update(
                    {"user_id": uid},
                    {"$setOnInsert": {
                        "user_id": uid, "email": email, "name": name, "role": role,
                        "verification_status": "none", "requested_role": None, "agency_name": "",
                        "role_chosen": role == "admin", "env": ENV,
                        "created_at": datetime.now(timezone.utc),
                    }},
                    upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER,
                )
            except DuplicateKeyError:
                member = await db.users.find_one({"user_id": uid}, {"_id": 0})
        else:  # a doc from before roles existed
            await db.users.update_one({"user_id": uid}, {"$set": {"role": role}})
            member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    return {**member, "user_id": uid, "env": ENV, "role": effective_role(member.get("role"))}


def tenant_scope(member: dict) -> dict:
    """Mandatory visibility filter for tenant-owned collections.

    Students/sponsors/consultants each live in their own workspace
    (tenant_id == their user_id); consultants' client records carry the
    consultant's tenant_id, so workspaces never mix. Admins read platform-wide.
    """
    if member["role"] == "admin":
        return {}
    return {"tenant_id": member["user_id"]}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(status_code=403, detail="Not allowed")
        return member
    return check


def require_consultant(member: dict = Depends(current_member)) -> dict:
    """Only an admin-verified consultant may reach client workspaces."""
    if member["role"] != "consultant" or member.get("verification_status") != "approved":
        raise HTTPException(status_code=403, detail="Consultant access requires admin verification")
    return member


async def audit(actor: dict, action: str, target: str = "", details: str = "") -> None:
    """Append-only trail of role changes, approvals and admin actions."""
    await db.audit_log.insert_one({
        "id": str(uuid4()),
        "actor_id": actor.get("user_id", ""),
        "actor_email": actor.get("email", ""),
        "action": action,
        "target": target,
        "details": details,
        "created_at": datetime.now(timezone.utc),
    })
