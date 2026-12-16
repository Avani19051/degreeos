"""Admin surface: consultant verification decisions, role management, the
audit log, and CSV/Excel import of catalog data. Every route requires the
admin role, enforced server-side."""

import io
from datetime import datetime, timezone
from uuid import uuid4

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from pymongo import ReturnDocument

from lib.authz import IN_ENV, RANK, ROLES, audit, effective_role, require_role
from lib.db import db
from models.user import DecisionIn, RoleIn

router = APIRouter()
MAX_UPLOAD = 5 * 1024 * 1024

UNIVERSITY_TEMPLATE = """name,city,state,type,ranking,acceptance_rate,source,academic_year
Sample University,Sample City,California,private,25,0.42,https://example.edu/facts,2025-26
Another University,Sample Town,New York,public,60,,,2025-26
"""

PROGRAM_TEMPLATE = """name,university_name,field,duration_months,tuition_total_usd,living_monthly_usd,avg_starting_salary_usd,placement_rate,source,academic_year
MS Computer Science,Sample University,Computer Science,20,48000,1800,115000,0.88,https://example.edu/cs-costs,2025-26
MS Data Science,Sample University,Data Science,18,46000,1800,108000,,,2025-26
"""

DECISIONS = {
    "approve": ("consultant", "approved"),
    "reject": ("student", "rejected"),
    "suspend": ("consultant", "suspended"),
    "revoke": ("student", "revoked"),
}


def _utc(value):
    if isinstance(value, datetime) and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def _num(row: dict, col: str, errors: list, row_no: int, required: bool = False,
         default: float | None = None, minimum: float | None = None):
    raw = str(row.get(col, "") or "").strip()
    if raw == "":
        if required:
            errors.append({"row": row_no, "field": col, "message": "missing required value"})
            return None
        return default
    try:
        val = float(raw.replace(",", "").replace("$", "").replace("₹", "").replace("%", ""))
    except ValueError:
        errors.append({"row": row_no, "field": col, "message": f"'{raw}' is not a number"})
        return None
    if minimum is not None and val < minimum:
        errors.append({"row": row_no, "field": col, "message": f"must be at least {minimum:g}"})
        return None
    return val


def _meta(row: dict, filename: str) -> dict:
    """Importing is not verifying: a row counts as verified only when it names its source."""
    source = str(row.get("source", "") or "").strip()
    year = str(row.get("academic_year", "") or "").strip() or "2025-26"
    return {"source": source or f"Admin import: {filename}", "academic_year": year, "currency": "USD",
            "verification": "verified" if source else "imported"}


async def _validate_universities(df: pd.DataFrame, filename: str) -> tuple[list, list]:
    errors: list = []
    clean: list = []
    for i, raw_row in df.iterrows():
        row_no, row = i + 2, {k: raw_row.get(k, "") for k in df.columns}
        name = str(row.get("name", "") or "").strip()
        city = str(row.get("city", "") or "").strip()
        state = str(row.get("state", "") or "").strip()
        if not name:
            errors.append({"row": row_no, "field": "name", "message": "missing university name"})
            continue
        if not city or not state:
            errors.append({"row": row_no, "field": "city", "message": "city and state are required"})
            continue
        utype = str(row.get("type", "") or "").strip().lower() or "private"
        if utype not in ("public", "private"):
            errors.append({"row": row_no, "field": "type", "message": "type must be 'public' or 'private'"})
            continue
        ranking = _num(row, "ranking", errors, row_no, default=999, minimum=1)
        acceptance = _num(row, "acceptance_rate", errors, row_no, minimum=0)
        if acceptance is not None and acceptance > 1:
            acceptance = acceptance / 100  # accept 45 or 0.45
        clean.append({
            "name": name, "city": city, "state": state, "type": utype,
            "ranking": int(ranking or 999), "acceptance_rate": None if acceptance is None else round(acceptance, 3),
            "key": f"{name}|{city}".lower(), "meta": _meta(row, filename),
        })
    return errors, clean


async def _validate_programs(df: pd.DataFrame, filename: str) -> tuple[list, list]:
    errors: list = []
    clean: list = []
    unis = {u["name"].strip().lower(): u async for u in db.universities.find({}, {"_id": 0, "id": 1, "name": 1, "city": 1, "state": 1, "type": 1, "ranking": 1})}
    for i, raw_row in df.iterrows():
        row_no, row = i + 2, {k: raw_row.get(k, "") for k in df.columns}
        name = str(row.get("name", "") or "").strip()
        uni_name = str(row.get("university_name", "") or "").strip()
        field = str(row.get("field", "") or "").strip()
        if not name:
            errors.append({"row": row_no, "field": "name", "message": "missing program name"})
            continue
        if not uni_name:
            errors.append({"row": row_no, "field": "university_name", "message": "missing university name"})
            continue
        if not field:
            errors.append({"row": row_no, "field": "field", "message": "missing STEM field"})
            continue
        uni = unis.get(uni_name.lower())
        if uni is None:
            errors.append({"row": row_no, "field": "university_name",
                           "message": f"university '{uni_name}' not in catalog — import universities first"})
            continue
        duration = _num(row, "duration_months", errors, row_no, required=True, minimum=1)
        tuition = _num(row, "tuition_total_usd", errors, row_no, required=True, minimum=1)
        living = _num(row, "living_monthly_usd", errors, row_no, required=True, minimum=0)
        salary = _num(row, "avg_starting_salary_usd", errors, row_no, required=True, minimum=1)
        placement = _num(row, "placement_rate", errors, row_no, minimum=0)
        if placement is not None and placement > 1:
            placement = placement / 100
        if any(v is None for v in (duration, tuition, living, salary)):
            continue  # required value failed; error already recorded
        clean.append({
            "name": name, "field": field, "degree": str(row.get("degree", "") or "MS").strip() or "MS",
            "duration_months": int(duration), "tuition_total_usd": tuition,
            "living_monthly_usd": living, "avg_starting_salary_usd": salary,
            "placement_rate": None if placement is None else round(placement, 3), "stem_designated": True,
            "university_id": uni["id"], "university_name": uni["name"], "city": uni.get("city", ""),
            "state": uni.get("state", ""), "uni_type": uni.get("type", ""), "ranking": uni.get("ranking", 0),
            "key": f"{uni['id']}|{name}".lower(), "meta": _meta(row, filename),
        })
    return errors, clean


@router.get("/admin/import/template")
async def import_template(dataset: str = "programs", admin: dict = Depends(require_role("admin"))):
    content = PROGRAM_TEMPLATE if dataset == "programs" else UNIVERSITY_TEMPLATE
    return Response(
        content=content, media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=degreeos_{dataset}_template.csv"},
    )


@router.post("/admin/import")
async def import_catalog(
    file: UploadFile = File(...),
    dataset: str = Query("programs"),
    mode: str = Query("validate"),
    admin: dict = Depends(require_role("admin")),
):
    if dataset not in ("universities", "programs"):
        raise HTTPException(status_code=422, detail="dataset must be 'universities' or 'programs'")
    if mode not in ("validate", "commit"):
        raise HTTPException(status_code=422, detail="mode must be 'validate' or 'commit'")
    filename = file.filename or "upload.csv"
    content = await file.read(MAX_UPLOAD + 1)
    if len(content) > MAX_UPLOAD:
        raise HTTPException(status_code=413, detail="The file is larger than 5 MB")
    try:
        lower = filename.lower()
        if lower.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(content), dtype=str, keep_default_na=False)
        elif lower.endswith((".xlsx", ".xls")):
            df = pd.read_excel(io.BytesIO(content), dtype=str, keep_default_na=False)
        else:
            raise HTTPException(status_code=400, detail="Unsupported file type — upload .csv or .xlsx")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse file: {exc}")
    df.columns = [str(c).strip().lower().replace(" ", "_") for c in df.columns]

    if dataset == "universities":
        errors, clean = await _validate_universities(df, filename)
    else:
        errors, clean = await _validate_programs(df, filename)

    created = updated = 0
    if mode == "commit" and not errors:
        target = db.universities if dataset == "universities" else db.programs
        for item in clean:
            res = await target.update_one({"key": item["key"]}, {"$set": item, "$setOnInsert": {"id": str(uuid4())}}, upsert=True)
            if dataset == "universities" and not res.upserted_id:
                # Programs carry a copy of their university's details, so keep the copies in step.
                uni = await db.universities.find_one({"key": item["key"]}, {"id": 1})
                await db.programs.update_many({"university_id": uni["id"]}, {"$set": {
                    "university_name": item["name"], "city": item["city"], "state": item["state"],
                    "uni_type": item["type"], "ranking": item["ranking"]}})
            if res.upserted_id:
                created += 1
            else:
                updated += 1
        await audit(admin, "catalog_import", dataset,
                    f"file={filename!r} created={created} updated={updated} errors={len(errors)}")

    return {
        "mode": mode, "dataset": dataset, "total_rows": len(df),
        "created": created, "updated": updated, "errors": errors,
        "preview": clean[:5],
    }


@router.get("/consultant-applications")
async def list_applications(status: str = "pending", admin: dict = Depends(require_role("admin"))):
    query: dict = {"requested_role": "consultant"}
    if status != "all":
        query["verification_status"] = status
    docs = await db.users.find(query, {"_id": 0}).sort("created_at", -1).to_list(500)
    for d in docs:
        d["created_at"] = _utc(d.get("created_at"))
        d["role"] = effective_role(d.get("role"))
    return docs


@router.post("/users/{user_id}/consultant-decision")
async def consultant_decision(user_id: str, body: DecisionIn, admin: dict = Depends(require_role("admin"))):
    if body.decision not in DECISIONS:
        raise HTTPException(status_code=422, detail="decision must be approve, reject, suspend or revoke")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if effective_role(target.get("role")) == "admin":
        raise HTTPException(status_code=403, detail="Administrators cannot be changed here")
    if target.get("requested_role") != "consultant" and effective_role(target.get("role")) != "consultant":
        raise HTTPException(status_code=409, detail="This person has not applied to be a consultant")
    role, status = DECISIONS[body.decision]
    if body.decision == "reject" and effective_role(target.get("role")) != "consultant":
        role = effective_role(target.get("role"))  # a sponsor whose application is turned down is still a sponsor
    await db.users.update_one({"user_id": user_id}, {"$set": {"role": role, "verification_status": status}})
    await audit(admin, f"consultant_{body.decision}", user_id,
                f"{target.get('email', '')} -> role={role}, status={status}" + (f"; note={body.note}" if body.note else ""))
    return {"user_id": user_id, "role": role, "verification_status": status}


@router.get("/audit-log")
async def audit_log(limit: int = Query(100, le=500), admin: dict = Depends(require_role("admin"))):
    docs = await db.audit_log.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    for d in docs:
        d["created_at"] = _utc(d.get("created_at"))
    return docs


@router.get("/users")
async def list_users(admin: dict = Depends(require_role("admin"))):
    people = await db.users.find(IN_ENV, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {
        "roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]],
        "users": [
            {
                "user_id": p.get("user_id", ""), "email": p.get("email", ""), "name": p.get("name", ""),
                "role": effective_role(p.get("role")), "verification_status": p.get("verification_status", "none"),
                "agency_name": p.get("agency_name", ""), "created_at": _utc(p.get("created_at")),
            }
            for p in people
        ],
    }


@router.patch("/users/{user_id}/role")
async def set_role(user_id: str, body: RoleIn, admin: dict = Depends(require_role("admin"))):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(status_code=403, detail="Not allowed")
    target = await db.users.find_one({"user_id": user_id, **IN_ENV}, {"_id": 0})
    if target is None:
        raise HTTPException(status_code=404, detail="Not found")
    if (effective_role(target.get("role")) == "admin" and body.role != "admin"
            and await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1):
        raise HTTPException(status_code=409, detail="Keep at least one admin")
    if body.role == effective_role(target.get("role")):
        return {"user_id": user_id, "role": body.role}
    update = {"role": body.role, "role_chosen": True}
    # Approval follows the role: an admin making someone a consultant approves them, and leaving the role ends it.
    if body.role == "consultant":
        update |= {"verification_status": "approved", "requested_role": "consultant"}
    elif target.get("verification_status") in ("approved", "suspended"):
        update |= {"verification_status": "none", "requested_role": None}
    await db.users.update_one({"user_id": user_id}, {"$set": update})
    await audit(admin, "role_changed", user_id, f"{target.get('email', '')} -> role={body.role}")
    return {"user_id": user_id, "role": body.role}
