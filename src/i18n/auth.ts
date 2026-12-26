import type { AuthErrorCode } from '../domain/auth';

/** User-facing messages for auth errors (never surface raw provider text). */
export function authErrorMessage(code: AuthErrorCode): string {
  switch (code) {
    case 'AUTH_INVALID_CREDENTIALS':
      return 'Email or password is incorrect. Try again or reset your password.';
    case 'AUTH_EMAIL_NOT_VERIFIED':
      return 'Your email is not verified yet. Check your inbox or resend the verification email.';
    case 'AUTH_EMAIL_EXISTS':
      return 'An account with this email already exists. Sign in instead.';
    case 'AUTH_RATE_LIMITED':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'AUTH_NETWORK':
      return 'We could not reach the authentication service. Check your connection and try again.';
    case 'AUTH_WEAK_PASSWORD':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'AUTH_WEAK_PASSWORD_SAME':
      return 'Your new password must be different from your current password.';
    case 'AUTH_SESSION_EXPIRED':
      return 'This link has expired or is invalid. Please request a new one.';
    case 'AUTH_INVALID_LINK':
      return "This link didn't work. It may have expired or already been used.";
    case 'AUTH_NOT_CONFIGURED':
      return 'Cloud authentication is not configured in this build yet.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

/** Client-side validation shared by auth forms. */
export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function validateFullName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Enter at least 2 characters.';
  if (trimmed.length > 80) return 'Name must be 80 characters or fewer.';
  return null;
}

/** Optional pseudo/username: 3–20 chars of letters, numbers, dots or underscores. */
export function validatePseudo(pseudo: string): string | null {
  const trimmed = pseudo.trim();
  if (!trimmed) return null;
  if (!/^[A-Za-z0-9._]{3,20}$/.test(trimmed)) {
    return 'Use 3–20 letters, numbers, dots or underscores.';
  }
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Use at least 8 characters.';
  return null;
}
