from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.base import get_db
from app.auth.dependencies import require_permission
from app.models.user import User
from app.services.workflow import WorkflowService
from app.schemas.workflow import (
    WorkflowDefinitionCreate, WorkflowDefinitionUpdate, WorkflowDefinitionResponse, WorkflowDefinitionListResponse,
    WorkflowTransitionCreate, WorkflowTransitionUpdate, WorkflowTransitionResponse,
    WorkflowInstanceCreate, WorkflowInstanceResponse, WorkflowInstanceListResponse,
    TransitionRequest, WorkflowHistoryResponse,
)
from app.audit import audit_log

router = APIRouter()


# ─── Guard hooks ──────────────────────────────────────────────────────────────

@router.get("/guards", response_model=list[str])
async def list_guards(
    _: User = Depends(require_permission("workflows.admin")),
):
    """Restituisce i nomi dei guard hook registrati nell'applicazione."""
    from app.core.workflow_guards import registered_guards
    return registered_guards()


# ─── Definitions ──────────────────────────────────────────────────────────────

@router.get("/definitions", response_model=WorkflowDefinitionListResponse)
async def list_definitions(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=200),
    is_active: Optional[bool] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    items, total = await service.list_definitions(skip, limit, is_active)
    return WorkflowDefinitionListResponse(
        items=[WorkflowDefinitionResponse.model_validate(d) for d in items], total=total
    )


@router.post("/definitions", response_model=WorkflowDefinitionResponse, status_code=201)
async def create_definition(
    data: WorkflowDefinitionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    obj = await service.create_definition(data)
    await audit_log(db, current_user, "workflows.definition.create", "workflow_definition", entity_id=obj.id, entity_label=obj.name)
    await db.commit()
    return WorkflowDefinitionResponse.model_validate(obj)


@router.get("/definitions/{def_id}", response_model=WorkflowDefinitionResponse)
async def get_definition(
    def_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    return WorkflowDefinitionResponse.model_validate(await service.get_definition(def_id))


@router.put("/definitions/{def_id}", response_model=WorkflowDefinitionResponse)
async def update_definition(
    def_id: int,
    data: WorkflowDefinitionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    obj = await service.update_definition(def_id, data)
    await audit_log(db, current_user, "workflows.definition.update", "workflow_definition", entity_id=obj.id, entity_label=obj.name)
    await db.commit()
    return WorkflowDefinitionResponse.model_validate(obj)


@router.delete("/definitions/{def_id}", status_code=204)
async def delete_definition(
    def_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    obj = await service.get_definition(def_id)
    await audit_log(db, current_user, "workflows.definition.delete", "workflow_definition", entity_id=obj.id, entity_label=obj.name)
    await service.delete_definition(def_id)
    await db.commit()


# ─── Transitions (sub-resource) ───────────────────────────────────────────────

@router.post("/definitions/{def_id}/transitions", response_model=WorkflowTransitionResponse, status_code=201)
async def add_transition(
    def_id: int,
    data: WorkflowTransitionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    tr = await service.add_transition(def_id, data)
    await audit_log(db, current_user, "workflows.transition.create", "workflow_transition", entity_id=tr.id, entity_label=f"{tr.from_state}→{tr.to_state}")
    await db.commit()
    return WorkflowTransitionResponse.model_validate(tr)


@router.put("/definitions/{def_id}/transitions/{transition_id}", response_model=WorkflowTransitionResponse)
async def update_transition(
    def_id: int,
    transition_id: int,
    data: WorkflowTransitionUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    tr = await service.update_transition(transition_id, data)
    await audit_log(db, current_user, "workflows.transition.update", "workflow_transition", entity_id=tr.id)
    await db.commit()
    return WorkflowTransitionResponse.model_validate(tr)


@router.delete("/definitions/{def_id}/transitions/{transition_id}", status_code=204)
async def delete_transition(
    def_id: int,
    transition_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.admin")),
):
    service = WorkflowService(db)
    await audit_log(db, current_user, "workflows.transition.delete", "workflow_transition", entity_id=transition_id)
    await service.delete_transition(transition_id)
    await db.commit()


# ─── Instances ────────────────────────────────────────────────────────────────

@router.get("/instances", response_model=WorkflowInstanceListResponse)
async def list_instances(
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    entity_type: Optional[str] = Query(None),
    workflow_def_id: Optional[int] = Query(None),
    current_state: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    items, total = await service.list_instances(
        skip, limit,
        entity_type=entity_type,
        workflow_def_id=workflow_def_id,
        current_state=current_state,
    )
    return WorkflowInstanceListResponse(
        items=[WorkflowInstanceResponse.model_validate(i) for i in items],
        total=total, skip=skip, limit=limit,
    )


@router.post("/instances", response_model=WorkflowInstanceResponse, status_code=201)
async def create_instance(
    data: WorkflowInstanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.write")),
):
    service = WorkflowService(db)
    obj = await service.create_instance(data, current_user)
    await audit_log(db, current_user, "workflows.instance.create", data.entity_type, entity_id=data.entity_id)
    await db.commit()
    return WorkflowInstanceResponse.model_validate(obj)


@router.get("/instances/entity", response_model=WorkflowInstanceResponse)
async def get_instance_for_entity(
    entity_type: str = Query(...),
    entity_id: int = Query(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    obj = await service.get_instance_for_entity(entity_type, entity_id)
    if not obj:
        from fastapi import HTTPException, status as http_status
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Nessun workflow per questa entità")
    return WorkflowInstanceResponse.model_validate(obj)


@router.get("/instances/{instance_id}", response_model=WorkflowInstanceResponse)
async def get_instance(
    instance_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    return WorkflowInstanceResponse.model_validate(await service.get_instance(instance_id))


@router.post("/instances/{instance_id}/transition", response_model=WorkflowInstanceResponse)
async def do_transition(
    instance_id: int,
    request: TransitionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("workflows.write")),
):
    service = WorkflowService(db)
    obj = await service.transition(instance_id, request, current_user)
    await audit_log(
        db, current_user, "workflows.instance.transition", "workflow_instance",
        entity_id=instance_id,
        changes={"to_state": obj.current_state, "comment": request.comment},
    )
    await db.commit()
    return WorkflowInstanceResponse.model_validate(obj)


@router.get("/instances/{instance_id}/history", response_model=list[WorkflowHistoryResponse])
async def get_history(
    instance_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_permission("workflows.read")),
):
    service = WorkflowService(db)
    history = await service.get_history(instance_id)
    return [WorkflowHistoryResponse.model_validate(h) for h in history]
