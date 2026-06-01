from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.workflow import WorkflowDefinitionRepository, WorkflowInstanceRepository
from app.models.workflow import WorkflowDefinition, WorkflowInstance, WorkflowTransitionHistory
from app.schemas.workflow import (
    WorkflowDefinitionCreate, WorkflowDefinitionUpdate,
    WorkflowTransitionCreate, WorkflowTransitionUpdate,
    WorkflowInstanceCreate, TransitionRequest,
)


class WorkflowService:
    def __init__(self, db: AsyncSession):
        self.def_repo  = WorkflowDefinitionRepository(db)
        self.inst_repo = WorkflowInstanceRepository(db)

    # ── Definitions ───────────────────────────────────────────────────────────

    async def get_definition(self, def_id: int) -> WorkflowDefinition:
        obj = await self.def_repo.get_by_id(def_id)
        if not obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Definizione workflow non trovata")
        return obj

    async def list_definitions(self, skip: int = 0, limit: int = 50, is_active: bool | None = None):
        return await self.def_repo.list_definitions(skip, limit, is_active)

    async def create_definition(self, data: WorkflowDefinitionCreate) -> WorkflowDefinition:
        existing = await self.def_repo.get_by_key(data.key)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Definizione con key '{data.key}' già esistente")
        state_names = {s.name for s in data.states}
        if data.initial_state not in state_names:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"initial_state '{data.initial_state}' non è tra gli stati definiti")
        return await self.def_repo.create(data)

    async def update_definition(self, def_id: int, data: WorkflowDefinitionUpdate) -> WorkflowDefinition:
        obj = await self.get_definition(def_id)
        update_data = data.model_dump(exclude_unset=True)
        if "states" in update_data:
            update_data["states"] = [s.model_dump() for s in data.states]
        if "initial_state" in update_data:
            state_names = {s["name"] for s in (update_data.get("states") or obj.states)}
            if update_data["initial_state"] not in state_names:
                raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"initial_state '{update_data['initial_state']}' non è tra gli stati definiti")
        return await self.def_repo.update(obj, **update_data)

    async def delete_definition(self, def_id: int) -> None:
        obj = await self.get_definition(def_id)
        await self.def_repo.delete(obj)

    # ── Transitions ───────────────────────────────────────────────────────────

    async def add_transition(self, def_id: int, data: WorkflowTransitionCreate):
        definition = await self.get_definition(def_id)
        state_names = {s["name"] for s in definition.states}
        for state in (data.from_state, data.to_state):
            if state not in state_names:
                raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"Stato '{state}' non è definito nel workflow")
        return await self.def_repo.add_transition(def_id, data)

    async def update_transition(self, transition_id: int, data: WorkflowTransitionUpdate):
        tr = await self.def_repo.get_transition_by_id(transition_id)
        if not tr:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transizione non trovata")
        update_data = data.model_dump(exclude_unset=True)
        if "side_effects" in update_data and data.side_effects:
            update_data["side_effects"] = data.side_effects.model_dump()
        return await self.def_repo.update_transition(tr, **update_data)

    async def delete_transition(self, transition_id: int) -> None:
        tr = await self.def_repo.get_transition_by_id(transition_id)
        if not tr:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transizione non trovata")
        await self.def_repo.delete_transition(tr)

    # ── Instances ─────────────────────────────────────────────────────────────

    async def get_instance(self, instance_id: int) -> WorkflowInstance:
        obj = await self.inst_repo.get_by_id(instance_id)
        if not obj:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Istanza workflow non trovata")
        return obj

    async def get_instance_for_entity(self, entity_type: str, entity_id: int) -> WorkflowInstance | None:
        return await self.inst_repo.get_by_entity(entity_type, entity_id)

    async def list_instances(self, skip: int = 0, limit: int = 20, **filters):
        return await self.inst_repo.list_instances(skip, limit, **filters)

    async def create_instance(self, data: WorkflowInstanceCreate, actor) -> WorkflowInstance:
        definition = await self.def_repo.get_by_id(data.workflow_def_id)
        if not definition:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Definizione workflow non trovata")
        existing = await self.inst_repo.get_by_entity(data.entity_type, data.entity_id)
        if existing:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"Entità {data.entity_type}:{data.entity_id} ha già un workflow attivo")
        return await self.inst_repo.create(data, actor.id if actor else None, definition.initial_state)

    async def transition(self, instance_id: int, request: TransitionRequest, actor) -> WorkflowInstance:
        instance = await self.get_instance(instance_id)

        # Find the requested transition
        tr = next(
            (t for t in instance.definition.transitions
             if t.id == request.transition_id and t.from_state == instance.current_state),
            None,
        )
        if not tr:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Transizione non consentita dallo stato '{instance.current_state}'",
            )

        # Check per-transition permission
        if tr.required_permission:
            user_perms = {p.key for role in (actor.roles or []) for p in role.permissions}
            if not actor.is_superuser and tr.required_permission not in user_perms:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Permesso '{tr.required_permission}' richiesto per questa transizione",
                )

        # Guard hook — condizione applicativa sulla transizione
        if tr.guard_hook:
            from app.core.workflow_guards import run_guard
            try:
                allowed, reason = await run_guard(tr.guard_hook, instance, self.def_repo.db)
            except KeyError as exc:
                raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(exc))
            if not allowed:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=reason or f"Condizione non soddisfatta per la transizione '{tr.name}'",
                )

        from_state = instance.current_state
        to_state = tr.to_state

        # Check if target state is terminal
        target_state_config = next(
            (s for s in instance.definition.states if s["name"] == to_state), {}
        )
        completed_at = datetime.now(timezone.utc) if target_state_config.get("is_terminal") else None

        # Record history
        await self.inst_repo.add_history(instance.id, from_state, to_state, actor, request.comment)

        # Update state
        updated = await self.inst_repo.update_state(instance, to_state, completed_at)

        # Dispatch side effects (fire-and-forget)
        if tr.side_effects:
            self._dispatch_side_effects(tr.side_effects, actor, "on_enter")

        return updated

    def _dispatch_side_effects(self, side_effects: dict, actor, trigger: str) -> None:
        config = side_effects.get(trigger)
        if not config:
            return
        from app.core.celery import celery
        params = {
            k: (actor.email if v == "__actor_email__" else v)
            for k, v in config.get("params", {}).items()
        }
        celery.send_task(config["task"], kwargs=params, queue=config.get("queue", "default"))

    async def get_history(self, instance_id: int) -> list[WorkflowTransitionHistory]:
        await self.get_instance(instance_id)  # 404 if not found
        return await self.inst_repo.get_history(instance_id)
