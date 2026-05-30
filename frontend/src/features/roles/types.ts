export interface Permission {
  id: number;
  key: string;
  description: string | null;
}

export interface Role {
  id: number;
  key: string;
  name: string;
  description: string | null;
  is_system_role: boolean;
  permissions: Permission[];
}

export interface RoleListResponse {
  items: Role[];
  total: number;
}

export interface RoleCreate {
  key: string;
  name: string;
  description?: string;
  is_system_role?: boolean;
}

export interface RoleUpdate {
  name?: string;
  description?: string;
}
