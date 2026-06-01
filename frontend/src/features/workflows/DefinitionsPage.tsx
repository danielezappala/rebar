import React, { useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { getDefinitions, createDefinition, deleteDefinition } from './api';
import Badge from '../../components/ui/Badge';
import type { WorkflowStateConfig, WorkflowDefinitionCreate } from './types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/table';

const STATE_COLORS = ['gray', 'blue', 'green', 'red', 'yellow', 'orange'] as const;

const COLOR_DOT: Record<string, string> = {
  gray: 'bg-gray-400', blue: 'bg-blue-500', green: 'bg-green-500',
  red: 'bg-red-500', yellow: 'bg-yellow-400', orange: 'bg-orange-400',
};

const DEFAULT_STATES: WorkflowStateConfig[] = [
  { name: 'draft',     label: 'Bozza',      is_terminal: false, color: 'gray'  },
  { name: 'active',    label: 'Attivo',     is_terminal: false, color: 'blue'  },
  { name: 'completed', label: 'Completato', is_terminal: true,  color: 'green' },
];

/* ── State row editor ────────────────────────────────────────────────────── */
interface StateRowProps {
  state: WorkflowStateConfig;
  onChange: (s: WorkflowStateConfig) => void;
  onRemove: () => void;
  isInitial: boolean;
  onSetInitial: () => void;
}

const StateRow: React.FC<StateRowProps> = ({ state, onChange, onRemove, isInitial, onSetInitial }) => (
  <div className="grid grid-cols-[1fr_1fr_auto_auto_auto] gap-2 items-center py-2 border-b border-gray-100 last:border-0">
    <Input
      value={state.name}
      onChange={e => onChange({ ...state, name: e.target.value.toLowerCase().replace(/\s/g, '_') })}
      placeholder="nome_stato"
      className="font-mono text-sm h-8"
    />
    <Input
      value={state.label}
      onChange={e => onChange({ ...state, label: e.target.value })}
      placeholder="Etichetta"
      className="text-sm h-8"
    />
    <Select value={state.color} onValueChange={v => onChange({ ...state, color: v as WorkflowStateConfig['color'] })}>
      <SelectTrigger className="h-8 w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATE_COLORS.map(c => (
          <SelectItem key={c} value={c}>
            <span className="flex items-center gap-2">
              <span className={cn('w-2.5 h-2.5 rounded-full', COLOR_DOT[c])} />
              {c}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
    <label className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer select-none whitespace-nowrap">
      <input
        type="checkbox"
        checked={state.is_terminal}
        onChange={e => onChange({ ...state, is_terminal: e.target.checked })}
        className="rounded"
      />
      terminale
    </label>
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={onSetInitial}
        title="Imposta come stato iniziale"
        className={cn(
          'text-xs px-1.5 py-0.5 rounded border transition-colors',
          isInitial
            ? 'border-blue-400 bg-blue-50 text-blue-700'
            : 'border-gray-200 text-gray-400 hover:border-blue-300 hover:text-blue-600',
        )}
      >
        {isInitial ? '★ inizio' : '☆'}
      </button>
      <button type="button" onClick={onRemove} className="text-gray-300 hover:text-red-500 p-0.5">
        <Trash2 size={14} />
      </button>
    </div>
  </div>
);

/* ── Main page ───────────────────────────────────────────────────────────── */
const DefinitionsPage: React.FC = () => {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded(prev => {
    const next = new Set(prev); if (next.has(id)) { next.delete(id); } else { next.add(id); } return next;
  });

  const [meta, setMeta] = useState({ key: '', name: '', description: '' });
  const [states, setStates] = useState<WorkflowStateConfig[]>(DEFAULT_STATES);
  const [initialState, setInitialState] = useState('draft');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['workflow-definitions'],
    queryFn: () => getDefinitions(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: WorkflowDefinitionCreate) => createDefinition(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['workflow-definitions'] });
      setShowForm(false);
      setMeta({ key: '', name: '', description: '' });
      setStates(DEFAULT_STATES);
      setInitialState('draft');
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

  const addState = () => {
    setStates(prev => [...prev, { name: '', label: '', is_terminal: false, color: 'gray' }]);
  };

  const updateState = (i: number, s: WorkflowStateConfig) => {
    setStates(prev => prev.map((x, idx) => idx === i ? s : x));
  };

  const removeState = (i: number) => {
    const removed = states[i];
    setStates(prev => prev.filter((_, idx) => idx !== i));
    if (initialState === removed.name) setInitialState('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errors: string[] = [];
    if (!states.length) errors.push('Aggiungi almeno uno stato');
    const names = states.map(s => s.name.trim());
    if (names.some(n => !n)) errors.push('Tutti gli stati devono avere un nome');
    if (new Set(names).size !== names.length) errors.push('I nomi degli stati devono essere univoci');
    if (!initialState || !names.includes(initialState)) errors.push('Seleziona lo stato iniziale');
    if (errors.length) { toast.error(errors[0]); return; }

    createMutation.mutate({
      key: meta.key,
      name: meta.name,
      description: meta.description || undefined,
      states,
      initial_state: initialState,
    });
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
            <CardContent className="p-6 space-y-5">

              {/* Meta */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label className="text-sm font-medium text-gray-700">{t('workflows.def.form.name')}</Label>
                  <Input value={meta.name} onChange={e => setMeta(m => ({ ...m, name: e.target.value }))} required />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium text-gray-700">{t('workflows.def.form.key')}</Label>
                  <Input value={meta.key} onChange={e => setMeta(m => ({ ...m, key: e.target.value }))} required className="font-mono" />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-sm font-medium text-gray-700">{t('workflows.def.form.description')}</Label>
                <Input value={meta.description} onChange={e => setMeta(m => ({ ...m, description: e.target.value }))} />
              </div>

              {/* State builder */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium text-gray-700">{t('workflows.def.form.states')} ({states.length})</Label>
                  <button type="button" onClick={addState} className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800">
                    <Plus size={13} /> {t('workflows.def.form.add_state')}
                  </button>
                </div>

                {/* Column headers */}
                <div className="grid grid-cols-[1fr_1fr_auto_auto_auto] gap-2 mb-1 px-0">
                  <span className="text-xs text-gray-400">nome (slug)</span>
                  <span className="text-xs text-gray-400">etichetta</span>
                  <span className="text-xs text-gray-400 w-28">colore</span>
                  <span className="text-xs text-gray-400 whitespace-nowrap">terminale</span>
                  <span className="text-xs text-gray-400">inizio</span>
                </div>

                <div className="border border-gray-200 rounded-md px-3 bg-gray-50/50">
                  {states.length === 0 && (
                    <p className="py-4 text-sm text-gray-400 text-center">
                      Nessuno stato — clicca "+ Aggiungi stato"
                    </p>
                  )}
                  {states.map((s, i) => (
                    <StateRow
                      key={i}
                      state={s}
                      onChange={updated => updateState(i, updated)}
                      onRemove={() => removeState(i)}
                      isInitial={initialState === s.name}
                      onSetInitial={() => setInitialState(s.name)}
                    />
                  ))}
                </div>

                {!initialState && states.length > 0 && (
                  <p className="mt-1 text-xs text-amber-600">Clicca ☆ su uno stato per impostarlo come iniziale</p>
                )}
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
