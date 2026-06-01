import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Search, Plus, Bell, Settings, AlertTriangle, Menu, Sun, Moon } from 'lucide-react';
import Sidebar from './Sidebar';
import { useDarkMode } from '../../hooks/useDarkMode';
import { CommandPalette } from '../CommandPalette';

/* ── Error boundary ──────────────────────────────────────────────────────── */
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8"
          style={{ background: 'var(--page-bg)' }}>
          <AlertTriangle size={36} style={{ color: '#B0301F' }} />
          <div className="text-center">
            <p className="font-bold text-[16px]" style={{ color: 'var(--text)' }}>
              Errore di rendering
            </p>
            <pre className="mt-2 text-[12px] text-left p-3 rounded-md max-w-xl overflow-auto"
              style={{ background: 'var(--st-red-bg)', color: 'var(--st-red-tx)' }}>
              {this.state.error.message}
            </pre>
          </div>
          <button
            className="text-sm underline"
            style={{ color: 'var(--brand)' }}
            onClick={() => window.location.reload()}
          >
            Ricarica la pagina
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ── Topbar ──────────────────────────────────────────────────────────────── */
const Topbar: React.FC<{ onToggleMobile: () => void }> = ({ onToggleMobile }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { dark, toggle: toggleDark } = useDarkMode();

  const segments = pathname.split('/').filter(Boolean);
  const crumbs: { label: string; path: string }[] = segments.length === 0
    ? [{ label: t('nav.dashboard'), path: '/' }]
    : segments.map((seg, i) => ({
        label: t(`nav.${seg}`, seg),
        path: '/' + segments.slice(0, i + 1).join('/'),
      }));

  return (
    <header
      className="flex items-center gap-3 shrink-0 px-4 md:px-8 z-20"
      style={{
        height: 'var(--topbar-h)',
        background: 'var(--surface)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      {/* Hamburger — mobile only */}
      <button
        className="md:hidden w-8 h-8 rounded-md grid place-items-center transition-colors"
        style={{ color: 'var(--text-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-subtle)'; }}
        onClick={onToggleMobile}
        aria-label="Apri menu"
      >
        <Menu size={20} />
      </button>

      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-[13px] min-w-0 flex-1 md:flex-none">
        {crumbs.map((c, i) => (
          <React.Fragment key={c.path}>
            {i > 0 && (
              <ChevronRight size={14} style={{ color: 'var(--n60)', flexShrink: 0 }} />
            )}
            <span
              className={i === crumbs.length - 1 ? 'font-semibold truncate' : 'truncate hidden sm:inline'}
              style={{
                color: i === crumbs.length - 1 ? 'var(--text)' : 'var(--text-subtlest)',
              }}
            >
              {c.label}
            </span>
          </React.Fragment>
        ))}
      </nav>

      <div className="flex-1 hidden md:block" />

      {/* Search — hidden on small screens */}
      <div className="topbar-search w-64 max-w-[30vw] hidden md:flex">
        <Search size={14} className="shrink-0" />
        <input placeholder={t('topbar.search', 'Cerca…')} />
      </div>

      {/* Icon buttons */}
      <button
        className="w-8 h-8 rounded-md grid place-items-center transition-colors"
        style={{ color: 'var(--text-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-subtle)'; }}
        title={t('topbar.new', 'Nuovo')}
      >
        <Plus size={18} />
      </button>

      <button
        className="relative w-8 h-8 rounded-md grid place-items-center transition-colors"
        style={{ color: 'var(--text-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-subtle)'; }}
        title={t('topbar.notifications', 'Notifiche')}
      >
        <Bell size={18} />
        <span
          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
          style={{ background: '#E5493A', border: '2px solid var(--surface)' }}
        />
      </button>

      <button
        className="w-8 h-8 rounded-md grid place-items-center transition-colors"
        style={{ color: 'var(--text-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-subtle)'; }}
        onClick={toggleDark}
        title={dark ? t('topbar.light_mode', 'Tema chiaro') : t('topbar.dark_mode', 'Tema scuro')}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <button
        className="w-8 h-8 rounded-md grid place-items-center transition-colors hidden md:grid"
        style={{ color: 'var(--text-subtle)' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'var(--surface-hover)'; e.currentTarget.style.color = 'var(--text)'; }}
        onMouseLeave={e => { e.currentTarget.style.background = ''; e.currentTarget.style.color = 'var(--text-subtle)'; }}
        title={t('topbar.settings', 'Impostazioni')}
      >
        <Settings size={18} />
      </button>
    </header>
  );
};

/* ── AppLayout ───────────────────────────────────────────────────────────── */
const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState<boolean>(() =>
    localStorage.getItem('sidebar-collapsed') === 'true'
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCmdOpen(o => !o);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed(c => {
      const next = !c;
      localStorage.setItem('sidebar-collapsed', String(next));
      return next;
    });
  };

  return (
    <ErrorBoundary>
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <div className="flex h-screen overflow-hidden" style={{ background: 'var(--page-bg)' }}>
        {/* Mobile backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        <Sidebar
          collapsed={collapsed}
          mobileOpen={mobileOpen}
          onToggleCollapsed={toggleCollapsed}
          onCloseMobile={() => setMobileOpen(false)}
          onOpenSearch={() => setCmdOpen(true)}
        />

        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <Topbar onToggleMobile={() => setMobileOpen(o => !o)} />
          <main className="flex-1 overflow-y-auto overflow-x-hidden">
            <div className="px-4 md:px-8 py-6 page-rise">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
};

export default AppLayout;
