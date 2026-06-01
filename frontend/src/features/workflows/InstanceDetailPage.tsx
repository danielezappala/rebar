import React from 'react';
import { CardListSkeleton } from '@/components/ui/TableSkeleton';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getInstance, getHistory } from './api';
import WorkflowWidget from './WorkflowWidget';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const InstanceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const instanceId = Number(id);

  const { data: instance, isLoading, isError } = useQuery({
    queryKey: ['workflow-instance-detail', instanceId],
    queryFn: () => getInstance(instanceId),
  });

  const { data: history, refetch: refetchHistory } = useQuery({
    queryKey: ['workflow-history', instanceId],
    queryFn: () => getHistory(instanceId),
    enabled: !!instance,
  });

  if (isLoading) return <CardListSkeleton />;
  if (isError || !instance) return <p className="text-sm text-red-600">{t('workflows.error.not_found')}</p>;

  return (
    <div className="max-w-3xl">
      <Link to="/workflows/instances" className="text-sm text-gray-500 hover:text-gray-700">
        ← {t('workflows.instances')}
      </Link>

      <h1 className="text-2xl font-bold text-gray-900 mt-2 mb-6">
        {instance.definition.name} — <span className="font-mono text-lg">{instance.entity_type}:{instance.entity_id}</span>
      </h1>

      <div className="mb-4">
        <WorkflowWidget
          entityType={instance.entity_type}
          entityId={instance.entity_id}
          onTransitioned={() => refetchHistory()}
        />
      </div>

      {/* History */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('workflows.history.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          {!history || history.length === 0 ? (
            <p className="text-sm text-gray-500">{t('workflows.history.empty')}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('workflows.col.from')}</TableHead>
                  <TableHead>{t('workflows.col.to')}</TableHead>
                  <TableHead>{t('workflows.col.actor')}</TableHead>
                  <TableHead>{t('workflows.col.comment')}</TableHead>
                  <TableHead>{t('workflows.col.date')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map(h => (
                  <TableRow key={h.id}>
                    <TableCell className="font-mono text-xs text-gray-600">{h.from_state}</TableCell>
                    <TableCell className="font-mono text-xs text-gray-600">{h.to_state}</TableCell>
                    <TableCell className="text-xs text-gray-600">{h.actor_email}</TableCell>
                    <TableCell className="text-xs text-gray-500">{h.comment || '—'}</TableCell>
                    <TableCell className="text-xs text-gray-400">{new Date(h.triggered_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default InstanceDetailPage;
