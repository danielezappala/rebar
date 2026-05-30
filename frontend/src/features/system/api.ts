import api from '../../lib/api';
import type { SystemInfo } from './types';

export const getSystemInfo = async (): Promise<SystemInfo> => {
  const { data } = await api.get<SystemInfo>('/system/info');
  return data;
};
