import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AuthLayout } from '../../app/layout/AuthLayout';
import { useAuth } from '../../app/providers/auth-context';
import { Button } from '../../components/ui/button';
import { isAuthError } from '../../domain/auth';
import { authErrorMessage } from '../../i18n/auth';
import { isOnboardingComplete } from '../../lib/onboarding';
import { readNextParam } from '../../lib/safe-redirect';

type CallbackState = { phase: 'processing' } | { phase: 'error'; message: string };

export default function AuthCallbackPage() {
  const { client, refresh, kind } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<CallbackState>({ phase: 'processing' });
  const startedRef = useRef(false);

  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = readNextParam(searchParams.toString());

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    let cancelled = false;

    const run = async () => {
      try {
        if (kind === 'local-demo') {
          const user = await client.getSession();
          if (!user) {
            throw new Error('invalid-link');
          }
          if (type === 'recovery') {
            navigate('/auth/reset-password', { replace: true });
            return;
          }
          if (!cancelled)
            navigate(isOnboardingComplete(user.id) ? '/dashboard' : '/onboarding', {
              replace: true,
            });
          return;
        }
        const result = await client.exchangeCodeForSession({ code, tokenHash, type });
        await refresh();
        if (cancelled) return;
        if (result.recovery || type === 'recovery') {
          navigate('/auth/reset-password', { replace: true });
        } else if (next) {
          navigate(next, { replace: true });
        } else {
          navigate(isOnboardingComplete(result.user.id) ? '/dashboard' : '/onboarding', {
            replace: true,
          });
        }
      } catch (error) {
        if (cancelled) return;
        setState({
          phase: 'error',
          message: isAuthError(error)
            ? authErrorMessage(error.code)
            : authErrorMessage('AUTH_INVALID_LINK'),
        });
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [client, code, tokenHash, type, next, kind, navigate, refresh]);

  if (state.phase === 'error') {
    return (
      <AuthLayout
        title="This link didn't work"
        subtitle={state.message}
        demoNotice={kind === 'local-demo'}
        footer={
          <Link
            to="/auth/sign-in"
            className="font-medium text-[var(--primary-text)] hover:underline"
          >
            Back to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--warning-soft)] text-[var(--warning-text)]">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
            Verification and recovery links are single-use and expire after a short time. Request a
            fresh one to continue.
          </p>
          <div className="mt-5 flex w-full flex-col gap-2">
            <Link
              to="/auth/forgot-password"
              className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
            >
              Request a new link
            </Link>
            <Button variant="ghost" onClick={() => navigate('/auth/sign-in', { replace: true })}>
              Back to sign in
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Signing you in…"
      subtitle="Verifying your link with the authentication service."
      demoNotice={kind === 'local-demo'}
    >
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center gap-3 py-10 text-sm text-[var(--text-muted)]"
      >
        <span
          className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--primary)]"
          aria-hidden="true"
        />
        Completing sign-in…
      </div>
    </AuthLayout>
  );
}
