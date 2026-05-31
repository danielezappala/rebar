import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getSystemInfo } from './api';
import Badge from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const REFRESH_INTERVAL = 30_000;

const StatusBadge: React.FC<{ status: 'ok' | 'error'; labelOk: string; labelError: string }> = ({
  status,
  labelOk,
  labelError,
}) => (
  <Badge variant={status === 'ok' ? 'success' : 'destructive'}>
    {status === 'ok' ? labelOk : labelError}
  </Badge>
);

const SystemPage: React.FC = () => {
  const { t } = useTranslation();
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['system-info'],
    queryFn: async () => {
      const result = await getSystemInfo();
      setLastUpdated(new Date());
      return result;
    },
    refetchInterval: REFRESH_INTERVAL,
  });

  return (
    <div className="max-w-3xl">
      <div className="flex items-baseline justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('system.title')}</h1>
        {lastUpdated && (
          <span className="text-xs text-gray-400">
            {t('system.last_updated', { time: lastUpdated.toLocaleTimeString() })}
            {' · '}
            {t('system.auto_refresh')}
          </span>
        )}
      </div>

      {isLoading && <p className="text-sm text-gray-500">{t('common.loading')}</p>}
      {isError && <p className="text-sm text-red-600">{t('system.error')}</p>}

      {data && (
        <div className="space-y-4">
          {/* Application */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('system.section.app')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.version')}</span>
                  <span className="font-mono text-gray-800">{data.app_version}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.python')}</span>
                  <span className="font-mono text-gray-800">{data.python_version}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.environment')}</span>
                  <Badge variant={data.environment === 'production' ? 'success' : 'default'}>
                    {data.environment}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.uptime')}</span>
                  <span className="font-mono text-gray-800">{data.uptime_human}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Infrastructure */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">{t('system.section.infrastructure')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.db')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-gray-600 text-xs">
                      PostgreSQL {data.db_version} · {data.db_name}
                    </span>
                    <StatusBadge
                      status={data.db_status}
                      labelOk={t('system.status.ok')}
                      labelError={t('system.status.error')}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-500">{t('system.field.redis')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-gray-600 text-xs">
                      Redis {data.redis_version}
                    </span>
                    <StatusBadge
                      status={data.redis_status}
                      labelOk={t('system.status.ok')}
                      labelError={t('system.status.error')}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Celery Workers */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {t('system.section.workers')}
                <span className="ml-2 text-sm font-normal text-gray-400">
                  ({t('system.field.workers_count')}: {data.workers_count})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.workers.length === 0 ? (
                <p className="text-sm text-gray-500">{t('system.no_workers')}</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('system.field.worker_name')}</TableHead>
                      <TableHead>{t('system.field.queues')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.workers.map((w) => (
                      <TableRow key={w.worker_name}>
                        <TableCell className="font-mono text-gray-800 text-xs">{w.worker_name}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {w.queues.map((q) => (
                              <span
                                key={q}
                                className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs font-mono"
                              >
                                {q}
                              </span>
                            ))}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};

export default SystemPage;
