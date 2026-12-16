"""Profile and pathway endpoints: /me plus the one-time role selection made
after sign-up (consultant selections create a pending application)."""

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import SELF_SELECTABLE, audit, current_member
from lib.db import db
from models.user import Me, PathwayIn

router = APIRouter()


@router.get("/me", response_model=Me)
async def get_me(member: dict = Depends(current_member)):
    return member


@router.post("/me/pathway", response_model=Me)
async def choose_pathway(body: PathwayIn, member: dict = Depends(current_member)):
    if body.role not in SELF_SELECTABLE:
        raise HTTPException(status_code=422, detail="Choose student, sponsor or consultant")
    if member["role"] == "admin":
        raise HTTPException(status_code=403, detail="Administrators cannot change their pathway")
    if member.get("verification_status") in ("approved", "suspended"):
        raise HTTPException(status_code=403, detail="Your access level is already set; ask an administrator to change it")

    if body.role == "consultant":
        agency = body.agency_name.strip()[:200]
        update = {"requested_role": "consultant", "verification_status": "pending",
                  "agency_name": agency, "role_chosen": True}
        action, details = "consultant_application", f"agency={agency!r}"
    else:
        update = {"role": body.role, "role_chosen": True, "verification_status": "none", "requested_role": None}
        action, details = "pathway_selected", f"role={body.role}"

    await db.users.update_one({"user_id": member["user_id"]}, {"$set": update})
    await audit(member, action, member["user_id"], details)
    fresh = await db.users.find_one({"user_id": member["user_id"]}, {"_id": 0})
    return {**fresh, "user_id": member["user_id"], "role": fresh.get("role") or "student"}
