import React, { useState } from 'react';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import { ChevronDown } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getJobs, triggerExportUsers } from './api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import type { JobStatus } from './types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const STATUS_VARIANTS: Record<JobStatus, 'default' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  pending: 'warning',
  running: 'outline',
  success: 'success',
  failed: 'destructive',
  cancelled: 'default',
};

function formatDuration(startedAt: string | null, completedAt: string | null): string {
  if (!startedAt || !completedAt) return '—';
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

const JobsPage: React.FC = () => {
  const [skip, setSkip] = useState(0);
  const [statusFilter, setStatusFilter] = useState('_all');
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); if (next.has(id)) { next.delete(id); } else { next.add(id); } return next;
  });
  const navigate = useNavigate();
  const limit = 20;
  const canTrigger = usePermission('jobs.trigger');
  const { t } = useTranslation();

  const STATUS_LABELS: Record<JobStatus, string> = {
    pending: t('jobs.status.pending'),
    running: t('jobs.status.running'),
    success: t('jobs.status.success'),
    failed: t('jobs.status.failed'),
    cancelled: t('jobs.status.cancelled'),
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: ['jobs', skip, limit, statusFilter],
    queryFn: () => getJobs(skip, limit, statusFilter === '_all' ? undefined : statusFilter),
    refetchInterval: 5000,
  });

  const triggerMutation = useMutation({
    mutationFn: triggerExportUsers,
    onSuccess: (res) => navigate(`/jobs/${res.job_id}`),
  });

  const totalPages = data ? Math.ceil(data.total / limit) : 0;
  const currentPage = Math.floor(skip / limit) + 1;

  if (isLoading) return <TableSkeleton />;
  if (isError) return <div className="text-red-500">{t('jobs.error')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('jobs.title')}</h1>
        {canTrigger && (
          <Button
            onClick={() => triggerMutation.mutate()}
            disabled={triggerMutation.isPending}
          >
            {triggerMutation.isPending ? t('jobs.export_starting') : t('jobs.export_users_csv')}
          </Button>
        )}
      </div>

      <div className="mb-4">
        <Select
          value={statusFilter}
          onValueChange={(val) => { setStatusFilter(val ?? '_all'); setSkip(0); }}
        >
          <SelectTrigger className="w-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">{t('jobs.filter.all_statuses')}</SelectItem>
            <SelectItem value="pending">{t('jobs.status.pending')}</SelectItem>
            <SelectItem value="running">{t('jobs.status.running')}</SelectItem>
            <SelectItem value="success">{t('jobs.status.success')}</SelectItem>
            <SelectItem value="failed">{t('jobs.status.failed')}</SelectItem>
            <SelectItem value="cancelled">{t('jobs.status.cancelled')}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('jobs.col.task')}</TableHead>
              <TableHead>{t('jobs.col.status')}</TableHead>
              <TableHead className="hidden sm:table-cell">{t('jobs.col.created')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('jobs.col.started_by')}</TableHead>
              <TableHead className="hidden md:table-cell">{t('jobs.col.duration')}</TableHead>
              <TableHead className="sm:hidden w-8" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="px-6 py-8 text-center text-gray-400 text-sm">
                  {t('jobs.no_results')}
                </TableCell>
              </TableRow>
            )}
            {data?.items.map((job) => (
              <React.Fragment key={job.id}>
                <TableRow className="hover:bg-gray-50">
                  <TableCell>
                    <Link to={`/jobs/${job.id}`} className="text-sm font-medium text-blue-600 hover:text-blue-800">
                      {job.task_name}
                    </Link>
                    <div className="text-xs text-gray-400 mt-0.5">#{job.id}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANTS[job.status]}>{STATUS_LABELS[job.status]}</Badge>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm text-gray-600 whitespace-nowrap">
                    {new Date(job.created_at).toLocaleString('it-IT')}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-gray-600">
                    {job.creator_email || '—'}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-gray-600">
                    {formatDuration(job.started_at, job.completed_at)}
                  </TableCell>
                  <TableCell className="sm:hidden w-8 cursor-pointer" onClick={() => toggle(job.id)}>
                    <ChevronDown size={14} className={cn('transition-transform duration-150 text-gray-400', expanded.has(job.id) && 'rotate-180')} />
                  </TableCell>
                </TableRow>
                {expanded.has(job.id) && (
                  <TableRow className="sm:hidden">
                    <TableCell colSpan={99} className="pb-3 px-4 pt-0 bg-gray-50/60">
                      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                        <dt className="text-gray-400 leading-6">{t('jobs.col.created')}</dt>
                        <dd className="text-gray-700 leading-6 whitespace-nowrap">{new Date(job.created_at).toLocaleString('it-IT')}</dd>
                        <dt className="text-gray-400 leading-6">{t('jobs.col.started_by')}</dt>
                        <dd className="text-gray-700 leading-6">{job.creator_email || '—'}</dd>
                        <dt className="text-gray-400 leading-6">{t('jobs.col.duration')}</dt>
                        <dd className="text-gray-700 leading-6">{formatDuration(job.started_at, job.completed_at)}</dd>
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
            {t('jobs.count', { count: data?.total })} · {t('common.page_of', { current: currentPage, total: totalPages })}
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

export default JobsPage;
