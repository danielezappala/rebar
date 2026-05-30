export type JobStatus = 'pending' | 'running' | 'success' | 'failed' | 'cancelled';

export interface Job {
  id: number;
  task_name: string;
  status: JobStatus;
  celery_task_id: string | null;
  created_by: number | null;
  creator_email: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  result: unknown | null;
  error: string | null;
}

export interface JobListResponse {
  items: Job[];
  total: number;
  skip: number;
  limit: number;
}

export interface TriggerJobResponse {
  job_id: number;
  message: string;
}
