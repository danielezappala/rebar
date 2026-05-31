import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getDefinitions, createDefinition, deleteDefinition } from './api';
import Badge from '../../components/ui/Badge';
import type { WorkflowDefinitionCreate } from './types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';

const DEFAULT_STATES = JSON.stringify([
  { name: 'draft', label: 'Bozza', is_terminal: false, color: 'gray' },
  { name: 'active', label: 'Attivo', is_terminal: false, color: 'blue' },
  { name: 'completed', label: 'Completato', is_terminal: true, color: 'green' },
], null, 2);

const DefinitionsPage: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); next.has(id) ? next.delete(id) : next.add(id); return next;
  });
  const [form, setForm] = useState<{ key: string; name: string; description: string; initial_state: string; states_json: string }>({
    key: '', name: '', description: '', initial_state: 'draft', states_json: DEFAULT_STATES,
  });
  const [jsonError, setJsonError] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['workflow-definitions'],
    queryFn: () => getDefinitions(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: WorkflowDefinitionCreate) => createDefinition(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-definitions'] });
      setShowForm(false);
      setForm({ key: '', name: '', description: '', initial_state: 'draft', states_json: DEFAULT_STATES });
      toast.success(t('common.toast.created'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteDefinition(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-definitions'] });
      toast.success(t('common.toast.deleted'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError('');
    let states;
    try {
      states = JSON.parse(form.states_json);
    } catch {
      setJsonError(t('workflows.def.json_error'));
      return;
    }
    createMutation.mutate({ key: form.key, name: form.name, description: form.description || undefined, states, initial_state: form.initial_state });
  };

  return (
    <div className="max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('workflows.def.title')}</h1>
        <Button onClick={() => setShowForm(v => !v)}>
          {showForm ? t('common.cancel') : t('workflows.def.new')}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit}>
          <Card className="mb-6">
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-1">{t('workflows.def.form.name')}</Label>
                  <Input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-1">{t('workflows.def.form.key')}</Label>
                  <Input
                    value={form.key}
                    onChange={e => setForm(f => ({ ...f, key: e.target.value }))}
                    required
                    className="font-mono"
                  />
                </div>
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-1">{t('workflows.def.form.description')}</Label>
                <Input
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-1">{t('workflows.def.form.initial_state')}</Label>
                <Input
                  value={form.initial_state}
                  onChange={e => setForm(f => ({ ...f, initial_state: e.target.value }))}
                  required
                  className="font-mono"
                />
              </div>
              <div>
                <Label className="text-sm font-medium text-gray-700 mb-1">{t('workflows.def.form.states_json')}</Label>
                <Textarea
                  value={form.states_json}
                  onChange={e => setForm(f => ({ ...f, states_json: e.target.value }))}
                  rows={8}
                  className="font-mono"
                />
                {jsonError && <p className="mt-1 text-xs text-red-600">{jsonError}</p>}
              </div>
              <div className="flex justify-end gap-3">
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
                  {t('common.cancel')}
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {t('common.create')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      )}

      {isLoading && <p className="text-sm text-gray-500">{t('common.loading')}</p>}
      {isError && <p className="text-sm text-red-600">{t('workflows.error.load')}</p>}

      {data && (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('workflows.def.col.name')}</TableHead>
                <TableHead className="hidden sm:table-cell">{t('workflows.def.col.key')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('workflows.def.col.states')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('workflows.def.col.transitions')}</TableHead>
                <TableHead className="hidden sm:table-cell">{t('workflows.def.col.status')}</TableHead>
                <TableHead />
                <TableHead className="sm:hidden w-8" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map(def => (
                <React.Fragment key={def.id}>
                  <TableRow className="hover:bg-gray-50">
                    <TableCell className="font-medium text-gray-900">
                      <Link to={`/workflows/definitions/${def.id}`} className="hover:text-blue-600">{def.name}</Link>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell font-mono text-gray-600 text-xs">{def.key}</TableCell>
                    <TableCell className="hidden md:table-cell text-gray-600">{def.states.length}</TableCell>
                    <TableCell className="hidden md:table-cell text-gray-600">{def.transitions.length}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant={def.is_active ? 'success' : 'default'}>
                        {def.is_active ? t('workflows.def.active') : t('workflows.def.inactive')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700"
                        onClick={() => { if (window.confirm(t('workflows.def.delete_confirm', { name: def.name }))) deleteMutation.mutate(def.id); }}
                      >
                        {t('common.delete')}
                      </Button>
                    </TableCell>
                    <TableCell className="sm:hidden w-8 cursor-pointer" onClick={() => toggle(def.id)}>
                      <ChevronDown size={14} className={cn('transition-transform duration-150 text-gray-400', expanded.has(def.id) && 'rotate-180')} />
                    </TableCell>
                  </TableRow>
                  {expanded.has(def.id) && (
                    <TableRow className="sm:hidden">
                      <TableCell colSpan={99} className="pb-3 px-4 pt-0 bg-gray-50/60">
                        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
                          <dt className="text-gray-400 leading-6">{t('workflows.def.col.key')}</dt>
                          <dd className="text-gray-700 leading-6 font-mono text-xs">{def.key}</dd>
                          <dt className="text-gray-400 leading-6">{t('workflows.def.col.status')}</dt>
                          <dd className="leading-6">
                            <Badge variant={def.is_active ? 'success' : 'default'}>
                              {def.is_active ? t('workflows.def.active') : t('workflows.def.inactive')}
                            </Badge>
                          </dd>
                          <dt className="text-gray-400 leading-6">{t('workflows.def.col.states')}</dt>
                          <dd className="text-gray-700 leading-6">{def.states.length}</dd>
                          <dt className="text-gray-400 leading-6">{t('workflows.def.col.transitions')}</dt>
                          <dd className="text-gray-700 leading-6">{def.transitions.length}</dd>
                        </dl>
                      </TableCell>
                    </TableRow>
                  )}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
          {data.items.length === 0 && <p className="px-4 py-6 text-sm text-gray-500 text-center">{t('common.no_results')}</p>}
        </Card>
      )}
    </div>
  );
};

export default DefinitionsPage;
