"""Generic attachment endpoints.

POST   /attachments/{entity_type}/{entity_id}          — upload a file
GET    /attachments/{entity_type}/{entity_id}          — list attachments
GET    /attachments/{id}/download                      — get presigned URL
DELETE /attachments/{id}                               — delete
"""
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import require_permission
from app.db.base import get_db
from app.models.attachment import Attachment
from app.models.user import User
from app.core.config import settings

router = APIRouter(prefix="/attachments")

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


def _check_content_type(content_type: str) -> None:
    """Valida il content-type contro la whitelist configurata (se presente)."""
    allowed = [t.strip() for t in settings.ATTACHMENT_ALLOWED_TYPES.split(",") if t.strip()]
    if allowed and content_type not in allowed:
        raise HTTPException(
            status_code=415,
            detail=f"Tipo file non consentito: {content_type}. Consentiti: {', '.join(allowed)}",
        )


class AttachmentOut(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    category: Optional[str]
    filename: str
    content_type: str
    size_bytes: int
    uploaded_by: Optional[int]
    created_at: str

    @classmethod
    def from_orm(cls, a: Attachment) -> "AttachmentOut":
        return cls(
            id=a.id,
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            category=a.category,
            filename=a.filename,
            content_type=a.content_type,
            size_bytes=a.size_bytes,
            uploaded_by=a.uploaded_by,
            created_at=a.created_at.isoformat() if a.created_at else "",
        )


@router.post("/{entity_type}/{entity_id}", response_model=AttachmentOut)
async def upload_attachment(
    entity_type: str,
    entity_id: int,
    file: UploadFile = File(...),
    category: Optional[str] = Query(None, description="Categoria documento (es. contract, photo)"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("attachments.upload")),
):
    data = await file.read()
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File troppo grande (max 50 MB).")

    content_type = file.content_type or "application/octet-stream"
    _check_content_type(content_type)

    from app.core.storage import get_storage
    storage = get_storage()
    key = storage.upload(data, file.filename or "upload", content_type)

    attachment = Attachment(
        entity_type=entity_type,
        entity_id=entity_id,
        category=category,
        storage_key=key,
        filename=file.filename or "upload",
        content_type=content_type,
        size_bytes=len(data),
        uploaded_by=current_user.id,
    )
    db.add(attachment)
    await db.commit()
    await db.refresh(attachment)
    return AttachmentOut.from_orm(attachment)


@router.get("/{entity_type}/{entity_id}", response_model=list[AttachmentOut])
async def list_attachments(
    entity_type: str,
    entity_id: int,
    category: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("attachments.read")),
):
    q = (
        select(Attachment)
        .where(Attachment.entity_type == entity_type, Attachment.entity_id == entity_id)
    )
    if category:
        q = q.where(Attachment.category == category)
    rows = (await db.execute(q.order_by(Attachment.created_at.desc()))).scalars().all()
    return [AttachmentOut.from_orm(a) for a in rows]


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("attachments.read")),
):
    attachment = (await db.execute(
        select(Attachment).where(Attachment.id == attachment_id)
    )).scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Allegato non trovato.")

    from app.core.storage import get_storage
    url = get_storage().presign(attachment.storage_key)
    return {"url": url, "filename": attachment.filename, "category": attachment.category}


@router.delete("/{attachment_id}", status_code=204)
async def delete_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("attachments.delete")),
):
    attachment = (await db.execute(
        select(Attachment).where(Attachment.id == attachment_id)
    )).scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Allegato non trovato.")

    # I superuser e chi ha attachments.delete possono eliminare qualsiasi allegato.
    # Gli utenti normali solo i propri (upload_by).
    if not current_user.is_superuser and attachment.uploaded_by != current_user.id:
        raise HTTPException(status_code=403, detail="Non autorizzato.")

    from app.core.storage import get_storage
    get_storage().delete(attachment.storage_key)
    await db.delete(attachment)
    await db.commit()
