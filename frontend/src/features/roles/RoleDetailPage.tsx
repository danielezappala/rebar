import React, { useState } from 'react';
import { CardListSkeleton } from '@/components/ui/TableSkeleton';
import { toast } from 'sonner';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getRole, assignPermission, revokePermission, getPermissions } from './api';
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

const RoleDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const roleId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canWrite = usePermission('roles.write');
  const [selectedPermission, setSelectedPermission] = useState('');
  const { t } = useTranslation();

  const { data: role, isLoading } = useQuery({
    queryKey: ['role', roleId],
    queryFn: () => getRole(roleId),
    enabled: !!roleId,
  });

  const { data: allPermissions } = useQuery({
    queryKey: ['permissions'],
    queryFn: getPermissions,
    enabled: canWrite,
  });

  const assignMutation = useMutation({
    mutationFn: (permKey: string) => assignPermission(roleId, permKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role', roleId] });
      setSelectedPermission('');
      toast.success(t('common.toast.assigned'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const revokeMutation = useMutation({
    mutationFn: (permKey: string) => revokePermission(roleId, permKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role', roleId] });
      toast.success(t('common.toast.removed'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  if (isLoading) return <CardListSkeleton />;
  if (!role) return <div className="text-red-500">{t('roles.not_found')}</div>;

  const assignedKeys = new Set(role.permissions.map((p) => p.key));
  const availablePermissions = allPermissions?.filter((p) => !assignedKeys.has(p.key)) ?? [];

  return (
    <div className="max-w-2xl">
      <Button variant="ghost" size="sm" onClick={() => navigate('/roles')} className="mb-4">
        {t('roles.back')}
      </Button>

      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{role.name}</h1>
        <Badge variant={role.is_system_role ? 'warning' : 'default'}>
          {role.is_system_role ? t('roles.type.system') : t('roles.type.custom')}
        </Badge>
      </div>

      <Card className="mb-6">
        <CardContent className="p-6 space-y-2">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wide">Key</p>
            <p className="text-sm font-mono text-gray-800">{role.key}</p>
          </div>
          {role.description && (
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wide">{t('roles.form.description')}</p>
              <p className="text-sm text-gray-700">{role.description}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {t('roles.permissions_section', { count: role.permissions.length })}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {role.permissions.length === 0 ? (
            <p className="text-sm text-gray-400">{t('roles.no_permissions')}</p>
          ) : (
            <div className="space-y-1 mb-4">
              {role.permissions.map((perm) => (
                <div key={perm.key} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-md">
                  <div>
                    <span className="text-sm font-mono text-gray-800">{perm.key}</span>
                    {perm.description && (
                      <span className="text-xs text-gray-400 ml-2">{perm.description}</span>
                    )}
                  </div>
                  {canWrite && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700"
                      onClick={() => revokeMutation.mutate(perm.key)}
                    >
                      {t('common.remove')}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {canWrite && availablePermissions.length > 0 && (
            <div className="flex gap-2 pt-4 border-t border-gray-100">
              <Select
                value={selectedPermission}
                onValueChange={(val) => setSelectedPermission(val ?? '')}
              >
                <SelectTrigger className="flex-1 font-mono">
                  <SelectValue placeholder={t('roles.select_permission')} />
                </SelectTrigger>
                <SelectContent>
                  {availablePermissions.map((p) => (
                    <SelectItem key={p.key} value={p.key}>{p.key}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={!selectedPermission || assignMutation.isPending}
                onClick={() => selectedPermission && assignMutation.mutate(selectedPermission)}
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

export default RoleDetailPage;
