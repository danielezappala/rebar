export interface RoleSlim {
  id: number;
  key: string;
  name: string;
}

export interface User {
  id: number;
  email: string;
  full_name: string | null;
  avatar_url?: string;
  is_active: boolean;
  is_superuser: boolean;
  created_at: string | null;
  roles: RoleSlim[];
}

export interface UserListResponse {
  items: User[];
  total: number;
  skip: number;
  limit: number;
}

export interface UserUpdate {
  full_name?: string;
  is_active?: boolean;
}
