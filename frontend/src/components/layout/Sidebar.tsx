import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, User, Users, ShieldCheck, Zap,
  History, Bell, Settings, Layers, Activity,
  Search, ChevronDown, LogOut, Languages,
  ChevronLeft, ChevronRight, X,
} from 'lucide-react';
import { useAuth } from '../../features/auth/AuthContext';
import { usePermission } from '../../hooks/usePermission';
import { cn } from '@/lib/utils';

export interface SidebarProps {
  collapsed: boolean;
  onOpenSearch?: () => void;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
}

/* ── Logo mark ───────────────────────────────────────────────────────────── */
function LogoMark({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} fill="none">
      {/* Palo sinistro */}
      <rect x="3" y="2" width="3.5" height="28" rx="1.75" fill="white"/>
      {/* Palo destro */}
      <rect x="25.5" y="2" width="3.5" height="28" rx="1.75" fill="white"/>
      {/* Traversa alta */}
      <rect x="3" y="3.5" width="26" height="3" rx="1.5" fill="white"/>
      {/* Traversa centrale */}
      <rect x="3" y="14.5" width="26" height="3" rx="1.5" fill="white"/>
      {/* Traversa bassa */}
      <rect x="3" y="25.5" width="26" height="3" rx="1.5" fill="white"/>
      {/* Diagonale */}
      <line x1="6.5" y1="6.5" x2="25.5" y2="14.5" stroke="rgba(255,255,255,0.6)" strokeWidth="2" strokeLinecap="round"/>
      {/* Pianale */}
      <rect x="6.5" y="14.5" width="19" height="2" rx="1" fill="rgba(255,255,255,0.4)"/>
    </svg>
  );
}

/* ── Nav item type ───────────────────────────────────────────────────────── */
interface NavItemDef {
  path: string;
  labelKey: string;
  permission: string | null;
  icon: React.ReactNode;
}

/* ── Nav definitions ─────────────────────────────────────────────────────── */
const personalItems: NavItemDef[] = [
  { path: '/',        labelKey: 'nav.dashboard', permission: null, icon: <LayoutDashboard size={18} /> },
  { path: '/profile', labelKey: 'nav.profile',   permission: null, icon: <User size={18} /> },
];

const adminItems: NavItemDef[] = [
  { path: '/users',                 labelKey: 'nav.users',                permission: 'users.read',         icon: <Users size={18} /> },
  { path: '/roles',                 labelKey: 'nav.roles',                permission: 'roles.read',         icon: <ShieldCheck size={18} /> },
  { path: '/jobs',                  labelKey: 'nav.jobs',                 permission: 'jobs.read',          icon: <Zap size={18} /> },
  { path: '/audit',                 labelKey: 'nav.audit',                permission: 'audit.read',         icon: <History size={18} /> },
  { path: '/notifications',         labelKey: 'nav.notifications',        permission: 'notifications.send', icon: <Bell size={18} /> },
  { path: '/system',                labelKey: 'nav.system',               permission: 'system.read',        icon: <Settings size={18} /> },
  { path: '/workflows/definitions', labelKey: 'nav.workflow_definitions', permission: 'workflows.admin',    icon: <Layers size={18} /> },
  { path: '/workflows/instances',   labelKey: 'nav.workflow_instances',   permission: 'workflows.read',     icon: <Activity size={18} /> },
];

/* ── Single nav link ─────────────────────────────────────────────────────── */
const NavItem: React.FC<{
  item: NavItemDef;
  t: (k: string) => string;
  collapsed: boolean;
  onClick?: () => void;
}> = ({ item, t, collapsed, onClick }) => (
  <NavLink
    to={item.path}
    end={item.path === '/'}
    onClick={onClick}
    title={t(item.labelKey)}
    className={({ isActive }) =>
      cn(
        'relative flex items-center gap-2.5 px-2.5 py-2 rounded-md',
        'text-[13.5px] font-medium transition-colors duration-100',
        collapsed && 'md:justify-center md:px-0 md:gap-0',
        isActive
          ? 'bg-ink-3 text-white font-semibold'
          : 'text-ink-tx hover:bg-ink-2 hover:text-white',
      )
    }
    style={{ marginBottom: 1 }}
  >
    {({ isActive }) => (
      <>
        {isActive && (
          <span
            className={cn(
              'absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-sm',
              collapsed && 'md:hidden',
            )}
            style={{ background: 'var(--brand-hover)' }}
          />
        )}
        <span
          className="flex-none opacity-85"
          style={{ color: isActive ? '#C6B4F5' : undefined }}
        >
          {item.icon}
        </span>
        <span className={cn('overflow-hidden whitespace-nowrap', collapsed && 'md:hidden')}>
          {t(item.labelKey)}
        </span>
      </>
    )}
  </NavLink>
);

/* ── Sidebar ─────────────────────────────────────────────────────────────── */
const Sidebar: React.FC<SidebarProps> = ({ collapsed, mobileOpen, onToggleCollapsed, onCloseMobile, onOpenSearch }) => {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  useLocation();

  const canSeeUsers         = usePermission('users.read');
  const canSeeRoles         = usePermission('roles.read');
  const canSeeJobs          = usePermission('jobs.read');
  const canSeeAudit         = usePermission('audit.read');
  const canSeeNotifications = usePermission('notifications.send');
  const canSeeSystem        = usePermission('system.read');
  const canSeeWfDefs        = usePermission('workflows.admin');
  const canSeeWfInst        = usePermission('workflows.read');

  const permMap: Record<string, boolean> = {
    'users.read':         canSeeUsers,
    'roles.read':         canSeeRoles,
    'jobs.read':          canSeeJobs,
    'audit.read':         canSeeAudit,
    'notifications.send': canSeeNotifications,
    'system.read':        canSeeSystem,
    'workflows.admin':    canSeeWfDefs,
    'workflows.read':     canSeeWfInst,
  };

  const isVisible = (item: NavItemDef) =>
    item.permission === null || permMap[item.permission] === true;

  const visibleAdmin = adminItems.filter(isVisible);

  const toggleLang = () => {
    const next = i18n.language === 'it' ? 'en' : 'it';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  const initials = (user?.full_name ?? user?.email ?? '?')
    .split(' ')
    .map((w: string) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <aside
      className={cn(
        'flex flex-col h-screen z-50 shrink-0 overflow-hidden',
        'fixed left-0 top-0 md:sticky md:top-0',
        'w-[248px]',
        collapsed ? 'md:w-[52px]' : 'md:w-[248px]',
        mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
        'transition-[width,transform] duration-200 ease-[cubic-bezier(.25,0,0,1)]',
      )}
      style={{
        background: 'var(--ink)',
        borderRight: '1px solid var(--ink-line)',
      }}
    >
      {/* ── Brand ── */}
      <div
        className={cn(
          'flex items-center gap-2.5 px-4 py-4 shrink-0',
          collapsed && 'md:justify-center md:px-2',
        )}
        style={{ borderBottom: '1px solid var(--ink-line)' }}
      >
        <span
          className="flex-none w-8 h-8 rounded-[9px] grid place-items-center shrink-0"
          style={{
            background: 'linear-gradient(150deg, var(--brand-hover), var(--brand-bold))',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25), 0 2px 8px rgba(94,43,214,.45)',
          }}
        >
          <LogoMark size={18} />
        </span>

        <div className={cn('min-w-0 flex-1', collapsed && 'md:hidden')}>
          <div className="text-[15px] font-extrabold text-white leading-none tracking-tight truncate">
            {t('app.name')}
          </div>
          <div
            className="text-[10px] font-semibold uppercase tracking-[.14em] mt-0.5"
            style={{ color: 'var(--ink-tx-dim)' }}
          >
            {t('app.tagline', 'Gestionale')}
          </div>
        </div>

        {/* Close button — mobile only */}
        <button
          className="md:hidden flex-none w-7 h-7 rounded-md grid place-items-center transition-colors hover:bg-ink-2"
          style={{ color: 'var(--ink-tx-dim)' }}
          onClick={onCloseMobile}
          aria-label="Chiudi menu"
        >
          <X size={16} />
        </button>
      </div>

      {/* ── Search hint ── */}
      <div className={cn('px-3 pt-3 shrink-0', collapsed && 'md:px-2')}>
        <div
          onClick={onOpenSearch}
          className={cn(
            'flex items-center gap-2 rounded-md text-[13px] transition-colors',
            onOpenSearch ? 'cursor-pointer' : 'cursor-default',
            collapsed ? 'md:justify-center md:px-1.5 md:py-1.5 px-2.5 py-1.5' : 'px-2.5 py-1.5',
          )}
          style={{
            background: 'var(--ink-2)',
            border: '1px solid var(--ink-line)',
            color: 'var(--ink-tx-dim)',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--ink-3)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'var(--ink-2)')}
        >
          <Search size={14} className="shrink-0" />
          <span className={cn('flex-1 truncate', collapsed && 'md:hidden')}>
            {t('nav.search', 'Cerca…')}
          </span>
          <kbd
            className={cn(
              'text-[10px] rounded px-1.5 py-px font-mono shrink-0',
              collapsed && 'md:hidden',
            )}
            style={{
              background: 'var(--ink-3)',
              border: '1px solid var(--ink-line)',
              color: 'var(--ink-tx-dim)',
            }}
          >
            ⌘K
          </kbd>
        </div>
      </div>

      {/* ── Nav ── */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto space-y-px">
        {personalItems.map(item => (
          <NavItem key={item.path} item={item} t={t} collapsed={collapsed} onClick={onCloseMobile} />
        ))}

        {visibleAdmin.length > 0 && (
          <>
            <div
              className={cn(
                'pt-4 pb-1.5 px-2.5',
                'text-[10.5px] font-bold uppercase tracking-[.12em]',
                collapsed && 'md:hidden',
              )}
              style={{ color: 'var(--ink-tx-dim)' }}
            >
              {t('nav.section_admin', 'Gestione')}
            </div>
            {/* Separator shown only when collapsed on desktop */}
            <div
              className={cn('my-2 mx-1', collapsed ? 'md:block hidden' : 'hidden')}
              style={{ borderTop: '1px solid var(--ink-line)' }}
            />
            {visibleAdmin.map(item => (
              <NavItem key={item.path} item={item} t={t} collapsed={collapsed} onClick={onCloseMobile} />
            ))}
          </>
        )}
      </nav>

      {/* ── Collapse toggle — desktop only ── */}
      <div className="hidden md:flex px-2 pb-1 shrink-0">
        <button
          onClick={onToggleCollapsed}
          className={cn(
            'flex items-center gap-2 py-1.5 rounded-md w-full transition-colors',
            collapsed ? 'justify-center px-1.5' : 'px-2.5',
          )}
          style={{ color: 'var(--ink-tx-dim)' }}
          onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
          onMouseLeave={e => (e.currentTarget.style.color = 'var(--ink-tx-dim)')}
          title={collapsed ? t('nav.expand', 'Espandi') : t('nav.collapse', 'Comprimi')}
        >
          {collapsed
            ? <ChevronRight size={15} />
            : <>
                <ChevronLeft size={15} />
                <span className="text-[12px]">{t('nav.collapse', 'Comprimi')}</span>
              </>
          }
        </button>
      </div>

      {/* ── Footer ── */}
      <div
        className={cn('shrink-0 px-3 py-3', collapsed && 'md:px-2')}
        style={{ borderTop: '1px solid var(--ink-line)' }}
      >
        <div className={cn('flex items-center gap-2.5', collapsed && 'md:justify-center')}>
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="w-7 h-7 rounded-full flex-none" />
          ) : (
            <span
              className="w-7 h-7 rounded-full grid place-items-center text-[11px] font-bold text-white flex-none shrink-0"
              style={{ background: 'var(--brand)' }}
            >
              {initials}
            </span>
          )}
          <div className={cn('min-w-0 flex-1', collapsed && 'md:hidden')}>
            <p className="text-[13px] font-semibold text-white truncate leading-tight">
              {user?.full_name || user?.email}
            </p>
            {user?.full_name && (
              <p className="text-[11px] truncate leading-tight" style={{ color: 'var(--ink-tx-dim)' }}>
                {user.email}
              </p>
            )}
          </div>
          <ChevronDown
            size={15}
            style={{ color: 'var(--ink-tx-dim)' }}
            className={cn('flex-none', collapsed && 'md:hidden')}
          />
        </div>

        <div className={cn('flex items-center justify-between mt-2 px-0.5', collapsed && 'md:hidden')}>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 text-[12px] transition-colors hover:text-white"
            style={{ color: 'var(--ink-tx-dim)' }}
          >
            <LogOut size={13} />
            {t('nav.logout')}
          </button>
          <button
            onClick={toggleLang}
            className="flex items-center gap-1.5 text-[12px] transition-colors hover:text-white"
            style={{ color: 'var(--ink-tx-dim)' }}
          >
            <Languages size={13} />
            {t('lang.switch')}
          </button>
        </div>

        <div className={cn('mt-2 px-0.5', collapsed && 'md:hidden')}>
          <span className="text-[10px] font-mono" style={{ color: 'var(--ink-tx-dim)' }}>
            v{__APP_VERSION__}
          </span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
