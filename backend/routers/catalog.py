"""Public discovery: universities, programs, fields and the integration
inventory. Browsing is open; writes to the catalog are admin-only
(see routers/admin.py)."""

import re

from fastapi import APIRouter, HTTPException, Query

from lib.db import db
from models.catalog import DataSource, Program, ProgramList, University, UniversityDetail

router = APIRouter()

# Honest integration inventory: what is loaded, and what is only planned.
DATA_SOURCES = [
    DataSource(name="University cost pages", kind="Published tuition and living costs", status="active",
               note="11 real programs at 7 universities, read from their own pages on 16 Dec 2026. Not a live feed."),
    DataSource(name="US Bureau of Labor Statistics", kind="Salary benchmarks", status="active",
               note="May 2025 national wages by job, loaded by hand for the real programs. Not a live feed."),
    DataSource(name="DegreeOS Illustrative Model", kind="Costs & outcomes model", status="active",
               note="200 programs at invented universities, for trying the tool. Every figure is labeled demo."),
    DataSource(name="NCES IPEDS", kind="University & enrollment data", status="planned",
               note="Not connected in Phase 1 — module boundary reserved."),
    DataSource(name="College Scorecard", kind="Program-level outcomes", status="planned",
               note="Not connected in Phase 1 — module boundary reserved."),
    DataSource(name="University fee APIs", kind="Live tuition feeds", status="planned",
               note="Not connected in Phase 1 — module boundary reserved."),
    DataSource(name="Scholarship databases", kind="Funding discovery", status="planned",
               note="Not connected in Phase 1 — module boundary reserved."),
    DataSource(name="Lending partners", kind="Loan products & rates", status="planned",
               note="Not connected in Phase 1 — loan math uses your stated rate."),
    DataSource(name="Refinancing & risk analytics", kind="Post-graduation products", status="planned",
               note="Not connected in Phase 1 — module boundary reserved."),
]


def _rx(q: str) -> dict:
    return {"$regex": re.escape(q), "$options": "i"}


@router.get("/universities", response_model=list[University])
async def list_universities(q: str = "", state: str = "", type: str = "", limit: int = Query(100, le=300)):
    query: dict = {}
    if q:
        query["$or"] = [{"name": _rx(q)}, {"city": _rx(q)}, {"state": _rx(q)}]
    if state:
        query["state"] = state
    if type:
        query["type"] = type
    docs = await db.universities.find(query).sort([("meta.verification", -1), ("ranking", 1), ("name", 1)]).to_list(limit)
    return [University(**d) for d in docs]


@router.get("/universities/{uni_id}", response_model=UniversityDetail)
async def get_university(uni_id: str):
    doc = await db.universities.find_one({"id": uni_id})
    if not doc:
        raise HTTPException(status_code=404, detail="University not found")
    programs = await db.programs.find({"university_id": uni_id}).sort("name", 1).to_list(100)
    return UniversityDetail(university=University(**doc), programs=[Program(**p) for p in programs])


@router.get("/programs", response_model=ProgramList)
async def list_programs(
    q: str = "",
    field: str = "",
    state: str = "",
    uni_type: str = "",
    data: str = "",  # real | demo
    university_id: str = "",
    max_tuition: float | None = None,
    min_salary: float | None = None,
    max_duration: int | None = None,
    sort: str = "ranking",
    offset: int = Query(0, ge=0),
    limit: int = Query(24, le=100),
):
    query: dict = {}
    if q:
        query["$or"] = [{"name": _rx(q)}, {"university_name": _rx(q)}, {"city": _rx(q)}]
    if field:
        query["field"] = field
    if state:
        query["state"] = state
    if uni_type:
        query["uni_type"] = uni_type
    if university_id:
        query["university_id"] = university_id
    if data in ("real", "demo"):
        query["meta.verification"] = "demo" if data == "demo" else {"$ne": "demo"}
    if max_tuition is not None:
        query["tuition_total_usd"] = {"$lte": max_tuition}
    if min_salary is not None:
        query["avg_starting_salary_usd"] = {"$gte": min_salary}
    if max_duration is not None:
        query["duration_months"] = {"$lte": max_duration}

    sorts = {
        # Verified, sourced and imported programs come before demo ones.
        "ranking": [("meta.verification", -1), ("ranking", 1), ("tuition_total_usd", 1)],
        "tuition_asc": [("tuition_total_usd", 1)],
        "tuition_desc": [("tuition_total_usd", -1)],
        "salary_desc": [("avg_starting_salary_usd", -1)],
        "duration_asc": [("duration_months", 1)],
        "name": [("name", 1)],
    }
    order = sorts.get(sort, sorts["ranking"])
    total = await db.programs.count_documents(query)
    docs = await db.programs.find(query).sort(order).skip(offset).limit(limit).to_list(limit)
    return ProgramList(items=[Program(**d) for d in docs], total=total)


@router.get("/programs/fields", response_model=list[str])
async def list_fields():
    return sorted(await db.programs.distinct("field"))


@router.get("/programs/{program_id}", response_model=Program)
async def get_program(program_id: str):
    doc = await db.programs.find_one({"id": program_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Program not found")
    return Program(**doc)


@router.get("/data-sources", response_model=list[DataSource])
async def data_sources():
    return DATA_SOURCES
