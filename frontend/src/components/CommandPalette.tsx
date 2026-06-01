import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, User, Users, ShieldCheck, Zap,
  History, Bell, Settings, Layers, Activity, Search,
} from 'lucide-react';
import { usePermission } from '../hooks/usePermission';
import { cn } from '@/lib/utils';

interface Command {
  id: string;
  label: string;
  path: string;
  icon: React.ReactNode;
  permission?: string;
  keywords?: string;
}

const ALL_COMMANDS: Command[] = [
  { id: 'dashboard',    label: 'nav.dashboard',            path: '/',                        icon: <LayoutDashboard size={16} /> },
  { id: 'profile',      label: 'nav.profile',              path: '/profile',                 icon: <User size={16} /> },
  { id: 'users',        label: 'nav.users',                path: '/users',                   icon: <Users size={16} />,       permission: 'users.read' },
  { id: 'roles',        label: 'nav.roles',                path: '/roles',                   icon: <ShieldCheck size={16} />, permission: 'roles.read' },
  { id: 'jobs',         label: 'nav.jobs',                 path: '/jobs',                    icon: <Zap size={16} />,         permission: 'jobs.read' },
  { id: 'audit',        label: 'nav.audit',                path: '/audit',                   icon: <History size={16} />,     permission: 'audit.read' },
  { id: 'notifications',label: 'nav.notifications',        path: '/notifications',           icon: <Bell size={16} />,        permission: 'notifications.send' },
  { id: 'system',       label: 'nav.system',               path: '/system',                  icon: <Settings size={16} />,    permission: 'system.read' },
  { id: 'wf-defs',      label: 'nav.workflow_definitions', path: '/workflows/definitions',   icon: <Layers size={16} />,      permission: 'workflows.admin' },
  { id: 'wf-inst',      label: 'nav.workflow_instances',   path: '/workflows/instances',     icon: <Activity size={16} />,    permission: 'workflows.read' },
];

interface Props {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<Props> = ({ open, onClose }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const canReadUsers         = usePermission('users.read');
  const canReadRoles         = usePermission('roles.read');
  const canReadJobs          = usePermission('jobs.read');
  const canReadAudit         = usePermission('audit.read');
  const canSendNotifications = usePermission('notifications.send');
  const canReadSystem        = usePermission('system.read');
  const canAdminWorkflows    = usePermission('workflows.admin');
  const canReadWorkflows     = usePermission('workflows.read');

  const filtered = useMemo(() => {
    const permissions: Record<string, boolean> = {
      'users.read':         canReadUsers,
      'roles.read':         canReadRoles,
      'jobs.read':          canReadJobs,
      'audit.read':         canReadAudit,
      'notifications.send': canSendNotifications,
      'system.read':        canReadSystem,
      'workflows.admin':    canAdminWorkflows,
      'workflows.read':     canReadWorkflows,
    };
    const q = query.toLowerCase();
    return ALL_COMMANDS.filter(cmd => {
      if (cmd.permission && !permissions[cmd.permission]) return false;
      const label = t(cmd.label).toLowerCase();
      return !q || label.includes(q) || cmd.id.includes(q) || (cmd.keywords ?? '').includes(q);
    });
  }, [query, t, canReadUsers, canReadRoles, canReadJobs, canReadAudit, canSendNotifications, canReadSystem, canAdminWorkflows, canReadWorkflows]);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery('');
      setSelected(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setSelected(0); }, [filtered.length]);

  useEffect(() => {
    const el = listRef.current?.children[selected] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const exec = (path: string) => {
    navigate(path);
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSelected(s => Math.min(s + 1, filtered.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setSelected(s => Math.max(s - 1, 0)); }
    if (e.key === 'Enter' && filtered[selected]) exec(filtered[selected].path);
    if (e.key === 'Escape') onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[15vh]"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" />

      {/* Panel */}
      <div
        className="relative w-full max-w-lg mx-4 rounded-xl shadow-2xl overflow-hidden"
        style={{ background: 'var(--surface)', border: '1px solid var(--border-color)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: '1px solid var(--border-color)' }}>
          <Search size={16} style={{ color: 'var(--text-subtlest)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={onKey}
            placeholder={t('cmd.placeholder', 'Cerca una pagina…')}
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--text)' }}
          />
          <kbd
            className="text-[10px] px-1.5 py-0.5 rounded font-mono shrink-0"
            style={{ background: 'var(--surface-sunken)', border: '1px solid var(--border-color)', color: 'var(--text-subtlest)' }}
          >
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-sm text-center" style={{ color: 'var(--text-subtlest)' }}>
              {t('cmd.no_results', 'Nessun risultato')}
            </p>
          ) : (
            filtered.map((cmd, i) => (
              <button
                key={cmd.id}
                onClick={() => exec(cmd.path)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors',
                  i === selected ? 'bg-[var(--surface-hover)]' : 'hover:bg-[var(--surface-hover)]',
                )}
                style={{ color: 'var(--text)' }}
                onMouseEnter={() => setSelected(i)}
              >
                <span style={{ color: 'var(--text-subtlest)', flexShrink: 0 }}>{cmd.icon}</span>
                <span className="flex-1">{t(cmd.label)}</span>
                <kbd
                  className="text-[10px] px-1.5 py-0.5 rounded font-mono opacity-0 group-hover:opacity-100"
                  style={{ background: 'var(--surface-sunken)', border: '1px solid var(--border-color)', color: 'var(--text-subtlest)' }}
                >
                  ↵
                </kbd>
              </button>
            ))
          )}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2 flex gap-4 text-[11px]" style={{ borderTop: '1px solid var(--border-color)', color: 'var(--text-subtlest)' }}>
          <span><kbd className="font-mono">↑↓</kbd> naviga</span>
          <span><kbd className="font-mono">↵</kbd> apri</span>
          <span><kbd className="font-mono">ESC</kbd> chiudi</span>
        </div>
      </div>
    </div>
  );
};
