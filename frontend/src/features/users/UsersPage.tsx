import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getUsers, deactivateUser } from './api';
import { triggerExportUsers } from '../jobs/api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const UsersPage: React.FC = () => {
  const [skip, setSkip] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const limit = 20;
  const canWrite = usePermission('users.write');
  const canDelete = usePermission('users.delete');
  const canTriggerJobs = usePermission('jobs.trigger');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['users', skip, limit, search],
    queryFn: () => getUsers(skip, limit, search || undefined),
  });

  const deactivateMutation = useMutation({
    mutationFn: deactivateUser,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['users'] }),
  });

  const exportMutation = useMutation({
    mutationFn: triggerExportUsers,
    onSuccess: (res) => navigate(`/jobs/${res.job_id}`),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setSkip(0);
  };

  const totalPages = data ? Math.ceil(data.total / limit) : 0;
  const currentPage = Math.floor(skip / limit) + 1;

  if (isLoading) return <div className="text-gray-500">{t('common.loading')}</div>;
  if (isError) return <div className="text-red-500">{t('users.error')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('users.title')}</h1>
        {canTriggerJobs && (
          <Button
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50"
          >
            {exportMutation.isPending ? t('users.export_starting') : t('users.export_csv')}
          </Button>
        )}
      </div>

      <form onSubmit={handleSearch} className="mb-4 flex gap-2">
        <Input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t('users.search_placeholder')}
          className="flex-1"
        />
        <Button type="submit">
          {t('common.search')}
        </Button>
        {search && (
          <Button
            type="button"
            variant="outline"
            onClick={() => { setSearch(''); setSearchInput(''); setSkip(0); }}
          >
            {t('common.reset')}
          </Button>
        )}
      </form>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('users.col.user')}</TableHead>
              <TableHead>{t('users.col.roles')}</TableHead>
              <TableHead>{t('users.col.status')}</TableHead>
              {(canWrite || canDelete) && (
                <TableHead className="text-right">{t('users.col.actions')}</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="px-6 py-8 text-center text-gray-400 text-sm">
                  {t('users.no_results')}
                </TableCell>
              </TableRow>
            )}
            {data?.items.map((user) => (
              <TableRow key={user.id} className="hover:bg-gray-50">
                <TableCell>
                  <div className="flex items-center gap-3">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full" />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-sm font-medium text-gray-600">
                        {user.email[0].toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {user.full_name || '—'}
                        {user.is_superuser && (
                          <Badge variant="warning" className="ml-2">superuser</Badge>
                        )}
                      </div>
                      <div className="text-sm text-gray-500">{user.email}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {user.roles.length === 0 ? (
                      <span className="text-sm text-gray-400">—</span>
                    ) : (
                      user.roles.map((r) => (
                        <Badge key={r.key} variant="default">{r.name}</Badge>
                      ))
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant={user.is_active ? 'success' : 'destructive'}>
                    {user.is_active ? t('common.status.active') : t('common.status.deactivated')}
                  </Badge>
                </TableCell>
                {(canWrite || canDelete) && (
                  <TableCell className="text-right space-x-3">
                    {canWrite && (
                      <Button variant="link" size="sm" asChild>
                        <Link to={`/users/${user.id}`}>
                          {t('common.edit')}
                        </Link>
                      </Button>
                    )}
                    {canDelete && user.is_active && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => {
                          if (confirm(t('users.deactivate_confirm', { email: user.email }))) {
                            deactivateMutation.mutate(user.id);
                          }
                        }}
                      >
                        {t('users.deactivate')}
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-sm text-gray-500">
            {t('users.count', { count: data?.total })} · {t('common.page_of', { current: currentPage, total: totalPages })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={skip === 0}
              onClick={() => setSkip(Math.max(0, skip - limit))}
            >
              {t('common.prev')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={skip + limit >= (data?.total ?? 0)}
              onClick={() => setSkip(skip + limit)}
            >
              {t('common.next')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
