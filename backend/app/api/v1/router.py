from fastapi import APIRouter

from app.api.v1 import auth
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.invites import router as invites_router
from app.api.v1.attachments import router as attachments_router
from app.api.v1.users import router as users_router
from app.api.v1.roles import router as roles_router, permissions_router
from app.api.v1.jobs import router as jobs_router
from app.api.v1.audit import router as audit_router
from app.api.v1.notifications import router as notifications_router
from app.api.v1.system import router as system_router
from app.api.v1.workflows import router as workflows_router

router = APIRouter()

router.include_router(auth.router, tags=["auth"])
router.include_router(dashboard_router, prefix="/dashboard", tags=["dashboard"])
router.include_router(invites_router, tags=["invites"])
router.include_router(attachments_router, tags=["attachments"])
router.include_router(users_router, prefix="/users", tags=["users"])
router.include_router(roles_router, prefix="/roles", tags=["roles"])
router.include_router(permissions_router, prefix="/permissions", tags=["permissions"])
router.include_router(jobs_router, prefix="/jobs", tags=["jobs"])
router.include_router(audit_router, prefix="/audit", tags=["audit"])
router.include_router(notifications_router, prefix="/notifications", tags=["notifications"])
router.include_router(system_router, prefix="/system", tags=["system"])
router.include_router(workflows_router, prefix="/workflows", tags=["workflows"])
