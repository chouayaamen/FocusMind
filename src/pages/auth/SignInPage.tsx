import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../../app/layout/AuthLayout';
import { useAuth } from '../../app/providers/auth-context';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Input, PasswordInput } from '../../components/ui/form';
import { isAuthError, type AuthErrorCode } from '../../domain/auth';
import { authErrorMessage, validateEmail } from '../../i18n/auth';
import { isOnboardingComplete } from '../../lib/onboarding';
import { readNextParam } from '../../lib/safe-redirect';

export default function SignInPage() {
  const { signIn, resendVerification, kind, status, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = readNextParam(searchParams.toString());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string | null;
    password?: string | null;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const destinationFor = (userId: string, emailConfirmed: boolean) => {
    if (!emailConfirmed) return '/onboarding';
    if (next) return next;
    return isOnboardingComplete(userId) ? '/dashboard' : '/onboarding';
  };

  useEffect(() => {
    if (status === 'authenticated' && user) {
      navigate(destinationFor(user.id, user.emailConfirmed), { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, user]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setUnverifiedEmail(null);
    setNotice(null);
    const errors = {
      email: validateEmail(email),
      password: !password ? 'Password is required.' : null,
    };
    setFieldErrors(errors);
    if (errors.email || errors.password) return;
    setSubmitting(true);
    try {
      const signedIn = await signIn(email, password);
      navigate(destinationFor(signedIn.id, true), { replace: true });
    } catch (error) {
      if (isAuthError(error) && error.code === 'AUTH_EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(email.trim());
        setFormError(authErrorMessage(error.code));
      } else if (isAuthError(error)) {
        setFormError(authErrorMessage(error.code));
        if (error.code === 'AUTH_INVALID_CREDENTIALS') setPassword('');
      } else {
        setFormError(authErrorMessage('AUTH_UNKNOWN'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onResend = async () => {
    if (!unverifiedEmail || resending) return;
    setResending(true);
    try {
      await resendVerification(
        unverifiedEmail,
        `${window.location.origin}/auth/callback?type=signup`,
      );
      setNotice('Verification email sent. Check your inbox and spam folder.');
    } catch (error) {
      const code: AuthErrorCode = isAuthError(error) ? error.code : 'AUTH_RATE_LIMITED';
      setNotice(authErrorMessage(code));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue your focus journey."
      demoNotice={kind === 'local-demo'}
      footer={
        <span>
          New to FocusMind?{' '}
          <Link
            to="/auth/sign-up"
            className="font-medium text-[var(--primary-text)] hover:underline"
          >
            Create account
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {next ? (
          <Alert variant="info" role="status">
            Sign in to continue to your page.
          </Alert>
        ) : null}
        {formError ? (
          <Alert variant="error" role="alert">
            <p>{formError}</p>
            {unverifiedEmail ? (
              <div className="mt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void onResend()}
                  disabled={resending}
                >
                  {resending ? 'Sending…' : 'Resend verification email'}
                </Button>
              </div>
            ) : null}
          </Alert>
        ) : null}
        {notice ? (
          <Alert variant="info" role="status">
            {notice}
          </Alert>
        ) : null}
        <Input
          id="signin-email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldErrors.email}
          placeholder="alex@example.com"
        />
        <div>
          <PasswordInput
            id="signin-password"
            label="Password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldErrors.password}
          />
          <div className="mt-1.5 text-right">
            <Link
              to="/auth/forgot-password"
              className="text-sm font-medium text-[var(--primary-text)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </AuthLayout>
  );
}
