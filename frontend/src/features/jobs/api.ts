import api from '../../lib/api';
import type { Job, JobListResponse, TriggerJobResponse } from './types';

export const getJobs = async (
  skip = 0,
  limit = 20,
  status?: string,
  task_name?: string,
): Promise<JobListResponse> => {
  const params: Record<string, string | number> = { skip, limit };
  if (status) params.status = status;
  if (task_name) params.task_name = task_name;
  const { data } = await api.get<JobListResponse>('/jobs', { params });
  return data;
};

export const getJob = async (id: number): Promise<Job> => {
  const { data } = await api.get<Job>(`/jobs/${id}`);
  return data;
};

export const triggerExportUsers = async (): Promise<TriggerJobResponse> => {
  const { data } = await api.post<TriggerJobResponse>('/jobs/export-users');
  return data;
};

export const cancelJob = async (id: number): Promise<Job> => {
  const { data } = await api.delete<Job>(`/jobs/${id}/cancel`);
  return data;
};
