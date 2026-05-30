import api from '../../lib/api';
import type { NotificationsStatus, SendTestEmailResponse } from './types';

export const getNotificationsStatus = async (): Promise<NotificationsStatus> => {
  const { data } = await api.get<NotificationsStatus>('/notifications/status');
  return data;
};

export const sendTestEmail = async (to: string): Promise<SendTestEmailResponse> => {
  const { data } = await api.post<SendTestEmailResponse>('/notifications/test-email', { to });
  return data;
};
