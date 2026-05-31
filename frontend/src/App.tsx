import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from 'sonner';
import { AuthProvider } from './features/auth/AuthContext';
import LoginPage from './features/auth/LoginPage';
import ForgotPasswordPage from './features/auth/ForgotPasswordPage';
import ResetPasswordPage from './features/auth/ResetPasswordPage';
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
import DashboardPage from './features/dashboard/DashboardPage';

const App: React.FC = () => {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <Toaster position="bottom-right" richColors closeButton />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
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
