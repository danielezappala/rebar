import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getJob, cancelJob } from './api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import type { JobStatus } from './types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const STATUS_VARIANTS: Record<JobStatus, 'default' | 'success' | 'warning' | 'destructive' | 'outline'> = {
  pending: 'warning',
  running: 'outline',
  success: 'success',
  failed: 'destructive',
  cancelled: 'default',
};

function downloadCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const JobDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canTrigger = usePermission('jobs.trigger');
  const jobId = Number(id);
  const { t } = useTranslation();

  const STATUS_LABELS: Record<JobStatus, string> = {
    pending: t('jobs.status.pending'),
    running: t('jobs.status.running'),
    success: t('jobs.status.success'),
    failed: t('jobs.status.failed'),
    cancelled: t('jobs.status.cancelled'),
  };

  const { data: job, isLoading, isError } = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => getJob(jobId),
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      return s === 'pending' || s === 'running' ? 3000 : false;
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelJob(jobId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['job', jobId] }),
  });

  if (isLoading) return <div className="text-gray-500">{t('common.loading')}</div>;
  if (isError || !job) return <div className="text-red-500">{t('jobs.detail.not_found')}</div>;

  const isActive = job.status === 'pending' || job.status === 'running';
  const durationMs = job.started_at && job.completed_at
    ? new Date(job.completed_at).getTime() - new Date(job.started_at).getTime()
    : null;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={() => navigate('/jobs')}>
          {t('jobs.back')}
        </Button>
        <h1 className="text-2xl font-bold text-gray-900">{t('jobs.detail.title', { id: job.id })}</h1>
        <Badge variant={STATUS_VARIANTS[job.status]}>{STATUS_LABELS[job.status]}</Badge>
        {isActive && (
          <span className="text-xs text-gray-400 animate-pulse">{t('jobs.detail.auto_refresh')}</span>
        )}
      </div>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.task')}</span>
              <span className="font-mono font-medium">{job.task_name}</span>
            </div>
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.celery_id')}</span>
              <span className="font-mono text-xs text-gray-600 break-all">
                {job.celery_task_id || '—'}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.started_by')}</span>
              <span>{job.creator_email || '—'}</span>
            </div>
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.duration')}</span>
              <span>
                {durationMs !== null
                  ? durationMs < 1000
                    ? `${durationMs}ms`
                    : `${(durationMs / 1000).toFixed(2)}s`
                  : '—'}
              </span>
            </div>
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.created')}</span>
              <span>{new Date(job.created_at).toLocaleString('it-IT')}</span>
            </div>
            <div>
              <span className="text-gray-500 block">{t('jobs.detail.field.completed')}</span>
              <span>
                {job.completed_at ? new Date(job.completed_at).toLocaleString('it-IT') : '—'}
              </span>
            </div>
          </div>

          {job.status === 'success' && job.result != null && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">{t('jobs.detail.result')}</span>
                {typeof job.result === 'string' && (
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => downloadCsv(job.result as string, `${job.task_name}-${job.id}.csv`)}
                  >
                    {t('jobs.detail.download_csv')}
                  </Button>
                )}
              </div>
              <pre className="bg-gray-50 border border-gray-200 rounded p-3 text-xs overflow-auto max-h-64 whitespace-pre-wrap">
                {typeof job.result === 'string' ? job.result : JSON.stringify(job.result, null, 2)}
              </pre>
            </div>
          )}

          {job.status === 'failed' && job.error && (
            <div className="mt-4 bg-red-50 border border-red-200 rounded p-4">
              <span className="text-sm font-medium text-red-700 block mb-1">{t('jobs.detail.error_label')}</span>
              <pre className="text-xs text-red-600 whitespace-pre-wrap">{job.error}</pre>
            </div>
          )}

          {canTrigger && isActive && (
            <div className="pt-4 border-t border-gray-100">
              <Button
                variant="destructive"
                onClick={() => {
                  if (confirm(t('jobs.detail.cancel_confirm'))) cancelMutation.mutate();
                }}
                disabled={cancelMutation.isPending}
              >
                {cancelMutation.isPending ? t('jobs.detail.cancelling') : t('jobs.detail.cancel')}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default JobDetailPage;
