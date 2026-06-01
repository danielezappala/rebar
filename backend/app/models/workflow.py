from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Boolean, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.base import Base


class WorkflowDefinition(Base):
    __tablename__ = "workflow_definitions"

    id            = Column(Integer, primary_key=True, index=True)
    key           = Column(String, nullable=False, unique=True, index=True)
    name          = Column(String, nullable=False)
    description   = Column(String, nullable=True)
    states        = Column(JSONB, nullable=False)   # list of {name, label, is_terminal, color}
    initial_state = Column(String, nullable=False)
    is_active     = Column(Boolean, nullable=False, default=True, index=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), onupdate=func.now())

    transitions = relationship(
        "WorkflowTransition",
        back_populates="definition",
        cascade="all, delete-orphan",
        order_by="WorkflowTransition.sort_order",
        lazy="noload",
    )
    instances = relationship("WorkflowInstance", back_populates="definition", lazy="noload")


class WorkflowTransition(Base):
    __tablename__ = "workflow_transitions"

    id                  = Column(Integer, primary_key=True, index=True)
    workflow_def_id     = Column(Integer, ForeignKey("workflow_definitions.id", ondelete="CASCADE"), nullable=False, index=True)
    from_state          = Column(String, nullable=False)
    to_state            = Column(String, nullable=False)
    name                = Column(String, nullable=False)
    required_permission = Column(String, nullable=True)
    side_effects        = Column(JSONB, nullable=True)   # {on_enter: {task, queue, params}}
    guard_hook          = Column(String, nullable=True)  # nome hook registrato via @workflow_guard
    sort_order          = Column(Integer, nullable=False, default=0)

    definition = relationship("WorkflowDefinition", back_populates="transitions", lazy="noload")

    __table_args__ = (
        UniqueConstraint("workflow_def_id", "from_state", "to_state", name="uq_wf_transition"),
        Index("ix_wf_transitions_from_state", "workflow_def_id", "from_state"),
    )


class WorkflowInstance(Base):
    __tablename__ = "workflow_instances"

    id              = Column(Integer, primary_key=True, index=True)
    workflow_def_id = Column(Integer, ForeignKey("workflow_definitions.id"), nullable=False, index=True)
    entity_type     = Column(String, nullable=False)
    entity_id       = Column(Integer, nullable=False)
    current_state   = Column(String, nullable=False, index=True)
    created_by      = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at      = Column(DateTime(timezone=True), server_default=func.now())
    completed_at    = Column(DateTime(timezone=True), nullable=True)

    definition = relationship("WorkflowDefinition", back_populates="instances", lazy="noload")
    history    = relationship(
        "WorkflowTransitionHistory",
        back_populates="instance",
        cascade="all, delete-orphan",
        order_by="WorkflowTransitionHistory.triggered_at",
        lazy="noload",
    )
    creator = relationship("User", foreign_keys=[created_by], lazy="noload")

    __table_args__ = (
        UniqueConstraint("entity_type", "entity_id", name="uq_wf_instance_entity"),
        Index("ix_wf_instances_entity", "entity_type", "entity_id"),
    )


class WorkflowTransitionHistory(Base):
    __tablename__ = "workflow_transition_history"

    id           = Column(Integer, primary_key=True, index=True)
    instance_id  = Column(Integer, ForeignKey("workflow_instances.id", ondelete="CASCADE"), nullable=False, index=True)
    from_state   = Column(String, nullable=False)
    to_state     = Column(String, nullable=False)
    actor_id     = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_email  = Column(String, nullable=False)
    comment      = Column(Text, nullable=True)
    triggered_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)

    instance = relationship("WorkflowInstance", back_populates="history", lazy="noload")
