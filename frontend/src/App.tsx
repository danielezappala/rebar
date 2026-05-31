import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './features/auth/AuthContext';
import LoginPage from './features/auth/LoginPage';
import ProtectedRoute from './components/layout/ProtectedRoute';
import AppLayout from './components/layout/AppLayout';
import UsersPage from './features/users/UsersPage';
import UserDetailPage from './features/users/UserDetailPage';
import RolesPage from './features/roles/RolesPage';
import RoleDetailPage from './features/roles/RoleDetailPage';
import JobsPage from './features/jobs/JobsPage';
import JobDetailPage from './features/jobs/JobDetailPage';
import AuditPage from './features/audit/AuditPage';
import NotificationsPage from './features/notifications/NotificationsPage';
import SystemPage from './features/system/SystemPage';
import ProfilePage from './features/profile/ProfilePage';
import DefinitionsPage from './features/workflows/DefinitionsPage';
import DefinitionDetailPage from './features/workflows/DefinitionDetailPage';
import InstancesPage from './features/workflows/InstancesPage';
import InstanceDetailPage from './features/workflows/InstanceDetailPage';
import { useTranslation } from 'react-i18next';

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div>
      <h1
        className="text-[23px] font-extrabold tracking-tight leading-tight"
        style={{ color: 'var(--text)' }}
      >
        {t('dashboard.title')}
      </h1>
      <p className="mt-1.5 text-[13.5px]" style={{ color: 'var(--text-subtlest)' }}>
        {t('dashboard.welcome')}
      </p>
    </div>
  );
};

const App: React.FC = () => {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/users" element={<UsersPage />} />
                <Route path="/users/:id" element={<UserDetailPage />} />
                <Route path="/roles" element={<RolesPage />} />
                <Route path="/roles/:id" element={<RoleDetailPage />} />
                <Route path="/jobs" element={<JobsPage />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/audit" element={<AuditPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/system" element={<SystemPage />} />
                <Route path="/workflows/definitions" element={<DefinitionsPage />} />
                <Route path="/workflows/definitions/:id" element={<DefinitionDetailPage />} />
                <Route path="/workflows/instances" element={<InstancesPage />} />
                <Route path="/workflows/instances/:id" element={<InstanceDetailPage />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
};

export default App;
