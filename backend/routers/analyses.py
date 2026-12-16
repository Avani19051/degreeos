"""The finance engine over HTTP, plus saved analyses.

Anyone can calculate. Saving needs an account, and every saved analysis is recalculated on the
server and stamped with the caller's tenant, so a client can never submit its own results."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException

from lib.authz import audit, current_member, is_approved_consultant, own_scope, tenant_scope
from lib.db import db
from lib.finance import AnalysisInput, AnalysisOutput, compute_analysis
from models.analysis import Analysis, SaveAnalysisRequest
from models.catalog import MetaBlock

router = APIRouter()


def utc_doc(doc: dict) -> dict:
    """MongoDB returns naive datetimes; they are UTC."""
    if doc.get("created_at") and doc["created_at"].tzinfo is None:
        doc["created_at"] = doc["created_at"].replace(tzinfo=timezone.utc)
    return doc


@router.post("/analyze", response_model=AnalysisOutput)
async def analyze(body: AnalysisInput):
    return compute_analysis(body)


@router.get("/analyses", response_model=list[Analysis])
async def list_analyses(member: dict = Depends(current_member)):
    """Your own workspace only. Admins can open any analysis by id, but this page stays personal."""
    docs = await db.analyses.find(own_scope(member), {"_id": 0}).sort("created_at", -1).to_list(200)
    return [utc_doc(d) for d in docs]


@router.post("/analyses", response_model=Analysis)
async def save_analysis(body: SaveAnalysisRequest, member: dict = Depends(current_member)):
    program = await db.programs.find_one({"id": body.program_id}, {"_id": 0}) if body.program_id else None
    if body.program_id and not program:
        raise HTTPException(status_code=404, detail="Program not found")
    client_name = None
    if body.client_id:
        if not is_approved_consultant(member):
            raise HTTPException(status_code=403, detail="Consultant access requires admin verification")
        client = await db.clients.find_one({"id": body.client_id, "tenant_id": member["user_id"]}, {"_id": 0})
        if not client:
            raise HTTPException(status_code=404, detail="Client not found")
        client_name = client["name"]
    analysis = Analysis(
        tenant_id=member["user_id"], owner_id=member["user_id"], client_id=body.client_id, client_name=client_name,
        title=body.title.strip() or "Untitled analysis", program_id=body.program_id,
        program_name=(program or {}).get("name", "Custom program"), university_name=(program or {}).get("university_name", ""),
        inputs=body.inputs, outputs=compute_analysis(body.inputs),
        meta=(program or {}).get("meta") or MetaBlock(source="Figures you entered", verification="entered by you"),
        created_at=datetime.now(timezone.utc),
    )
    await db.analyses.insert_one(analysis.model_dump())
    await audit(member, "analysis_saved", analysis.id)
    return analysis


@router.get("/analyses/{analysis_id}", response_model=Analysis)
async def get_analysis(analysis_id: str, member: dict = Depends(current_member)):
    doc = await db.analyses.find_one({"id": analysis_id, **tenant_scope(member)}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Analysis not found")
    if doc["tenant_id"] != member["user_id"]:
        await audit(member, "analysis_viewed_by_admin", analysis_id, f"owner={doc['tenant_id']}")
    return utc_doc(doc)


@router.delete("/analyses/{analysis_id}")
async def delete_analysis(analysis_id: str, member: dict = Depends(current_member)):
    result = await db.analyses.delete_one({"id": analysis_id, **own_scope(member)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Analysis not found")
    await audit(member, "analysis_deleted", analysis_id)
    return {"deleted": True}
