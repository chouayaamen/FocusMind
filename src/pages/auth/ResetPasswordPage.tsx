import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { AuthLayout } from '../../app/layout/AuthLayout';
import { useAuth } from '../../app/providers/auth-context';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { PasswordInput } from '../../components/ui/form';
import { isAuthError } from '../../domain/auth';
import { authErrorMessage, validateNewPassword } from '../../i18n/auth';

export default function ResetPasswordPage() {
  const { updatePassword, status, kind } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ password?: string | null; confirm?: string | null }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const next = {
      password: validateNewPassword(password),
      confirm: !confirm
        ? 'Confirm your new password.'
        : confirm !== password
          ? 'Passwords do not match.'
          : null,
    };
    setErrors(next);
    if (next.password || next.confirm) return;
    setSubmitting(true);
    try {
      await updatePassword(password);
      setDone(true);
    } catch (error) {
      if (isAuthError(error) && error.code === 'AUTH_SESSION_EXPIRED') {
        setFormError(authErrorMessage('AUTH_SESSION_EXPIRED'));
      } else if (isAuthError(error)) {
        setFormError(authErrorMessage(error.code));
      } else {
        setFormError(authErrorMessage('AUTH_UNKNOWN'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <AuthLayout title="Checking your reset link…" demoNotice={kind === 'local-demo'}>
        <div
          role="status"
          className="flex items-center justify-center py-8 text-sm text-[var(--text-muted)]"
        >
          <span
            className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--primary)]"
            aria-hidden="true"
          />
          Verifying your session…
        </div>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout
        title="Password updated"
        subtitle="You can now continue with your new password."
        demoNotice={kind === 'local-demo'}
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success-text)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
            Your password has been changed successfully.
          </p>
          <div className="mt-5 flex w-full flex-col gap-2">
            <Button
              size="lg"
              onClick={() =>
                navigate(status === 'authenticated' ? '/dashboard' : '/auth/sign-in', {
                  replace: true,
                })
              }
            >
              {status === 'authenticated' ? 'Continue to FocusMind' : 'Continue to sign in'}
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  if (status !== 'authenticated') {
    return (
      <AuthLayout
        title="This reset link has expired"
        subtitle="Reset links are single-use and expire after a short time. Request a new one to continue."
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
        <div className="flex flex-col gap-2">
          <Link
            to="/auth/forgot-password"
            className="inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)]"
          >
            Request a new link
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Make it strong and unique to FocusMind."
      demoNotice={kind === 'local-demo'}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError ? (
          <Alert variant="error" role="alert">
            {formError}
          </Alert>
        ) : null}
        <PasswordInput
          id="reset-password"
          label="New password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="Use at least 8 characters."
        />
        <PasswordInput
          id="reset-confirm"
          label="Confirm new password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? 'Updating password…' : 'Update password'}
        </Button>
      </form>
    </AuthLayout>
  );
}
