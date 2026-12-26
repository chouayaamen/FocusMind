import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders, type AppProvidersProps } from '../app/providers/AppProviders';
import { AuthProvider } from '../app/providers/AuthProvider';
import { ThemeProvider } from '../app/providers/ThemeProvider';
import { LocalDemoAuthClient } from '../adapters/local-auth-client';
import { ToastProvider } from '../components/ui/toast';
import type { AuthClient } from '../domain/auth';

export type RenderWithRouterOptions = Omit<AppProvidersProps, 'children'> & {
  /** Optional auth client override; defaults to an authenticated local test session. */
  authClient?: AuthClient;
};

export const TEST_USER = {
  id: 'test-user',
  email: 'test@example.com',
  fullName: 'Test User',
  emailConfirmed: true,
  createdAt: '2026-01-01T00:00:00.000Z',
} as const;

function seedTestSession(): void {
  try {
    window.localStorage.setItem('focusmind:demo-auth-session', JSON.stringify(TEST_USER));
  } catch {
    // ignore storage errors in tests
  }
}

export function renderWithRouter(
  ui: ReactElement,
  initialEntries: string[] = ['/'],
  options: RenderWithRouterOptions = {},
) {
  const { authClient, ...providerOptions } = options;
  seedTestSession();
  const client = authClient ?? new LocalDemoAuthClient();
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider>
        <AuthProvider client={client}>
          <ToastProvider>
            <AppProviders {...providerOptions}>{ui}</AppProviders>
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}
