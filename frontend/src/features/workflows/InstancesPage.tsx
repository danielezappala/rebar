import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getInstances, getDefinitions } from './api';
import { StateBadge } from './WorkflowWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

const InstancesPage: React.FC = () => {
  const { t } = useTranslation();
  const [page, setPage] = useState(0);
  const [entityType, setEntityType] = useState('');
  const [defId, setDefId] = useState<number | undefined>();
  const [defIdSelect, setDefIdSelect] = useState('_all');
  const [currentState, setCurrentState] = useState('');
  const limit = 20;

  const { data, isLoading, isError } = useQuery({
    queryKey: ['workflow-instances', page, entityType, defId, currentState],
    queryFn: () => getInstances({
      skip: page * limit, limit,
      entity_type: entityType || undefined,
      workflow_def_id: defId,
      current_state: currentState || undefined,
    }),
  });

  const { data: defs } = useQuery({
    queryKey: ['workflow-definitions'],
    queryFn: () => getDefinitions(),
  });

  const totalPages = data ? Math.ceil(data.total / limit) : 0;

  const hasFilters = entityType || defId || currentState;

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">{t('workflows.instances')}</h1>

      {/* Filters */}
      <div className="flex gap-3 mb-4 flex-wrap items-center">
        <Input
          type="text"
          value={entityType}
          onChange={e => { setEntityType(e.target.value); setPage(0); }}
          placeholder={t('workflows.col.entity')}
          className="w-auto"
        />
        <Select
          value={defIdSelect}
          onValueChange={(val) => {
            setDefIdSelect(val);
            setDefId(val === '_all' ? undefined : Number(val));
            setPage(0);
          }}
        >
          <SelectTrigger className="w-auto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="_all">{t('workflows.col.definition')} — {t('audit.filter.action_all')}</SelectItem>
            {defs?.items.map(d => <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input
          type="text"
          value={currentState}
          onChange={e => { setCurrentState(e.target.value); setPage(0); }}
          placeholder={t('workflows.col.state')}
          className="w-auto"
        />
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setEntityType(''); setDefId(undefined); setDefIdSelect('_all'); setCurrentState(''); setPage(0); }}
          >
            {t('common.reset')}
          </Button>
        )}
      </div>

      {isLoading && <p className="text-sm text-gray-500">{t('common.loading')}</p>}
      {isError && <p className="text-sm text-red-600">{t('workflows.error.load')}</p>}

      {data && (
        <>
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('workflows.col.entity')}</TableHead>
                  <TableHead>{t('workflows.col.definition')}</TableHead>
                  <TableHead>{t('workflows.col.state')}</TableHead>
                  <TableHead>{t('workflows.col.created')}</TableHead>
                  <TableHead>{t('workflows.col.completed')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map(inst => {
                  const stateConfig = inst.definition.states.find(s => s.name === inst.current_state);
                  return (
                    <TableRow key={inst.id} className="hover:bg-gray-50">
                      <TableCell className="font-mono text-xs text-gray-700">
                        <Link to={`/workflows/instances/${inst.id}`} className="hover:text-blue-600">
                          {inst.entity_type}:{inst.entity_id}
                        </Link>
                      </TableCell>
                      <TableCell className="text-gray-700">{inst.definition.name}</TableCell>
                      <TableCell><StateBadge state={stateConfig} /></TableCell>
                      <TableCell className="text-gray-500 text-xs">{new Date(inst.created_at).toLocaleString()}</TableCell>
                      <TableCell className="text-gray-500 text-xs">{inst.completed_at ? new Date(inst.completed_at).toLocaleString() : '—'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {data.items.length === 0 && <p className="px-4 py-6 text-sm text-gray-500 text-center">{t('common.no_results')}</p>}
          </Card>
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-4 text-sm text-gray-600">
              <Button variant="outline" size="sm" onClick={() => setPage(p => p - 1)} disabled={page === 0}>
                {t('common.prev')}
              </Button>
              <span>{t('common.page_of', { current: page + 1, total: totalPages })}</span>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= totalPages - 1}>
                {t('common.next')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default InstancesPage;
