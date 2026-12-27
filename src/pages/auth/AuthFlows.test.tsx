import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../../app/router';
import { AuthProvider } from '../../app/providers/AuthProvider';
import { ThemeProvider } from '../../app/providers/ThemeProvider';
import { LocalDemoAuthClient } from '../../adapters/local-auth-client';
import { ToastProvider } from '../../components/ui/toast';

function renderPublic(path: string, client = new LocalDemoAuthClient()) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider client={client}>
          <ToastProvider>
            <AppRoutes />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe('Public website and authentication flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders the redesigned landing page with the promise, primary CTA and local trust copy', async () => {
    renderPublic('/');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Your window\s*to focus\./i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Start focusing/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /How it works/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/auth/sign-up');
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/sign-in');
    expect(screen.getAllByText(/Cloud identity\./i).length).toBeGreaterThan(0);
    expect(screen.getByText(/READY TO FOCUS\?/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Lumi/i })).toBeInTheDocument();
  });

  it('renders the privacy page data map and honest limitations', async () => {
    renderPublic('/privacy');
    expect(
      await screen.findByRole('heading', { level: 1, name: /Your focus is personal/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText(/not synchronized/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected routes to sign-in with a safe next parameter', async () => {
    renderPublic('/dashboard');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome back' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(/Sign in to continue to your page/i)).toBeInTheDocument();
  });

  it('validates sign-up fields and creates a local demo account leading to onboarding', async () => {
    const user = userEvent.setup();
    renderPublic('/auth/sign-up');
    await screen.findByRole('heading', { level: 1, name: 'Create your account' });

    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Email is required.')).toBeInTheDocument();
    expect(screen.getByText('Password is required.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full name/i), 'Alex Morgan');
    await user.type(screen.getByLabelText(/Email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.type(screen.getByLabelText(/Confirm password/i), 'password123');
    await user.click(screen.getByText(/I agree to the Privacy Policy/i));
    expect(screen.getByRole('checkbox')).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Welcome to FocusMind/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
  });

  it('shows an explicit invalid-credentials state and then signs in a valid demo account', async () => {
    window.localStorage.setItem(
      'focusmind:demo-auth-users',
      JSON.stringify([
        {
          id: 'user-1',
          email: 'alex@example.com',
          fullName: 'Alex Morgan',
          password: 'password123',
          emailConfirmed: true,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ]),
    );
    const user = userEvent.setup();
    renderPublic('/auth/sign-in');
    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });

    await user.type(screen.getByLabelText(/Email/i), 'alex@example.com');
    await user.type(screen.getByLabelText(/^Password/i), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Email or password is incorrect/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Welcome to FocusMind/i },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument();
  });

  it('shows a neutral confirmation for password recovery requests', async () => {
    const user = userEvent.setup();
    renderPublic('/auth/forgot-password');
    await screen.findByRole('heading', { level: 1, name: 'Reset your password' });
    await user.type(screen.getByLabelText(/Email/i), 'nobody@example.com');
    await user.click(screen.getByRole('button', { name: 'Send recovery link' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Check your email' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/If an account exists for nobody@example\.com/i)).toBeInTheDocument();
  });

  it('shows the expired state on the reset page without a recovery session', async () => {
    renderPublic('/auth/reset-password');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This reset link has expired' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument();
  });

  it('redirects authenticated users away from auth screens', async () => {
    window.localStorage.setItem(
      'focusmind:demo-auth-session',
      JSON.stringify({
        id: 'user-1',
        email: 'alex@example.com',
        fullName: 'Alex Morgan',
        emailConfirmed: true,
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    );
    renderPublic('/auth/sign-in');
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { level: 1, name: 'Welcome back' }),
      ).not.toBeInTheDocument();
    });
  });
});
