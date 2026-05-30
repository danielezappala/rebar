import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../features/auth/AuthContext';
import { usePermission } from '../../hooks/usePermission';

/*
  Atlassian dark navigation colours
  #1D2125  — nav background
  #9FADBC  — inactive item text
  #579DFF  — active item text (B300)
  white/8% — hover background
  white/12%— selected background
  #738496  — section label
*/

interface NavItem {
  path: string;
  label: string;
  permission: string | null;
}

const personalItems: NavItem[] = [
  { path: '/',        label: 'nav.dashboard', permission: null },
  { path: '/profile', label: 'nav.profile',   permission: null },
];

const adminItems: NavItem[] = [
  { path: '/users',                 label: 'nav.users',               permission: 'users.read' },
  { path: '/roles',                 label: 'nav.roles',               permission: 'roles.read' },
  { path: '/jobs',                  label: 'nav.jobs',                permission: 'jobs.read' },
  { path: '/audit',                 label: 'nav.audit',               permission: 'audit.read' },
  { path: '/notifications',         label: 'nav.notifications',       permission: 'notifications.send' },
  { path: '/system',                label: 'nav.system',              permission: 'system.read' },
  { path: '/workflows/definitions', label: 'nav.workflow_definitions', permission: 'workflows.admin' },
  { path: '/workflows/instances',   label: 'nav.workflow_instances',  permission: 'workflows.read' },
];

const NavItem: React.FC<{ item: NavItem; visible: boolean; t: (k: string) => string }> = ({ item, visible, t }) => {
  if (!visible) return null;
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        `flex items-center px-3 py-2 rounded text-sm font-medium transition-colors ${
          isActive
            ? 'bg-white/12 text-[#579DFF]'
            : 'text-[#9FADBC] hover:bg-white/8 hover:text-white'
        }`
      }
    >
      {t(item.label)}
    </NavLink>
  );
};

const Sidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();

  const canSeeUsers         = usePermission('users.read');
  const canSeeRoles         = usePermission('roles.read');
  const canSeeJobs          = usePermission('jobs.read');
  const canSeeAudit         = usePermission('audit.read');
  const canSeeNotifications = usePermission('notifications.send');
  const canSeeSystem        = usePermission('system.read');
  const canSeeWfDefs        = usePermission('workflows.admin');
  const canSeeWfInst        = usePermission('workflows.read');

  const permissionMap: Record<string, boolean> = {
    'users.read':         canSeeUsers,
    'roles.read':         canSeeRoles,
    'jobs.read':          canSeeJobs,
    'audit.read':         canSeeAudit,
    'notifications.send': canSeeNotifications,
    'system.read':        canSeeSystem,
    'workflows.admin':    canSeeWfDefs,
    'workflows.read':     canSeeWfInst,
  };

  const isVisible = (item: NavItem) =>
    item.permission === null || permissionMap[item.permission] === true;

  const hasAdminItems = adminItems.some(isVisible);

  const toggleLang = () => {
    const next = i18n.language === 'it' ? 'en' : 'it';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  const initials = (user?.full_name ?? user?.email ?? '?')[0].toUpperCase();

  return (
    <aside
      className="w-60 flex flex-col h-screen sticky top-0 shrink-0"
      style={{ backgroundColor: '#1D2125' }}
    >
      {/* Logo / App name */}
      <div className="px-4 py-4 border-b border-white/10">
        <span className="text-[15px] font-semibold text-white tracking-tight">
          {t('app.name')}
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto">
        {personalItems.map(item => (
          <NavItem key={item.path} item={item} visible={true} t={t} />
        ))}

        {hasAdminItems && (
          <>
            <div className="pt-4 pb-1 px-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: '#738496' }}>
                {t('nav.section_admin')}
              </p>
            </div>
            {adminItems.map(item => (
              <NavItem key={item.path} item={item} visible={isVisible(item)} t={t} />
            ))}
          </>
        )}
      </nav>

      {/* User footer */}
      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-2.5 mb-2.5">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="w-7 h-7 rounded-full" />
          ) : (
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold text-white"
              style={{ backgroundColor: '#0C66E4' }}>
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate leading-tight">
              {user?.full_name || user?.email}
            </p>
            {user?.full_name && (
              <p className="text-xs truncate leading-tight" style={{ color: '#9FADBC' }}>
                {user.email}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between px-1">
          <button
            onClick={logout}
            className="text-xs transition-colors hover:text-white"
            style={{ color: '#9FADBC' }}
          >
            {t('nav.logout')}
          </button>
          <button
            onClick={toggleLang}
            className="text-xs transition-colors hover:text-white"
            style={{ color: '#738496' }}
          >
            {t('lang.switch')}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
