import React, { useState } from 'react';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getRoles, createRole, deleteRole } from './api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { Button, buttonVariants } from '@/components/ui/button';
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
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); if (next.has(id)) { next.delete(id); } else { next.add(id); } return next;
  });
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
      toast.success(t('common.toast.created'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      toast.success(t('common.toast.deleted'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  if (isLoading) return <TableSkeleton />;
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

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('roles.col.role')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('roles.col.permissions')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('roles.col.type')}</TableHead>
              {canWrite && (
                <TableHead className="text-right">{t('roles.col.actions')}</TableHead>
              )}
              <TableHead className="sm:hidden w-8" />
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
              <React.Fragment key={role.id}>
                <TableRow className="hover:bg-gray-50">
                  <TableCell>
                    <div className="text-sm font-medium text-gray-900">{role.name}</div>
                    <div className="text-xs text-gray-400 font-mono">{role.key}</div>
                    {role.description && (
                      <div className="text-xs text-gray-500 mt-0.5">{role.description}</div>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <span className="text-sm text-gray-600">
                      {t('roles.permissions_count', { count: role.permissions.length })}
                    </span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant={role.is_system_role ? 'warning' : 'default'}>
                      {role.is_system_role ? t('roles.type.system') : t('roles.type.custom')}
                    </Badge>
                  </TableCell>
                  {canWrite && (
                    <TableCell className="text-right space-x-3 whitespace-nowrap">
                      <Link to={`/roles/${role.id}`} className={buttonVariants({ variant: "link", size: "sm" })}>
                        {t('common.edit')}
                      </Link>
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
                  <TableCell className="sm:hidden w-8 cursor-pointer" onClick={() => toggle(role.id)}>
                    <ChevronDown size={14} className={cn('transition-transform duration-150 text-gray-400', expanded.has(role.id) && 'rotate-180')} />
                  </TableCell>
                </TableRow>
                {expanded.has(role.id) && (
                  <TableRow className="sm:hidden">
                    <TableCell colSpan={99} className="pb-3 px-4 pt-0 bg-gray-50/60">
                      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                        <dt className="text-gray-400 leading-6">{t('roles.col.permissions')}</dt>
                        <dd className="text-gray-600 leading-6">{t('roles.permissions_count', { count: role.permissions.length })}</dd>
                        <dt className="text-gray-400 leading-6">{t('roles.col.type')}</dt>
                        <dd className="leading-6">
                          <Badge variant={role.is_system_role ? 'warning' : 'default'}>
                            {role.is_system_role ? t('roles.type.system') : t('roles.type.custom')}
                          </Badge>
                        </dd>
                      </dl>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
};

export default RolesPage;
