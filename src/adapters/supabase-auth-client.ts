import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  AuthError,
  type AuthClient,
  type AuthUser,
  type ExchangeCodeInput,
  type ExchangeCodeResult,
  type SignUpInput,
  type SignUpResult,
} from '../domain/auth';

export interface SupabaseAuthClientOptions {
  url: string;
  anonKey: string;
  /** Optional override for the OAuth/email redirect origin. */
  redirectOrigin?: string;
  storageKey?: string;
}

function mapUser(user: User): AuthUser {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName =
    typeof metadata.full_name === 'string' && metadata.full_name.trim().length > 0
      ? metadata.full_name.trim()
      : typeof metadata.name === 'string'
        ? metadata.name
        : '';
  return {
    id: user.id,
    email: user.email ?? '',
    fullName,
    pseudo: typeof metadata.pseudo === 'string' ? metadata.pseudo.trim() : '',
    emailConfirmed: Boolean(user.email_confirmed_at ?? user.confirmed_at),
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

/** Translate provider error text/codes into safe application error codes. */
export function classifySupabaseError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const raw = error as { message?: string; code?: string; status?: number; name?: string } | null;
  const message = `${raw?.message ?? ''} ${raw?.code ?? ''}`.toLowerCase();
  const status = raw?.status;
  if (
    raw &&
    (raw.name === 'AuthRetryableFetchError' ||
      message.includes('failed to fetch') ||
      message.includes('networkerror') ||
      message.includes('fetch failed'))
  ) {
    return new AuthError('AUTH_NETWORK');
  }
  if (message.includes('invalid login credentials') || message.includes('invalid_credentials')) {
    return new AuthError('AUTH_INVALID_CREDENTIALS');
  }
  if (
    message.includes('email not confirmed') ||
    message.includes('email_not_confirmed') ||
    message.includes('not verified')
  ) {
    return new AuthError('AUTH_EMAIL_NOT_VERIFIED');
  }
  if (
    message.includes('already registered') ||
    message.includes('user_already_exists') ||
    message.includes('email_exists')
  ) {
    return new AuthError('AUTH_EMAIL_EXISTS');
  }
  if (
    status === 429 ||
    message.includes('rate limit') ||
    message.includes('over_email_send_rate_limit') ||
    message.includes('too many')
  ) {
    return new AuthError('AUTH_RATE_LIMITED');
  }
  if (
    message.includes('weak password') ||
    message.includes('password should be') ||
    message.includes('weak_password') ||
    message.includes('password is too short')
  ) {
    return new AuthError('AUTH_WEAK_PASSWORD');
  }
  if (
    message.includes('expired') ||
    message.includes('otp_expired') ||
    message.includes('invalid token') ||
    message.includes('token has expired') ||
    message.includes('session missing')
  ) {
    return new AuthError('AUTH_SESSION_EXPIRED');
  }
  if (message.includes('should be different') || message.includes('same password')) {
    return new AuthError('AUTH_WEAK_PASSWORD_SAME');
  }
  return new AuthError('AUTH_UNKNOWN');
}

/**
 * Supabase Auth adapter (email + password, PKCE). The anon key is public by design;
 * the service-role key is never used in the browser.
 */
export class SupabaseAuthClient implements AuthClient {
  readonly kind = 'supabase' as const;
  private readonly supabase: SupabaseClient;
  private readonly redirectBase: string;

  constructor(options: SupabaseAuthClientOptions) {
    this.supabase = createClient(options.url, options.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
        storageKey: options.storageKey ?? 'focusmind-auth',
      },
    });
    this.redirectBase = (options.redirectOrigin ?? window.location.origin).replace(/\/+$/, '');
  }

  private callbackUrl(extra?: Record<string, string>): string {
    const url = `${this.redirectBase}/auth/callback`;
    if (!extra) return url;
    const query = new URLSearchParams(extra).toString();
    return `${url}?${query}`;
  }

  async getSession(): Promise<AuthUser | null> {
    try {
      const { data, error } = await this.supabase.auth.getSession();
      if (error) throw classifySupabaseError(error);
      return data.session?.user ? mapUser(data.session.user) : null;
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  onAuthStateChange(listener: (user: AuthUser | null) => void): () => void {
    const { data } = this.supabase.auth.onAuthStateChange((_event, session) => {
      listener(session?.user ? mapUser(session.user) : null);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }

  async signUp(input: SignUpInput): Promise<SignUpResult> {
    try {
      const { data, error } = await this.supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            full_name: input.fullName.trim(),
            ...(input.pseudo?.trim() ? { pseudo: input.pseudo.trim() } : {}),
          },
          emailRedirectTo: input.emailRedirectTo ?? this.callbackUrl({ type: 'signup' }),
        },
      });
      if (error) throw classifySupabaseError(error);
      if (data.session?.user) {
        return { needsEmailConfirmation: false, user: mapUser(data.session.user) };
      }
      return {
        needsEmailConfirmation: true,
        user: data.user ? mapUser(data.user) : null,
      };
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    try {
      const { data, error } = await this.supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw classifySupabaseError(error);
      if (!data.user) throw new AuthError('AUTH_UNKNOWN');
      return mapUser(data.user);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async signOut(): Promise<void> {
    const { error } = await this.supabase.auth.signOut({ scope: 'local' });
    if (error) throw classifySupabaseError(error);
  }

  async resendVerification(email: string, emailRedirectTo?: string): Promise<void> {
    try {
      const { error } = await this.supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: emailRedirectTo ?? this.callbackUrl({ type: 'signup' }) },
      });
      if (error) throw classifySupabaseError(error);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async requestPasswordReset(email: string, redirectTo?: string): Promise<void> {
    try {
      const { error } = await this.supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: redirectTo ?? this.callbackUrl({ type: 'recovery' }),
      });
      if (error) throw classifySupabaseError(error);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async exchangeCodeForSession(input: ExchangeCodeInput): Promise<ExchangeCodeResult> {
    try {
      if (input.code) {
        const { data, error } = await this.supabase.auth.exchangeCodeForSession(input.code);
        if (error) throw classifySupabaseError(error);
        if (!data.user) throw new AuthError('AUTH_INVALID_LINK');
        return { user: mapUser(data.user), recovery: input.type === 'recovery' };
      }
      if (input.tokenHash) {
        const type =
          input.type === 'recovery' ? 'recovery' : input.type === 'signup' ? 'signup' : 'email';
        const { data, error } = await this.supabase.auth.verifyOtp({
          token_hash: input.tokenHash,
          type,
        });
        if (error) throw classifySupabaseError(error);
        if (!data.user) throw new AuthError('AUTH_INVALID_LINK');
        return { user: mapUser(data.user), recovery: type === 'recovery' };
      }
      throw new AuthError('AUTH_INVALID_LINK');
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async updatePassword(password: string): Promise<void> {
    try {
      const { error } = await this.supabase.auth.updateUser({ password });
      if (error) throw classifySupabaseError(error);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async updateFullName(fullName: string): Promise<AuthUser> {
    try {
      const { data, error } = await this.supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      });
      if (error) throw classifySupabaseError(error);
      if (!data.user) throw new AuthError('AUTH_UNKNOWN');
      return mapUser(data.user);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  async updatePseudo(pseudo: string): Promise<AuthUser> {
    try {
      const { data, error } = await this.supabase.auth.updateUser({
        data: { pseudo: pseudo.trim() },
      });
      if (error) throw classifySupabaseError(error);
      if (!data.user) throw new AuthError('AUTH_UNKNOWN');
      return mapUser(data.user);
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }

  /** Deletes the account through the optional `delete-account` Edge Function (service role stays server-side). */
  async deleteAccount(): Promise<void> {
    try {
      const { data } = await this.supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new AuthError('AUTH_SESSION_EXPIRED');
      const url = `${(this.supabase as unknown as { supabaseUrl: string }).supabaseUrl ?? ''}/functions/v1/delete-account`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        if (response.status === 404) throw new AuthError('AUTH_NOT_CONFIGURED');
        throw new AuthError('AUTH_UNKNOWN');
      }
      await this.supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      throw classifySupabaseError(error);
    }
  }
}
