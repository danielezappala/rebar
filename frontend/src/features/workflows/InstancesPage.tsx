import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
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
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); if (next.has(id)) { next.delete(id); } else { next.add(id); } return next;
  });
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
            setDefIdSelect(val ?? '_all');
            setDefId(val === '_all' || !val ? undefined : Number(val));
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
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('workflows.col.entity')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('workflows.col.definition')}</TableHead>
                  <TableHead>{t('workflows.col.state')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('workflows.col.created')}</TableHead>
                  <TableHead className="hidden md:table-cell">{t('workflows.col.completed')}</TableHead>
                  <TableHead className="sm:hidden w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map(inst => {
                  const stateConfig = inst.definition.states.find(s => s.name === inst.current_state);
                  return (
                    <React.Fragment key={inst.id}>
                      <TableRow className="hover:bg-gray-50">
                        <TableCell className="font-mono text-xs text-gray-700">
                          <Link to={`/workflows/instances/${inst.id}`} className="hover:text-blue-600">
                            {inst.entity_type}:{inst.entity_id}
                          </Link>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell text-gray-700">{inst.definition.name}</TableCell>
                        <TableCell><StateBadge state={stateConfig} /></TableCell>
                        <TableCell className="hidden sm:table-cell text-gray-500 text-xs whitespace-nowrap">{new Date(inst.created_at).toLocaleString()}</TableCell>
                        <TableCell className="hidden md:table-cell text-gray-500 text-xs whitespace-nowrap">{inst.completed_at ? new Date(inst.completed_at).toLocaleString() : '—'}</TableCell>
                        <TableCell className="sm:hidden w-8 cursor-pointer" onClick={() => toggle(inst.id)}>
                          <ChevronDown size={14} className={cn('transition-transform duration-150 text-gray-400', expanded.has(inst.id) && 'rotate-180')} />
                        </TableCell>
                      </TableRow>
                      {expanded.has(inst.id) && (
                        <TableRow className="sm:hidden">
                          <TableCell colSpan={99} className="pb-3 px-4 pt-0 bg-gray-50/60">
                            <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                              <dt className="text-gray-400 leading-6">{t('workflows.col.definition')}</dt>
                              <dd className="text-gray-700 leading-6">{inst.definition.name}</dd>
                              <dt className="text-gray-400 leading-6">{t('workflows.col.created')}</dt>
                              <dd className="text-gray-700 leading-6 whitespace-nowrap">{new Date(inst.created_at).toLocaleString()}</dd>
                              <dt className="text-gray-400 leading-6">{t('workflows.col.completed')}</dt>
                              <dd className="text-gray-700 leading-6 whitespace-nowrap">{inst.completed_at ? new Date(inst.completed_at).toLocaleString() : '—'}</dd>
                            </dl>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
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
