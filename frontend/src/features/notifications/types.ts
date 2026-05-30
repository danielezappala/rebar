export interface NotificationsStatus {
  emails_enabled: boolean;
  smtp_host: string;
  smtp_port: number;
  smtp_from: string;
  smtp_tls: boolean;
  smtp_auth: boolean;
}

export interface SendTestEmailResponse {
  queued: boolean;
  to: string;
  task_id: string;
}
