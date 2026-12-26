import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthLayout } from '../../app/layout/AuthLayout';
import { useAuth } from '../../app/providers/auth-context';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/form';
import { isAuthError } from '../../domain/auth';
import { authErrorMessage, validateEmail } from '../../i18n/auth';

export default function ForgotPasswordPage() {
  const { requestPasswordReset, kind } = useAuth();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const send = async (address: string): Promise<boolean> => {
    try {
      await requestPasswordReset(address, `${window.location.origin}/auth/callback?type=recovery`);
      return true;
    } catch (error) {
      if (isAuthError(error)) {
        if (error.code === 'AUTH_NETWORK' || error.code === 'AUTH_RATE_LIMITED') {
          setFormError(authErrorMessage(error.code));
          return false;
        }
      }
      // Neutral outcome for other errors to avoid account enumeration.
      return true;
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const emailError = validateEmail(email);
    setFieldError(emailError);
    if (emailError) return;
    setSubmitting(true);
    const ok = await send(email.trim());
    setSubmitting(false);
    if (ok) {
      setSentTo(email.trim());
      setCooldown(45);
      setResendStatus(null);
    }
  };

  const onResend = async () => {
    if (!sentTo || cooldown > 0) return;
    setResendStatus(null);
    const ok = await send(sentTo);
    if (ok) {
      setCooldown(45);
      setResendStatus('Recovery email sent again. Check your inbox and spam folder.');
    }
  };

  if (sentTo) {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={`If an account exists for ${sentTo}, a recovery link is on its way. The link expires after a short time.`}
        demoNotice={kind === 'local-demo'}
        footer={
          <Link
            to="/auth/sign-in"
            className="font-medium text-[var(--primary-text)] hover:underline"
          >
            Return to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-text)]">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
            For your privacy, we show the same confirmation whether or not an account exists.
          </p>
          {formError ? (
            <div className="mt-4 w-full">
              <Alert variant="error" role="alert">
                {formError}
              </Alert>
            </div>
          ) : null}
          {resendStatus ? (
            <div className="mt-4 w-full">
              <Alert variant="info" role="status">
                {resendStatus}
              </Alert>
            </div>
          ) : null}
          <div className="mt-5 flex w-full flex-col gap-2">
            <Button variant="secondary" onClick={() => void onResend()} disabled={cooldown > 0}>
              {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend recovery link'}
            </Button>
            <Button variant="ghost" onClick={() => setSentTo(null)}>
              Use a different email
            </Button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we'll send you a secure link to choose a new password."
      demoNotice={kind === 'local-demo'}
      footer={
        <Link to="/auth/sign-in" className="font-medium text-[var(--primary-text)] hover:underline">
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {formError ? (
          <Alert variant="error" role="alert">
            {formError}
          </Alert>
        ) : null}
        <Input
          id="forgot-email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldError}
          placeholder="alex@example.com"
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? 'Sending…' : 'Send recovery link'}
        </Button>
      </form>
    </AuthLayout>
  );
}
