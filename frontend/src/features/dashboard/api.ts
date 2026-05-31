import axios from 'axios';

export interface JobStats {
  pending: number;
  running: number;
  success: number;
  failed: number;
  total_24h: number;
}

export interface RecentAudit {
  id: number;
  actor_email: string;
  action: string;
  entity_type: string | null;
  entity_label: string | null;
  created_at: string;
}

export interface DashboardData {
  users_total: number;
  users_active: number;
  roles_total: number;
  jobs: JobStats;
  audit_events_24h: number;
  recent_audit: RecentAudit[];
}

export const getDashboard = async (): Promise<DashboardData> => {
  const { data } = await axios.get('/api/v1/dashboard/');
  return data;
};
