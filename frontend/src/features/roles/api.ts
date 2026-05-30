import api from '../../lib/api';
import type { Role, RoleListResponse, RoleCreate, RoleUpdate, Permission } from './types';

export const getRoles = async (): Promise<RoleListResponse> => {
  const { data } = await api.get<RoleListResponse>('/roles');
  return data;
};

export const getRole = async (id: number): Promise<Role> => {
  const { data } = await api.get<Role>(`/roles/${id}`);
  return data;
};

export const createRole = async (body: RoleCreate): Promise<Role> => {
  const { data } = await api.post<Role>('/roles', body);
  return data;
};

export const updateRole = async (id: number, body: RoleUpdate): Promise<Role> => {
  const { data } = await api.put<Role>(`/roles/${id}`, body);
  return data;
};

export const deleteRole = async (id: number): Promise<void> => {
  await api.delete(`/roles/${id}`);
};

export const assignPermission = async (roleId: number, permissionKey: string): Promise<Role> => {
  const { data } = await api.post<Role>(`/roles/${roleId}/permissions`, { permission_key: permissionKey });
  return data;
};

export const revokePermission = async (roleId: number, permissionKey: string): Promise<Role> => {
  const { data } = await api.delete<Role>(`/roles/${roleId}/permissions/${permissionKey}`);
  return data;
};

export const getPermissions = async (): Promise<Permission[]> => {
  const { data } = await api.get<Permission[]>('/permissions');
  return data;
};
