export interface CeleryWorkerInfo {
  worker_name: string;
  queues: string[];
}

export interface SystemInfo {
  app_name: string;
  app_version: string;
  python_version: string;
  environment: string;
  db_status: 'ok' | 'error';
  db_version: string;
  db_name: string;
  redis_status: 'ok' | 'error';
  redis_version: string;
  workers: CeleryWorkerInfo[];
  workers_count: number;
  uptime_seconds: number;
  uptime_human: string;
}
