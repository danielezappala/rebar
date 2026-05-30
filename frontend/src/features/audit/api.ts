import api from '../../lib/api';
import type { AuditEventListResponse } from './types';

export interface AuditFilters {
  action?: string;
  entity_type?: string;
  date_from?: string;
  date_to?: string;
}

export const getAuditEvents = async (
  skip = 0,
  limit = 20,
  filters: AuditFilters = {},
): Promise<AuditEventListResponse> => {
  const params: Record<string, string | number> = { skip, limit };
  if (filters.action) params.action = filters.action;
  if (filters.entity_type) params.entity_type = filters.entity_type;
  if (filters.date_from) params.date_from = filters.date_from;
  if (filters.date_to) params.date_to = filters.date_to;
  const { data } = await api.get<AuditEventListResponse>('/audit', { params });
  return data;
};
