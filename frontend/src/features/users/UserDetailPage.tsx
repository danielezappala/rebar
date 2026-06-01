import React, { useState } from 'react';
import { CardListSkeleton } from '@/components/ui/TableSkeleton';
import { toast } from 'sonner';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getUser, assignRole, revokeRole } from './api';
import { getRoles } from '../roles/api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';

const UserDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const userId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canWrite = usePermission('users.write');
  const [selectedRole, setSelectedRole] = useState('');
  const { t } = useTranslation();

  const { data: user, isLoading } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => getUser(userId),
    enabled: !!userId,
  });

  const { data: rolesData } = useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
    enabled: canWrite,
  });

  const assignMutation = useMutation({
    mutationFn: (roleKey: string) => assignRole(userId, roleKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user', userId] });
      setSelectedRole('');
      toast.success(t('common.toast.assigned'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const revokeMutation = useMutation({
    mutationFn: (roleKey: string) => revokeRole(userId, roleKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user', userId] });
      toast.success(t('common.toast.removed'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  if (isLoading) return <CardListSkeleton />;
  if (!user) return <div className="text-red-500">{t('users.not_found')}</div>;

  const assignedKeys = new Set(user.roles.map((r) => r.key));
  const availableRoles = rolesData?.items.filter((r) => !assignedKeys.has(r.key)) ?? [];

  return (
    <div className="max-w-2xl">
      <Button variant="ghost" size="sm" onClick={() => navigate('/users')} className="mb-4">
        {t('users.back')}
      </Button>

      <h1 className="text-2xl font-bold text-gray-900 mb-6">
        {user.full_name || user.email}
      </h1>

      <Card className="mb-6">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="" className="w-14 h-14 rounded-full" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-gray-200 flex items-center justify-center text-xl font-medium text-gray-600">
                {user.email[0].toUpperCase()}
              </div>
            )}
            <div>
              <p className="font-medium text-gray-900">{user.full_name || '—'}</p>
              <p className="text-sm text-gray-500">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2 border-t border-gray-100">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">{t('users.field.status')}</p>
              <Badge variant={user.is_active ? 'success' : 'destructive'}>
                {user.is_active ? t('common.status.active') : t('common.status.deactivated')}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">{t('users.field.type')}</p>
              <Badge variant={user.is_superuser ? 'warning' : 'default'}>
                {user.is_superuser ? t('users.type.superuser') : t('users.type.standard')}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('users.roles_section')}</CardTitle>
        </CardHeader>
        <CardContent>
          {user.roles.length === 0 ? (
            <p className="text-sm text-gray-400">{t('users.no_roles')}</p>
          ) : (
            <div className="space-y-2 mb-4">
              {user.roles.map((role) => (
                <div key={role.key} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-md">
                  <div>
                    <span className="text-sm font-medium text-gray-900">{role.name}</span>
                    <span className="text-xs text-gray-400 ml-2 font-mono">{role.key}</span>
                  </div>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700"
                      onClick={() => revokeMutation.mutate(role.key)}
                    >
                      {t('common.remove')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {canWrite && availableRoles.length > 0 && (
            <div className="flex gap-2 pt-4 border-t border-gray-100">
              <Select
                value={selectedRole}
                onValueChange={(val) => setSelectedRole(val ?? '')}
              >
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder={t('users.select_role')} />
                </SelectTrigger>
                <SelectContent>
                  {availableRoles.map((r) => (
                    <SelectItem key={r.key} value={r.key}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={!selectedRole || assignMutation.isPending}
                onClick={() => selectedRole && assignMutation.mutate(selectedRole)}
              >
                {t('common.assign')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default UserDetailPage;
