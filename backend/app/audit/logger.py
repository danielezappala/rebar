import logging
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.audit import AuditEvent
from app.models.user import User

logger = logging.getLogger(__name__)


async def audit_log(
    db: AsyncSession,
    actor: User | None,
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    entity_label: str | None = None,
    changes: dict | None = None,
) -> None:
    """
    Registra un evento di audit. Non-raising: in caso di errore logga e ritorna.
    Non fa commit — il commit spetta all'endpoint chiamante.
    """
    try:
        event = AuditEvent(
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else "system",
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            entity_label=entity_label,
            changes=changes,
        )
        db.add(event)
        await db.flush()
    except Exception:
        logger.exception(
            "audit_log failed (action=%s entity_type=%s entity_id=%s) — audit skipped",
            action, entity_type, entity_id,
        )
