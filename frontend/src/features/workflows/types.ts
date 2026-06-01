export interface WorkflowStateConfig {
  name: string;
  label: string;
  is_terminal: boolean;
  color: 'gray' | 'blue' | 'green' | 'red' | 'yellow' | 'orange';
}

export interface SideEffectConfig {
  task: string;
  queue: string;
  params: Record<string, unknown>;
}

export interface TransitionSideEffects {
  on_enter?: SideEffectConfig | null;
  on_exit?: SideEffectConfig | null;
}

export interface WorkflowTransition {
  id: number;
  workflow_def_id: number;
  from_state: string;
  to_state: string;
  name: string;
  required_permission: string | null;
  side_effects: TransitionSideEffects | null;
  guard_hook: string | null;
  sort_order: number;
}

export interface WorkflowDefinition {
  id: number;
  key: string;
  name: string;
  description: string | null;
  states: WorkflowStateConfig[];
  initial_state: string;
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
  transitions: WorkflowTransition[];
}

export interface WorkflowDefinitionListResponse {
  items: WorkflowDefinition[];
  total: number;
}

export interface WorkflowInstance {
  id: number;
  workflow_def_id: number;
  entity_type: string;
  entity_id: number;
  current_state: string;
  created_by: number | null;
  created_at: string;
  completed_at: string | null;
  definition: WorkflowDefinition;
}

export interface WorkflowInstanceListResponse {
  items: WorkflowInstance[];
  total: number;
  skip: number;
  limit: number;
}

export interface WorkflowHistoryEntry {
  id: number;
  instance_id: number;
  from_state: string;
  to_state: string;
  actor_id: number | null;
  actor_email: string;
  comment: string | null;
  triggered_at: string;
}

export interface WorkflowDefinitionCreate {
  key: string;
  name: string;
  description?: string;
  states: WorkflowStateConfig[];
  initial_state: string;
}

export interface WorkflowTransitionCreate {
  from_state: string;
  to_state: string;
  name: string;
  required_permission?: string;
  side_effects?: TransitionSideEffects;
  guard_hook?: string | null;
  sort_order?: number;
}
