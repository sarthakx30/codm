"""Alias endpoints: list, save, and delete player aliases."""
from typing import Any, Dict, List
from fastapi import APIRouter, HTTPException, status
from server.app.repositories import alias_repo
from server.app.schemas import AliasApplyRequest, AliasApplyResponse

router = APIRouter(prefix="/aliases", tags=["Aliases"])

@router.get("", response_model=Dict[str, str])
async def list_aliases():
    """Retrieve all raw name to canonical name alias mappings."""
    return await alias_repo.get_all_aliases()

@router.get("/records", response_model=List[Dict[str, Any]])
async def list_alias_records():
    """Retrieve all alias records with metadata."""
    return await alias_repo.get_all_alias_records()

@router.post("", status_code=status.HTTP_200_OK)
async def update_aliases(aliases: Dict[str, str]):
    """Save or update alias mappings."""
    await alias_repo.save_aliases_batch(aliases)
    return {"saved": True, "count": len(aliases)}

@router.post("/apply", response_model=AliasApplyResponse, status_code=status.HTTP_200_OK)
async def apply_alias(req: AliasApplyRequest):
    """Save an alias mapping and retroactively rename matching historical players."""
    clean_raw = req.raw_name.strip()
    clean_canonical = req.canonical_name.strip()
    if not clean_raw or not clean_canonical:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both raw_name and canonical_name are required."
        )
    if clean_raw.lower() == clean_canonical.lower():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Raw alias cannot match canonical name."
        )
    rows_updated = await alias_repo.apply_alias_and_rename(
        clean_raw,
        clean_canonical,
        update_history=req.update_history
    )
    return AliasApplyResponse(
        saved=True,
        raw_name=clean_raw,
        canonical_name=clean_canonical,
        rows_updated=rows_updated
    )

@router.delete("/{raw_name}", status_code=status.HTTP_200_OK)
async def delete_alias(raw_name: str):
    """Delete a raw name to canonical name alias mapping."""
    deleted = await alias_repo.delete_alias(raw_name)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alias not found")
    return {"deleted": True, "raw_name": raw_name}
