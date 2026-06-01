"""Generic attachment endpoints.

POST   /attachments/{entity_type}/{entity_id}          — upload a file
GET    /attachments/{entity_type}/{entity_id}          — list attachments
GET    /attachments/{id}/download                      — get presigned URL
DELETE /attachments/{id}                               — delete
"""
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.dependencies import get_current_user
from app.db.base import get_db
from app.models.attachment import Attachment
from app.models.user import User

router = APIRouter(prefix="/attachments")

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


class AttachmentOut(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    filename: str
    content_type: str
    size_bytes: int
    created_at: str

    @classmethod
    def from_orm(cls, a: Attachment) -> "AttachmentOut":
        return cls(
            id=a.id,
            entity_type=a.entity_type,
            entity_id=a.entity_id,
            filename=a.filename,
            content_type=a.content_type,
            size_bytes=a.size_bytes,
            created_at=a.created_at.isoformat() if a.created_at else "",
        )


@router.post("/{entity_type}/{entity_id}", response_model=AttachmentOut)
async def upload_attachment(
    entity_type: str,
    entity_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = await file.read()
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File troppo grande (max 50 MB).")

    from app.core.storage import get_storage
    storage = get_storage()
    key = storage.upload(data, file.filename or "upload", file.content_type or "application/octet-stream")

    attachment = Attachment(
        entity_type=entity_type,
        entity_id=entity_id,
        storage_key=key,
        filename=file.filename or "upload",
        content_type=file.content_type or "application/octet-stream",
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
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    rows = (await db.execute(
        select(Attachment)
        .where(Attachment.entity_type == entity_type, Attachment.entity_id == entity_id)
        .order_by(Attachment.created_at.desc())
    )).scalars().all()
    return [AttachmentOut.from_orm(a) for a in rows]


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    attachment = (await db.execute(
        select(Attachment).where(Attachment.id == attachment_id)
    )).scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Allegato non trovato.")

    from app.core.storage import get_storage
    url = get_storage().presign(attachment.storage_key)
    return {"url": url, "filename": attachment.filename}


@router.delete("/{attachment_id}", status_code=204)
async def delete_attachment(
    attachment_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    attachment = (await db.execute(
        select(Attachment).where(Attachment.id == attachment_id)
    )).scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="Allegato non trovato.")
    if attachment.uploaded_by != current_user.id and not current_user.is_superuser:
        raise HTTPException(status_code=403, detail="Non autorizzato.")

    from app.core.storage import get_storage
    get_storage().delete(attachment.storage_key)
    await db.delete(attachment)
    await db.commit()
