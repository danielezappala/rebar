from __future__ import annotations
from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator


# ─── State descriptor ─────────────────────────────────────────────────────────

class WorkflowStateSchema(BaseModel):
    name: str
    label: str
    is_terminal: bool = False
    color: str = "gray"   # gray | blue | green | red | yellow | orange


# ─── Side effects ─────────────────────────────────────────────────────────────

class SideEffectConfig(BaseModel):
    task: str
    queue: str = "default"
    params: dict = {}

class TransitionSideEffects(BaseModel):
    on_enter: SideEffectConfig | None = None
    on_exit: SideEffectConfig | None = None


# ─── WorkflowDefinition ───────────────────────────────────────────────────────

class WorkflowDefinitionCreate(BaseModel):
    key: str
    name: str
    description: str | None = None
    states: list[WorkflowStateSchema]
    initial_state: str

    @field_validator("key")
    @classmethod
    def key_slug(cls, v: str) -> str:
        return v.strip().lower().replace(" ", "_")


class WorkflowDefinitionUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    states: list[WorkflowStateSchema] | None = None
    initial_state: str | None = None
    is_active: bool | None = None


class WorkflowTransitionCreate(BaseModel):
    from_state: str
    to_state: str
    name: str
    required_permission: str | None = None
    side_effects: TransitionSideEffects | None = None
    guard_hook: str | None = None
    sort_order: int = 0


class WorkflowTransitionUpdate(BaseModel):
    name: str | None = None
    required_permission: str | None = None
    side_effects: TransitionSideEffects | None = None
    guard_hook: str | None = None
    sort_order: int | None = None


class WorkflowTransitionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    workflow_def_id: int
    from_state: str
    to_state: str
    name: str
    required_permission: str | None
    side_effects: TransitionSideEffects | None
    guard_hook: str | None
    sort_order: int


class WorkflowDefinitionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    key: str
    name: str
    description: str | None
    states: list[WorkflowStateSchema]
    initial_state: str
    is_active: bool
    created_at: datetime
    updated_at: datetime | None
    transitions: list[WorkflowTransitionResponse] = []


class WorkflowDefinitionListResponse(BaseModel):
    items: list[WorkflowDefinitionResponse]
    total: int


# ─── WorkflowInstance ─────────────────────────────────────────────────────────

class WorkflowInstanceCreate(BaseModel):
    workflow_def_id: int
    entity_type: str
    entity_id: int


class WorkflowInstanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    workflow_def_id: int
    entity_type: str
    entity_id: int
    current_state: str
    created_by: int | None
    created_at: datetime
    completed_at: datetime | None
    definition: WorkflowDefinitionResponse


class WorkflowInstanceListResponse(BaseModel):
    items: list[WorkflowInstanceResponse]
    total: int
    skip: int
    limit: int


# ─── Transition request ───────────────────────────────────────────────────────

class TransitionRequest(BaseModel):
    transition_id: int
    comment: str | None = None


# ─── History ──────────────────────────────────────────────────────────────────

class WorkflowHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    instance_id: int
    from_state: str
    to_state: str
    actor_id: int | None
    actor_email: str
    comment: str | None
    triggered_at: datetime
