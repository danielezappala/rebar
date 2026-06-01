import React from 'react';
import { CardListSkeleton } from '@/components/ui/TableSkeleton';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { getJob, cancelJob } from './api';
import Badge from '../../components/ui/Badge';
import { usePermission } from '../../hooks/usePermission';
import { useJobStream } from '../../hooks/useJobStream';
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

const PULSE_ANIM: Record<string, string> = {
  pending: 'bg-yellow-400',
  running: 'bg-blue-500',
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
  });

  // SSE stream — active only while job is pending/running
  const stream = useJobStream(jobId, job?.status ?? 'pending');

  // When SSE reports terminal state, refetch to get full data (result/error)
  React.useEffect(() => {
    if (stream.done && job && (job.status === 'pending' || job.status === 'running')) {
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
    }
  }, [stream.done, stream.status, job, jobId, queryClient]);

  const cancelMutation = useMutation({
    mutationFn: () => cancelJob(jobId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      toast.success(t('common.toast.saved'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  if (isLoading) return <CardListSkeleton items={1} />;
  if (isError || !job) return <div className="text-red-500">{t('jobs.detail.not_found')}</div>;

  // Merge live stream status with fetched data
  const liveStatus = (stream.status ?? job.status) as JobStatus;
  const isActive = liveStatus === 'pending' || liveStatus === 'running';

  const startedAt = stream.started_at ?? job.started_at;
  const completedAt = stream.completed_at ?? job.completed_at;
  const durationMs = startedAt && completedAt
    ? new Date(completedAt).getTime() - new Date(startedAt).getTime()
    : null;

  return (
    <div className="max-w-3xl">
      <div className="flex items-center gap-3 mb-6 flex-wrap">
        <Button variant="ghost" size="sm" onClick={() => navigate('/jobs')}>
          {t('jobs.back')}
        </Button>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>
          {t('jobs.detail.title', { id: job.id })}
        </h1>
        <div className="flex items-center gap-2">
          {isActive && (
            <span className={`w-2 h-2 rounded-full animate-pulse ${PULSE_ANIM[liveStatus] ?? 'bg-gray-400'}`} />
          )}
          <Badge variant={STATUS_VARIANTS[liveStatus]}>{STATUS_LABELS[liveStatus]}</Badge>
        </div>
      </div>

      {/* Live progress bar */}
      {isActive && (
        <div className="mb-4 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border-color)' }}>
          <div
            className="h-full rounded-full transition-all duration-1000"
            style={{
              width: liveStatus === 'running' ? '75%' : '30%',
              background: 'var(--brand)',
              animation: 'progress-pulse 2s ease-in-out infinite',
            }}
          />
        </div>
      )}

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.task')}</span>
              <span className="font-mono font-medium" style={{ color: 'var(--text)' }}>{job.task_name}</span>
            </div>
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.celery_id')}</span>
              <span className="font-mono text-xs break-all" style={{ color: 'var(--text-subtlest)' }}>
                {job.celery_task_id || '—'}
              </span>
            </div>
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.started_by')}</span>
              <span style={{ color: 'var(--text)' }}>{job.creator_email || '—'}</span>
            </div>
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.duration')}</span>
              <span style={{ color: 'var(--text)' }}>
                {durationMs !== null
                  ? durationMs < 1000 ? `${durationMs}ms` : `${(durationMs / 1000).toFixed(2)}s`
                  : '—'}
              </span>
            </div>
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.created')}</span>
              <span style={{ color: 'var(--text)' }}>{new Date(job.created_at).toLocaleString('it-IT')}</span>
            </div>
            <div>
              <span className="block mb-0.5" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.field.completed')}</span>
              <span style={{ color: 'var(--text)' }}>
                {completedAt ? new Date(completedAt).toLocaleString('it-IT') : '—'}
              </span>
            </div>
          </div>

          {job.status === 'success' && job.result != null && (
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium" style={{ color: 'var(--text-subtle)' }}>{t('jobs.detail.result')}</span>
                {typeof job.result === 'string' && (
                  <Button variant="link" size="sm" onClick={() => downloadCsv(job.result as string, `${job.task_name}-${job.id}.csv`)}>
                    {t('jobs.detail.download_csv')}
                  </Button>
                )}
              </div>
              <pre className="rounded p-3 text-xs overflow-auto max-h-64 whitespace-pre-wrap"
                style={{ background: 'var(--surface-sunken)', border: '1px solid var(--border-color)', color: 'var(--text)' }}>
                {typeof job.result === 'string' ? job.result : JSON.stringify(job.result, null, 2)}
              </pre>
            </div>
          )}

          {job.status === 'failed' && job.error && (
            <div className="mt-4 rounded p-4" style={{ background: 'var(--st-red-bg)', border: '1px solid var(--st-red-tx)' }}>
              <span className="text-sm font-medium block mb-1" style={{ color: 'var(--st-red-tx)' }}>{t('jobs.detail.error_label')}</span>
              <pre className="text-xs whitespace-pre-wrap" style={{ color: 'var(--st-red-tx)' }}>{job.error}</pre>
            </div>
          )}

          {canTrigger && isActive && (
            <div className="pt-4" style={{ borderTop: '1px solid var(--border-color)' }}>
              <Button
                variant="destructive"
                onClick={() => { if (confirm(t('jobs.detail.cancel_confirm'))) cancelMutation.mutate(); }}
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
