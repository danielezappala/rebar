import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getRoles, createRole, deleteRole } from './api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const RolesPage: React.FC = () => {
  const canWrite = usePermission('roles.write');
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [newRole, setNewRole] = useState({ key: '', name: '', description: '' });
  const { t } = useTranslation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['roles'],
    queryFn: getRoles,
  });

  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      setShowForm(false);
      setNewRole({ key: '', name: '', description: '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roles'] }),
  });

  if (isLoading) return <div className="text-gray-500">{t('common.loading')}</div>;
  if (isError) return <div className="text-red-500">{t('roles.error')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('roles.title')}</h1>
        {canWrite && (
          <Button onClick={() => setShowForm(!showForm)}>
            {showForm ? t('common.cancel') : t('roles.new')}
          </Button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate(newRole);
          }}
        >
          <Card className="mb-6">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('roles.form.title')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-xs font-medium text-gray-500 mb-1">{t('roles.form.key')}</Label>
                  <Input
                    required
                    value={newRole.key}
                    onChange={(e) => setNewRole({ ...newRole, key: e.target.value })}
                    placeholder="es. billing_manager"
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-gray-500 mb-1">{t('roles.form.name')}</Label>
                  <Input
                    required
                    value={newRole.name}
                    onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                    placeholder="es. Billing Manager"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs font-medium text-gray-500 mb-1">{t('roles.form.description')}</Label>
                <Input
                  value={newRole.description}
                  onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                />
              </div>
              <Button type="submit" disabled={createMutation.isPending}>
                {t('common.create')}
              </Button>
            </CardContent>
          </Card>
        </form>
      )}

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('roles.col.role')}</TableHead>
              <TableHead>{t('roles.col.permissions')}</TableHead>
              <TableHead>{t('roles.col.type')}</TableHead>
              {canWrite && (
                <TableHead className="text-right">{t('roles.col.actions')}</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="px-6 py-8 text-center text-gray-400 text-sm">
                  {t('roles.no_results')}
                </TableCell>
              </TableRow>
            )}
            {data?.items.map((role) => (
              <TableRow key={role.id} className="hover:bg-gray-50">
                <TableCell>
                  <div className="text-sm font-medium text-gray-900">{role.name}</div>
                  <div className="text-xs text-gray-400 font-mono">{role.key}</div>
                  {role.description && (
                    <div className="text-xs text-gray-500 mt-0.5">{role.description}</div>
                  )}
                </TableCell>
                <TableCell>
                  <span className="text-sm text-gray-600">
                    {t('roles.permissions_count', { count: role.permissions.length })}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={role.is_system_role ? 'warning' : 'default'}>
                    {role.is_system_role ? t('roles.type.system') : t('roles.type.custom')}
                  </Badge>
                </TableCell>
                {canWrite && (
                  <TableCell className="text-right space-x-3">
                    <Button variant="link" size="sm" asChild>
                      <Link to={`/roles/${role.id}`}>
                        {t('common.edit')}
                      </Link>
                    </Button>
                    {!role.is_system_role && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => {
                          if (confirm(t('roles.delete_confirm', { name: role.name }))) {
                            deleteMutation.mutate(role.id);
                          }
                        }}
                      >
                        {t('common.delete')}
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};

export default RolesPage;
