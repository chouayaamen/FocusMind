import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthLayout } from '../../app/layout/AuthLayout';
import { useAuth } from '../../app/providers/auth-context';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Checkbox, Input, PasswordInput } from '../../components/ui/form';
import { isAuthError } from '../../domain/auth';
import {
  authErrorMessage,
  validateEmail,
  validateFullName,
  validateNewPassword,
  validatePseudo,
} from '../../i18n/auth';
import { isOnboardingComplete } from '../../lib/onboarding';

interface FieldErrors {
  fullName?: string | null;
  pseudo?: string | null;
  email?: string | null;
  password?: string | null;
  confirmPassword?: string | null;
  terms?: string | null;
}

export default function SignUpPage() {
  const { signUp, resendVerification, kind, status } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated' && !verifyEmail) {
      navigate('/dashboard', { replace: true });
    }
  }, [status, verifyEmail, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(
      () => setResendCooldown((value) => Math.max(0, value - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const validate = (): boolean => {
    const next: FieldErrors = {
      fullName: validateFullName(fullName),
      pseudo: validatePseudo(pseudo),
      email: validateEmail(email),
      password: validateNewPassword(password),
      confirmPassword: !confirmPassword
        ? 'Confirm your password.'
        : confirmPassword !== password
          ? 'Passwords do not match.'
          : null,
      terms: terms ? null : 'Please accept the Privacy Policy to continue.',
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const result = await signUp({
        fullName,
        pseudo: pseudo.trim() || undefined,
        email,
        password,
        emailRedirectTo: `${window.location.origin}/auth/callback?type=signup`,
      });
      if (result.needsEmailConfirmation) {
        setVerifyEmail(email.trim());
        setResendCooldown(45);
      } else {
        const user = result.user;
        navigate(user && isOnboardingComplete(user.id) ? '/dashboard' : '/onboarding', {
          replace: true,
        });
      }
    } catch (error) {
      if (isAuthError(error) && error.code === 'AUTH_EMAIL_EXISTS') {
        setFormError(authErrorMessage(error.code));
      } else if (isAuthError(error)) {
        setFormError(authErrorMessage(error.code));
      } else {
        setFormError(authErrorMessage('AUTH_UNKNOWN'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onResend = async () => {
    if (!verifyEmail || resendCooldown > 0) return;
    setResendStatus(null);
    try {
      await resendVerification(verifyEmail, `${window.location.origin}/auth/callback?type=signup`);
      setResendCooldown(45);
      setResendStatus('Verification email sent again. Check your inbox and spam folder.');
    } catch (error) {
      setResendStatus(
        isAuthError(error) ? authErrorMessage(error.code) : authErrorMessage('AUTH_UNKNOWN'),
      );
    }
  };

  if (verifyEmail) {
    return (
      <AuthLayout
        title="Check your inbox"
        subtitle={`We sent a verification link to ${verifyEmail}. Click it to activate your account.`}
        demoNotice={kind === 'local-demo'}
        footer={
          <span>
            Already verified?{' '}
            <Link
              to="/auth/sign-in"
              className="font-medium text-[var(--primary-text)] hover:underline"
            >
              Sign in
            </Link>
          </span>
        }
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
            The link expires after a short time. If you cannot find it, check spam or resend the
            email.
          </p>
          {resendStatus ? (
            <div className="mt-4 w-full">
              <Alert variant="info" role="status">
                {resendStatus}
              </Alert>
            </div>
          ) : null}
          <div className="mt-5 flex w-full flex-col gap-2">
            <Button onClick={() => void onResend()} disabled={resendCooldown > 0}>
              {resendCooldown > 0
                ? `Resend email in ${resendCooldown}s`
                : 'Resend verification email'}
            </Button>
            <Button variant="ghost" onClick={() => setVerifyEmail(null)}>
              Use a different email
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start understanding your focus — privately."
      demoNotice={kind === 'local-demo'}
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/auth/sign-in"
            className="font-medium text-[var(--primary-text)] hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError ? (
          <Alert variant="error" role="alert">
            {formError}
          </Alert>
        ) : null}
        <Input
          id="signup-name"
          label="Full name"
          autoComplete="name"
          required
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={errors.fullName}
          placeholder="Alex Morgan"
        />
        <Input
          id="signup-pseudo"
          label="Pseudo"
          required={false}
          optionalLabel="optional"
          autoComplete="username"
          value={pseudo}
          onChange={(event) => setPseudo(event.target.value)}
          error={errors.pseudo}
          placeholder="alex_studies"
          hint="3–20 letters, numbers, dots or underscores. Shown next to your profile photo."
        />
        <Input
          id="signup-email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
          placeholder="alex@example.com"
        />
        <PasswordInput
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="Use at least 8 characters."
        />
        <PasswordInput
          id="signup-confirm"
          label="Confirm password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          error={errors.confirmPassword}
        />
        <Checkbox
          id="signup-terms"
          checked={terms}
          onChange={(next) => {
            setTerms(next);
            if (next) setErrors((current) => ({ ...current, terms: null }));
          }}
          error={errors.terms}
          label={<>I agree to the Privacy Policy and to the processing described there.</>}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
        <p className="text-center text-xs text-[var(--text-subtle)]">
          Cloud identity · Local focus history — nothing about your camera is uploaded.
        </p>
      </form>
    </AuthLayout>
  );
}
