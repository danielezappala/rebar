from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.models.workflow import (
    WorkflowDefinition, WorkflowTransition,
    WorkflowInstance, WorkflowTransitionHistory,
)
from app.schemas.workflow import (
    WorkflowDefinitionCreate, WorkflowTransitionCreate,
    WorkflowInstanceCreate,
)


def _def_options():
    return selectinload(WorkflowDefinition.transitions)


def _inst_options():
    return [
        selectinload(WorkflowInstance.definition).selectinload(WorkflowDefinition.transitions),
        selectinload(WorkflowInstance.history),
    ]


class WorkflowDefinitionRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, def_id: int) -> WorkflowDefinition | None:
        result = await self.db.execute(
            select(WorkflowDefinition).where(WorkflowDefinition.id == def_id).options(_def_options())
        )
        return result.scalar_one_or_none()

    async def get_by_key(self, key: str) -> WorkflowDefinition | None:
        result = await self.db.execute(
            select(WorkflowDefinition).where(WorkflowDefinition.key == key).options(_def_options())
        )
        return result.scalar_one_or_none()

    async def list_definitions(
        self, skip: int = 0, limit: int = 50, is_active: bool | None = None
    ) -> tuple[list[WorkflowDefinition], int]:
        q = select(WorkflowDefinition)
        if is_active is not None:
            q = q.where(WorkflowDefinition.is_active == is_active)
        total = (await self.db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
        rows = (
            await self.db.execute(
                q.options(_def_options()).order_by(WorkflowDefinition.key).offset(skip).limit(limit)
            )
        ).scalars().all()
        return list(rows), total

    async def create(self, data: WorkflowDefinitionCreate) -> WorkflowDefinition:
        obj = WorkflowDefinition(
            key=data.key,
            name=data.name,
            description=data.description,
            states=[s.model_dump() for s in data.states],
            initial_state=data.initial_state,
        )
        self.db.add(obj)
        await self.db.flush()
        return await self.get_by_id(obj.id)

    async def update(self, obj: WorkflowDefinition, **kwargs) -> WorkflowDefinition:
        for k, v in kwargs.items():
            setattr(obj, k, v)
        await self.db.flush()
        return await self.get_by_id(obj.id)

    async def delete(self, obj: WorkflowDefinition) -> None:
        await self.db.delete(obj)
        await self.db.flush()

    async def get_transition_by_id(self, transition_id: int) -> WorkflowTransition | None:
        return await self.db.get(WorkflowTransition, transition_id)

    async def add_transition(self, def_id: int, data: WorkflowTransitionCreate) -> WorkflowTransition:
        tr = WorkflowTransition(
            workflow_def_id=def_id,
            from_state=data.from_state,
            to_state=data.to_state,
            name=data.name,
            required_permission=data.required_permission,
            side_effects=data.side_effects.model_dump() if data.side_effects else None,
            sort_order=data.sort_order,
        )
        self.db.add(tr)
        await self.db.flush()
        return tr

    async def update_transition(self, tr: WorkflowTransition, **kwargs) -> WorkflowTransition:
        for k, v in kwargs.items():
            setattr(tr, k, v)
        await self.db.flush()
        return tr

    async def delete_transition(self, tr: WorkflowTransition) -> None:
        await self.db.delete(tr)
        await self.db.flush()


class WorkflowInstanceRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, instance_id: int) -> WorkflowInstance | None:
        result = await self.db.execute(
            select(WorkflowInstance)
            .where(WorkflowInstance.id == instance_id)
            .options(*_inst_options())
        )
        return result.scalar_one_or_none()

    async def get_by_entity(self, entity_type: str, entity_id: int) -> WorkflowInstance | None:
        result = await self.db.execute(
            select(WorkflowInstance)
            .where(WorkflowInstance.entity_type == entity_type, WorkflowInstance.entity_id == entity_id)
            .options(*_inst_options())
        )
        return result.scalar_one_or_none()

    async def list_instances(
        self, skip: int = 0, limit: int = 20,
        entity_type: str | None = None,
        workflow_def_id: int | None = None,
        current_state: str | None = None,
    ) -> tuple[list[WorkflowInstance], int]:
        q = select(WorkflowInstance)
        if entity_type:
            q = q.where(WorkflowInstance.entity_type == entity_type)
        if workflow_def_id:
            q = q.where(WorkflowInstance.workflow_def_id == workflow_def_id)
        if current_state:
            q = q.where(WorkflowInstance.current_state == current_state)
        total = (await self.db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
        rows = (
            await self.db.execute(
                q.options(*_inst_options())
                .order_by(WorkflowInstance.created_at.desc())
                .offset(skip).limit(limit)
            )
        ).scalars().all()
        return list(rows), total

    async def create(self, data: WorkflowInstanceCreate, created_by_id: int | None, initial_state: str) -> WorkflowInstance:
        obj = WorkflowInstance(
            workflow_def_id=data.workflow_def_id,
            entity_type=data.entity_type,
            entity_id=data.entity_id,
            current_state=initial_state,
            created_by=created_by_id,
        )
        self.db.add(obj)
        await self.db.flush()
        return await self.get_by_id(obj.id)

    async def update_state(
        self, instance: WorkflowInstance, new_state: str, completed_at=None
    ) -> WorkflowInstance:
        instance.current_state = new_state
        if completed_at is not None:
            instance.completed_at = completed_at
        await self.db.flush()
        return await self.get_by_id(instance.id)

    async def add_history(
        self, instance_id: int, from_state: str, to_state: str, actor, comment: str | None
    ) -> WorkflowTransitionHistory:
        entry = WorkflowTransitionHistory(
            instance_id=instance_id,
            from_state=from_state,
            to_state=to_state,
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else "system",
            comment=comment,
        )
        self.db.add(entry)
        await self.db.flush()
        return entry

    async def get_history(self, instance_id: int) -> list[WorkflowTransitionHistory]:
        result = await self.db.execute(
            select(WorkflowTransitionHistory)
            .where(WorkflowTransitionHistory.instance_id == instance_id)
            .order_by(WorkflowTransitionHistory.triggered_at)
        )
        return list(result.scalars().all())
