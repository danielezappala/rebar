import { useAuth } from '../features/auth/AuthContext';

export function usePermission(key: string): boolean {
  const { user } = useAuth();
  if (!user) return false;
  if (user.is_superuser) return true;
  return user.permissions.includes(key);
}
