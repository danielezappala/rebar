import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../features/auth/AuthContext';
import { usePermission } from '../../hooks/usePermission';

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
  { path: '/users',                   label: 'nav.users',               permission: 'users.read' },
  { path: '/roles',                   label: 'nav.roles',               permission: 'roles.read' },
  { path: '/jobs',                    label: 'nav.jobs',                permission: 'jobs.read' },
  { path: '/audit',                   label: 'nav.audit',               permission: 'audit.read' },
  { path: '/notifications',           label: 'nav.notifications',       permission: 'notifications.send' },
  { path: '/system',                  label: 'nav.system',              permission: 'system.read' },
  { path: '/workflows/definitions',   label: 'nav.workflow_definitions', permission: 'workflows.admin' },
  { path: '/workflows/instances',     label: 'nav.workflow_instances',  permission: 'workflows.read' },
];

const NavItem: React.FC<{ item: NavItem; visible: boolean; t: (k: string) => string }> = ({ item, visible, t }) => {
  if (!visible) return null;
  return (
    <NavLink
      to={item.path}
      end={item.path === '/'}
      className={({ isActive }) =>
        `flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
          isActive ? 'bg-gray-700 text-white' : 'text-gray-300 hover:bg-gray-800 hover:text-white'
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
    'users.read':        canSeeUsers,
    'roles.read':        canSeeRoles,
    'jobs.read':         canSeeJobs,
    'audit.read':        canSeeAudit,
    'notifications.send': canSeeNotifications,
    'system.read':       canSeeSystem,
    'workflows.admin':   canSeeWfDefs,
    'workflows.read':    canSeeWfInst,
  };

  const isVisible = (item: NavItem) =>
    item.permission === null || permissionMap[item.permission] === true;

  const hasAdminItems = adminItems.some(isVisible);

  const toggleLang = () => {
    const next = i18n.language === 'it' ? 'en' : 'it';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
  };

  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col h-screen sticky top-0">
      <div className="px-6 py-5 border-b border-gray-700">
        <span className="text-lg font-semibold tracking-tight">{t('app.name')}</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {/* Area personale */}
        {personalItems.map(item => (
          <NavItem key={item.path} item={item} visible={true} t={t} />
        ))}

        {/* Sezione amministrazione */}
        {hasAdminItems && (
          <>
            <div className="pt-4 pb-1 px-3">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {t('nav.section_admin')}
              </p>
            </div>
            {adminItems.map(item => (
              <NavItem key={item.path} item={item} visible={isVisible(item)} t={t} />
            ))}
          </>
        )}
      </nav>

      <div className="px-4 py-4 border-t border-gray-700">
        <div className="flex items-center gap-3 mb-3">
          {user?.avatar_url ? (
            <img src={user.avatar_url} alt="" className="w-8 h-8 rounded-full" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-sm font-medium">
              {user?.email?.[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user?.full_name || user?.email}</p>
            <p className="text-xs text-gray-400 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="w-full text-left text-sm text-gray-400 hover:text-white transition-colors px-1"
        >
          {t('nav.logout')}
        </button>
        <button
          onClick={toggleLang}
          className="mt-2 w-full text-left text-xs text-gray-500 hover:text-gray-300 transition-colors px-1"
        >
          {t('lang.switch')}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
