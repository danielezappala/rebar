import React, { useState } from 'react';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getUsers, deactivateUser } from './api';
import { triggerExportUsers } from '../jobs/api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { Button, buttonVariants } from '@/components/ui/button';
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
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); if (next.has(id)) { next.delete(id); } else { next.add(id); } return next;
  });
  const canTriggerJobs = usePermission('jobs.trigger');
  const canInvite = usePermission('users.invite');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['users', skip, limit, search],
    queryFn: () => getUsers(skip, limit, search || undefined),
  });

  const deactivateMutation = useMutation({
    mutationFn: deactivateUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(t('common.toast.saved'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const exportMutation = useMutation({
    mutationFn: triggerExportUsers,
    onSuccess: (res) => navigate(`/jobs/${res.job_id}`),
  });

  const inviteMutation = useMutation({
    mutationFn: (email: string) => import('../../lib/api').then(m => m.default.post('/invites', { email })),
    onSuccess: () => {
      toast.success(t('users.invite_sent'));
      setShowInvite(false);
      setInviteEmail('');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ?? t('common.toast.error');
      toast.error(msg);
    },
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setSkip(0);
  };

  const totalPages = data ? Math.ceil(data.total / limit) : 0;
  const currentPage = Math.floor(skip / limit) + 1;

  if (isLoading) return <TableSkeleton />;
  if (isError) return <div className="text-red-500">{t('users.error')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>{t('users.title')}</h1>
        <div className="flex gap-2">
          {canInvite && (
            <Button variant="outline" onClick={() => setShowInvite(v => !v)}>
              {t('users.invite')}
            </Button>
          )}
          {canTriggerJobs && (
            <Button onClick={() => exportMutation.mutate()} disabled={exportMutation.isPending}>
              {exportMutation.isPending ? t('users.export_starting') : t('users.export_csv')}
            </Button>
          )}
        </div>
      </div>

      {showInvite && (
        <div className="mb-4 p-4 rounded-xl flex gap-2 items-end"
          style={{ background: 'var(--surface)', border: '1px solid var(--border-color)' }}>
          <div className="flex-1">
            <label className="text-xs font-medium mb-1 block" style={{ color: 'var(--text-subtle)' }}>
              {t('users.invite_email')}
            </label>
            <input
              type="email"
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              placeholder="email@esempio.com"
              className="w-full px-3 py-1.5 text-sm rounded-md"
              style={{ border: '1px solid var(--input)', background: 'var(--surface)', color: 'var(--text)' }}
            />
          </div>
          <Button
            onClick={() => inviteEmail && inviteMutation.mutate(inviteEmail)}
            disabled={!inviteEmail || inviteMutation.isPending}
          >
            {inviteMutation.isPending ? t('common.loading') : t('users.invite_send')}
          </Button>
          <Button variant="ghost" onClick={() => { setShowInvite(false); setInviteEmail(''); }}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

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

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('users.col.user')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('users.col.roles')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('users.col.status')}</TableHead>
              {(canWrite || canDelete) && (
                <TableHead className="text-right">{t('users.col.actions')}</TableHead>
              )}
              <TableHead className="sm:hidden w-8" />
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
              <React.Fragment key={user.id}>
              <TableRow className="hover:bg-gray-50">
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
                <TableCell className="hidden sm:table-cell">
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
                <TableCell className="hidden sm:table-cell">
                  <Badge variant={user.is_active ? 'success' : 'destructive'}>
                    {user.is_active ? t('common.status.active') : t('common.status.deactivated')}
                  </Badge>
                </TableCell>
                {(canWrite || canDelete) && (
                  <TableCell className="text-right space-x-3 whitespace-nowrap">
                    {canWrite && (
                      <Link to={`/users/${user.id}`} className={buttonVariants({ variant: "link", size: "sm" })}>
                        {t('common.edit')}
                      </Link>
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
                <TableCell className="sm:hidden w-8 cursor-pointer" onClick={() => toggle(user.id)}>
                  <ChevronDown size={14} className={cn('transition-transform duration-150 text-gray-400', expanded.has(user.id) && 'rotate-180')} />
                </TableCell>
              </TableRow>
              {expanded.has(user.id) && (
                <TableRow className="sm:hidden">
                  <TableCell colSpan={99} className="pb-3 px-4 pt-0 bg-gray-50/60">
                    <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                      <dt className="text-gray-400 leading-6">{t('users.col.roles')}</dt>
                      <dd className="leading-6">
                        {user.roles.length === 0 ? (
                          <span className="text-gray-400">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">{user.roles.map(r => <Badge key={r.key} variant="default">{r.name}</Badge>)}</div>
                        )}
                      </dd>
                      <dt className="text-gray-400 leading-6">{t('users.col.status')}</dt>
                      <dd className="leading-6">
                        <Badge variant={user.is_active ? 'success' : 'destructive'}>
                          {user.is_active ? t('common.status.active') : t('common.status.deactivated')}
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
