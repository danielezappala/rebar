import api from '../../lib/api';
import type { User, UserListResponse, UserUpdate } from './types';

export const getUsers = async (skip = 0, limit = 20, search?: string): Promise<UserListResponse> => {
  const params: Record<string, string | number> = { skip, limit };
  if (search) params.search = search;
  const { data } = await api.get<UserListResponse>('/users', { params });
  return data;
};

export const getUser = async (id: number): Promise<User> => {
  const { data } = await api.get<User>(`/users/${id}`);
  return data;
};

export const updateUser = async (id: number, body: UserUpdate): Promise<User> => {
  const { data } = await api.put<User>(`/users/${id}`, body);
  return data;
};

export const deactivateUser = async (id: number): Promise<User> => {
  const { data } = await api.delete<User>(`/users/${id}`);
  return data;
};

export const assignRole = async (userId: number, roleKey: string): Promise<User> => {
  const { data } = await api.post<User>(`/users/${userId}/roles`, { role_key: roleKey });
  return data;
};

export const revokeRole = async (userId: number, roleKey: string): Promise<User> => {
  const { data } = await api.delete<User>(`/users/${userId}/roles/${roleKey}`);
  return data;
};
