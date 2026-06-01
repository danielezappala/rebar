import api from '../../lib/api';
import type {
  WorkflowDefinition, WorkflowDefinitionListResponse,
  WorkflowDefinitionCreate, WorkflowTransitionCreate,
  WorkflowInstance, WorkflowInstanceListResponse,
  WorkflowHistoryEntry,
} from './types';

// ── Definitions ───────────────────────────────────────────────────────────────

export const getDefinitions = async (params?: { skip?: number; limit?: number; is_active?: boolean }): Promise<WorkflowDefinitionListResponse> => {
  const { data } = await api.get('/workflows/definitions', { params });
  return data;
};

export const getDefinition = async (id: number): Promise<WorkflowDefinition> => {
  const { data } = await api.get(`/workflows/definitions/${id}`);
  return data;
};

export const createDefinition = async (payload: WorkflowDefinitionCreate): Promise<WorkflowDefinition> => {
  const { data } = await api.post('/workflows/definitions', payload);
  return data;
};

export const updateDefinition = async (id: number, payload: Partial<WorkflowDefinitionCreate> & { is_active?: boolean }): Promise<WorkflowDefinition> => {
  const { data } = await api.put(`/workflows/definitions/${id}`, payload);
  return data;
};

export const deleteDefinition = async (id: number): Promise<void> => {
  await api.delete(`/workflows/definitions/${id}`);
};

export const addTransition = async (defId: number, payload: WorkflowTransitionCreate) => {
  const { data } = await api.post(`/workflows/definitions/${defId}/transitions`, payload);
  return data;
};

export const deleteTransition = async (defId: number, transitionId: number): Promise<void> => {
  await api.delete(`/workflows/definitions/${defId}/transitions/${transitionId}`);
};

export const getRegisteredGuards = async (): Promise<string[]> => {
  const { data } = await api.get('/workflows/guards');
  return data;
};

// ── Instances ─────────────────────────────────────────────────────────────────

export const getInstances = async (params?: {
  skip?: number; limit?: number;
  entity_type?: string; workflow_def_id?: number; current_state?: string;
}): Promise<WorkflowInstanceListResponse> => {
  const { data } = await api.get('/workflows/instances', { params });
  return data;
};

export const getInstance = async (id: number): Promise<WorkflowInstance> => {
  const { data } = await api.get(`/workflows/instances/${id}`);
  return data;
};

export const getInstanceForEntity = async (entityType: string, entityId: number): Promise<WorkflowInstance | null> => {
  try {
    const { data } = await api.get('/workflows/instances/entity', { params: { entity_type: entityType, entity_id: entityId } });
    return data;
  } catch {
    return null;
  }
};

export const createInstance = async (payload: { workflow_def_id: number; entity_type: string; entity_id: number }): Promise<WorkflowInstance> => {
  const { data } = await api.post('/workflows/instances', payload);
  return data;
};

export const doTransition = async (instanceId: number, transitionId: number, comment?: string): Promise<WorkflowInstance> => {
  const { data } = await api.post(`/workflows/instances/${instanceId}/transition`, { transition_id: transitionId, comment });
  return data;
};

export const getHistory = async (instanceId: number): Promise<WorkflowHistoryEntry[]> => {
  const { data } = await api.get(`/workflows/instances/${instanceId}/history`);
  return data;
};
