import asyncio
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.db.base import SessionLocal
from app.models.rbac import Role, Permission, role_permissions
from app.models.user import User
from app.core.config import settings

PERMISSIONS = [
    ("users.read", "Visualizzare gli utenti"),
    ("users.write", "Creare e modificare gli utenti"),
    ("users.delete", "Disattivare gli utenti"),
    ("users.invite", "Invitare nuovi utenti"),
    ("roles.read", "Visualizzare i ruoli"),
    ("roles.write", "Creare e modificare i ruoli"),
    ("jobs.read", "Visualizzare i job"),
    ("jobs.trigger", "Avviare nuovi job"),
    ("jobs.retry", "Riavviare i job"),
    ("audit.read", "Visualizzare l'audit log"),
    ("notifications.send", "Inviare notifiche email"),
    ("system.read", "Visualizzare le informazioni di sistema"),
    ("workflows.read", "Visualizzare workflow e istanze"),
    ("workflows.write", "Creare e avanzare istanze workflow"),
    ("workflows.admin", "Gestire definizioni workflow"),
    ("attachments.read", "Visualizzare e scaricare allegati"),
    ("attachments.upload", "Caricare nuovi allegati"),
    ("attachments.delete", "Eliminare allegati"),
]

ROLES = [
    {
        "key": "admin",
        "name": "Administrator",
        "description": "Accesso completo a tutte le funzionalità",
        "is_system_role": True,
        "permissions": [p[0] for p in PERMISSIONS if p[0] != "users.invite"] + ["users.invite"],
    },
    {
        "key": "editor",
        "name": "Editor",
        "description": "Può leggere e modificare le entità",
        "is_system_role": True,
        "permissions": [
            "users.read", "users.write",
            "roles.read",
            "jobs.read",
            "audit.read",
            "system.read",
            "attachments.read", "attachments.upload", "attachments.delete",
            "workflows.read", "workflows.write",
        ],
    },
    {
        "key": "viewer",
        "name": "Viewer",
        "description": "Accesso in sola lettura",
        "is_system_role": True,
        "permissions": [
            "users.read",
            "roles.read",
            "jobs.read",
            "audit.read",
            "system.read",
            "attachments.read",
            "workflows.read",
        ],
    },
]


async def seed_permissions(db):
    for key, description in PERMISSIONS:
        existing = (await db.execute(select(Permission).where(Permission.key == key))).scalar_one_or_none()
        if not existing:
            db.add(Permission(key=key, description=description))
    await db.flush()
    print(f"  Permissions: {len(PERMISSIONS)} seeded")


async def seed_roles(db):
    for role_def in ROLES:
        perm_keys = role_def["permissions"]
        role_info = {k: v for k, v in role_def.items() if k != "permissions"}

        role = (await db.execute(select(Role).where(Role.key == role_info["key"]))).scalar_one_or_none()
        if not role:
            role = Role(**role_info)
            db.add(role)
            await db.flush()

        for perm_key in perm_keys:
            perm = (await db.execute(select(Permission).where(Permission.key == perm_key))).scalar_one_or_none()
            if perm:
                await db.execute(
                    pg_insert(role_permissions)
                    .values(role_id=role.id, permission_id=perm.id)
                    .on_conflict_do_nothing()
                )

    print(f"  Roles: {len(ROLES)} seeded")


async def seed_superuser(db):
    if not settings.INITIAL_SUPERUSER_EMAIL:
        print("  Superuser: INITIAL_SUPERUSER_EMAIL non impostato, skip")
        return

    user = (
        await db.execute(select(User).where(User.email == settings.INITIAL_SUPERUSER_EMAIL))
    ).scalar_one_or_none()

    if not user:
        db.add(User(
            email=settings.INITIAL_SUPERUSER_EMAIL,
            full_name=settings.INITIAL_SUPERUSER_NAME,
            is_superuser=True,
            is_active=True,
        ))
        await db.flush()
        print(f"  Superuser creato: {settings.INITIAL_SUPERUSER_EMAIL}")
    else:
        if not user.is_superuser:
            user.is_superuser = True
            await db.flush()
        print(f"  Superuser già esistente: {settings.INITIAL_SUPERUSER_EMAIL}")


async def main():
    print("Running seed...")
    async with SessionLocal() as db:
        await seed_permissions(db)
        await seed_roles(db)
        await seed_superuser(db)
        await db.commit()
    print("Seed completato.")


if __name__ == "__main__":
    asyncio.run(main())
