import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    loginWithOIDC: vi.fn(),
    loginWithEmail: vi.fn(),
    logout: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import LoginPage from '../features/auth/LoginPage';

describe('LoginPage', () => {
  it('renders without crashing', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
  });

  it('shows the SSO login button', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/sign in with your account/i)).toBeInTheDocument();
  });
});
