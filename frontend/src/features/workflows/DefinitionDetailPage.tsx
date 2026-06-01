import React, { useState } from 'react';
import { CardListSkeleton } from '@/components/ui/TableSkeleton';
import { toast } from 'sonner';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getDefinition, addTransition, deleteTransition, getRegisteredGuards } from './api';
import { StateBadge } from './WorkflowWidget';
import type { WorkflowTransitionCreate } from './types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

const DefinitionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const defId = Number(id);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<WorkflowTransitionCreate>({ from_state: '', to_state: '', name: '', required_permission: '', guard_hook: null, sort_order: 0 });
  const [fromState, setFromState] = useState('_none');
  const [toState, setToState] = useState('_none');

  const { data: guards = [] } = useQuery({
    queryKey: ['workflow-guards'],
    queryFn: getRegisteredGuards,
  });

  const { data: def, isLoading, isError } = useQuery({
    queryKey: ['workflow-definition', defId],
    queryFn: () => getDefinition(defId),
  });

  const addMutation = useMutation({
    mutationFn: (payload: WorkflowTransitionCreate) => addTransition(defId, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-definition', defId] });
      setShowForm(false);
      setForm({ from_state: '', to_state: '', name: '', required_permission: '', sort_order: 0 });
      setFromState('_none');
      setToState('_none');
      toast.success(t('common.toast.created'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  const deleteMutation = useMutation({
    mutationFn: (tid: number) => deleteTransition(defId, tid),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-definition', defId] });
      toast.success(t('common.toast.deleted'));
    },
    onError: () => toast.error(t('common.toast.error')),
  });

  if (isLoading) return <CardListSkeleton />;
  if (isError || !def) return <p className="text-sm text-red-600">{t('workflows.def.not_found')}</p>;

  const stateOptions = def.states.map(s => s.name);

  return (
    <div className="max-w-4xl">
      <div className="mb-6">
        <Link to="/workflows/definitions" className="text-sm text-gray-500 hover:text-gray-700">{t('workflows.def.back')}</Link>
        <h1 className="text-2xl font-bold text-gray-900 mt-2">{def.name}</h1>
        <p className="text-sm font-mono text-gray-500">{def.key}</p>
        {def.description && <p className="mt-1 text-sm text-gray-600">{def.description}</p>}
      </div>

      {/* States */}
      <Card className="mb-4">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t('workflows.def.states_section')} ({def.states.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {def.states.map(s => (
              <div key={s.name} className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-md border border-gray-200">
                <StateBadge state={s} />
                <span className="text-xs font-mono text-gray-500">{s.name}</span>
                {s.is_terminal && <span className="text-xs text-gray-400">(terminale)</span>}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-400">{t('workflows.def.initial_state_label')}: <span className="font-mono">{def.initial_state}</span></p>
        </CardContent>
      </Card>

      {/* Transitions */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{t('workflows.def.transitions_section')} ({def.transitions.length})</CardTitle>
            <Button size="sm" onClick={() => setShowForm(v => !v)}>
              {showForm ? t('common.cancel') : t('workflows.transition.add')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {showForm && (
            <form
              onSubmit={e => {
                e.preventDefault();
                addMutation.mutate({ ...form, from_state: fromState === '_none' ? '' : fromState, to_state: toState === '_none' ? '' : toState, required_permission: form.required_permission || undefined });
              }}
              className="mb-4 p-4 bg-gray-50 rounded-md space-y-3 border border-gray-200"
            >
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="text-xs font-medium text-gray-700 mb-1">{t('workflows.transition.form.from')}</Label>
                  <Select value={fromState} onValueChange={(val) => { setFromState(val ?? '_none'); setForm(f => ({ ...f, from_state: val === '_none' || !val ? '' : val })); }}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      {stateOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs font-medium text-gray-700 mb-1">{t('workflows.transition.form.to')}</Label>
                  <Select value={toState} onValueChange={(val) => { setToState(val ?? '_none'); setForm(f => ({ ...f, to_state: val === '_none' || !val ? '' : val })); }}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">—</SelectItem>
                      {stateOptions.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs font-medium text-gray-700 mb-1">{t('workflows.transition.form.name')}</Label>
                  <Input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-medium text-gray-700 mb-1">{t('workflows.transition.form.permission')}</Label>
                  <Input
                    value={form.required_permission || ''}
                    onChange={e => setForm(f => ({ ...f, required_permission: e.target.value }))}
                    placeholder="es. invoices.approve"
                    className="font-mono"
                  />
                </div>
                <div>
                  <Label className="text-xs font-medium text-gray-700 mb-1">{t('workflows.transition.form.guard_hook')}</Label>
                  <Select
                    value={form.guard_hook ?? '_none'}
                    onValueChange={val => setForm(f => ({ ...f, guard_hook: val === '_none' ? null : val }))}
                  >
                    <SelectTrigger className="w-full font-mono text-sm">
                      <SelectValue placeholder="Nessun guard" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">— nessun guard</SelectItem>
                      {guards.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {guards.length === 0 && (
                    <p className="mt-1 text-xs text-gray-400">Nessun guard registrato nell'app</p>
                  )}
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={addMutation.isPending}>
                  {t('common.save')}
                </Button>
              </div>
            </form>
          )}

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('workflows.col.from')}</TableHead>
                <TableHead>{t('workflows.col.to')}</TableHead>
                <TableHead>{t('workflows.transition.form.name')}</TableHead>
                <TableHead className="hidden sm:table-cell">{t('workflows.transition.form.permission')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('workflows.transition.form.guard_hook')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {def.transitions.map(tr => (
                <TableRow key={tr.id}>
                  <TableCell className="font-mono text-xs text-gray-600">{tr.from_state}</TableCell>
                  <TableCell className="font-mono text-xs text-gray-600">{tr.to_state}</TableCell>
                  <TableCell className="text-gray-800">{tr.name}</TableCell>
                  <TableCell className="hidden sm:table-cell font-mono text-xs text-gray-500">{tr.required_permission || '—'}</TableCell>
                  <TableCell className="hidden md:table-cell font-mono text-xs text-gray-500">{tr.guard_hook || '—'}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700"
                      onClick={() => { if (window.confirm(t('workflows.transition.delete_confirm'))) deleteMutation.mutate(tr.id); }}
                    >
                      {t('common.delete')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {def.transitions.length === 0 && <p className="py-4 text-sm text-gray-500 text-center">{t('common.no_results')}</p>}
        </CardContent>
      </Card>
    </div>
  );
};

export default DefinitionDetailPage;
