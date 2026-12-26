/** FocusMind AI — authentication port (see docs/redesign/AUTH_ARCHITECTURE.md). */

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  /** Public display username (pseudo), e.g. "alex_studies". Stored in account metadata. */
  pseudo: string;
  emailConfirmed: boolean;
  createdAt: string;
}

export type AuthClientKind = 'supabase' | 'local-demo';

export interface SignUpInput {
  fullName: string;
  /** Optional display username chosen at sign-up. */
  pseudo?: string;
  email: string;
  password: string;
  /** Absolute URL that Supabase should redirect to after email verification. */
  emailRedirectTo?: string;
}

export interface SignUpResult {
  needsEmailConfirmation: boolean;
  user: AuthUser | null;
}

export interface ExchangeCodeInput {
  code?: string | null;
  tokenHash?: string | null;
  type?: string | null;
}

export interface ExchangeCodeResult {
  user: AuthUser;
  recovery: boolean;
}

export type AuthErrorCode =
  | 'AUTH_INVALID_CREDENTIALS'
  | 'AUTH_EMAIL_NOT_VERIFIED'
  | 'AUTH_EMAIL_EXISTS'
  | 'AUTH_RATE_LIMITED'
  | 'AUTH_NETWORK'
  | 'AUTH_WEAK_PASSWORD'
  | 'AUTH_SESSION_EXPIRED'
  | 'AUTH_INVALID_LINK'
  | 'AUTH_WEAK_PASSWORD_SAME'
  | 'AUTH_NOT_CONFIGURED'
  | 'AUTH_UNKNOWN';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError;
}

export interface AuthClient {
  readonly kind: AuthClientKind;
  getSession(): Promise<AuthUser | null>;
  /** Subscribe to sign-in / sign-out / user updates. Returns an unsubscribe function. */
  onAuthStateChange(listener: (user: AuthUser | null) => void): () => void;
  signUp(input: SignUpInput): Promise<SignUpResult>;
  signIn(email: string, password: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  resendVerification(email: string, emailRedirectTo?: string): Promise<void>;
  requestPasswordReset(email: string, redirectTo?: string): Promise<void>;
  exchangeCodeForSession(input: ExchangeCodeInput): Promise<ExchangeCodeResult>;
  updatePassword(password: string): Promise<void>;
  updateFullName(fullName: string): Promise<AuthUser>;
  updatePseudo(pseudo: string): Promise<AuthUser>;
  /** Optional: server-side account deletion (Supabase Edge Function / local demo). */
  deleteAccount?(): Promise<void>;
}

export interface AuthState {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  user: AuthUser | null;
  kind: AuthClientKind;
}
