import {
  AuthError,
  type AuthClient,
  type AuthUser,
  type ExchangeCodeInput,
  type ExchangeCodeResult,
  type SignUpInput,
  type SignUpResult,
} from '../domain/auth';

/**
 * Local development/demo auth adapter used when no Supabase project is configured.
 * Accounts live only in this browser's localStorage. It is clearly surfaced as
 * "Demo mode" in the UI and is NOT a substitute for cloud authentication.
 */

const USERS_KEY = 'focusmind:demo-auth-users';
const SESSION_KEY = 'focusmind:demo-auth-session';

interface StoredUser extends AuthUser {
  password: string;
}

type Listener = (user: AuthUser | null) => void;

function publicUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    pseudo: typeof user.pseudo === 'string' ? user.pseudo : '',
    emailConfirmed: user.emailConfirmed,
    createdAt: user.createdAt,
  };
}

function readUsers(): StoredUser[] {
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  try {
    window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // Storage unavailable — sign-up will fail on session write; surface generic error.
  }
}

function readSession(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (typeof parsed.id !== 'string' || typeof parsed.email !== 'string') return null;
    return {
      id: parsed.id,
      email: parsed.email,
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : '',
      pseudo: typeof parsed.pseudo === 'string' ? parsed.pseudo : '',
      emailConfirmed: parsed.emailConfirmed !== false,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function writeSession(user: AuthUser | null): void {
  try {
    if (user) window.localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export class LocalDemoAuthClient implements AuthClient {
  readonly kind = 'local-demo' as const;
  private readonly listeners = new Set<Listener>();
  private recoveryEmail: string | null = null;

  private emit(user: AuthUser | null): void {
    for (const listener of [...this.listeners]) listener(user);
  }

  async getSession(): Promise<AuthUser | null> {
    return readSession();
  }

  onAuthStateChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async signUp(input: SignUpInput): Promise<SignUpResult> {
    const email = input.email.trim().toLowerCase();
    const users = readUsers();
    if (users.some((u) => u.email === email)) {
      throw new AuthError('AUTH_EMAIL_EXISTS');
    }
    const user: StoredUser = {
      id: makeId(),
      email,
      fullName: input.fullName.trim(),
      pseudo: (input.pseudo ?? '').trim(),
      password: input.password,
      emailConfirmed: true,
      createdAt: new Date().toISOString(),
    };
    writeUsers([...users, user]);
    const session = publicUser(user);
    writeSession(session);
    this.emit(session);
    return { needsEmailConfirmation: false, user: session };
  }

  async signIn(emailInput: string, password: string): Promise<AuthUser> {
    const email = emailInput.trim().toLowerCase();
    const user = readUsers().find((u) => u.email === email);
    if (!user || user.password !== password) {
      throw new AuthError('AUTH_INVALID_CREDENTIALS');
    }
    const session = publicUser(user);
    writeSession(session);
    this.emit(session);
    return session;
  }

  async signOut(): Promise<void> {
    writeSession(null);
    this.emit(null);
  }

  async resendVerification(): Promise<void> {
    // Demo accounts are auto-confirmed.
  }

  async requestPasswordReset(email: string): Promise<void> {
    this.recoveryEmail = email.trim().toLowerCase();
  }

  async exchangeCodeForSession(input: ExchangeCodeInput): Promise<ExchangeCodeResult> {
    const session = readSession();
    const recovery = input.type === 'recovery';
    if (recovery) {
      if (!session) throw new AuthError('AUTH_SESSION_EXPIRED');
      return { user: session, recovery: true };
    }
    if (!session) throw new AuthError('AUTH_INVALID_LINK');
    return { user: session, recovery: false };
  }

  async updatePassword(password: string): Promise<void> {
    const session = readSession();
    const users = readUsers();
    const index = session ? users.findIndex((u) => u.id === session.id) : -1;
    const target =
      index >= 0
        ? users[index]
        : this.recoveryEmail
          ? users.find((u) => u.email === this.recoveryEmail)
          : undefined;
    if (!target) throw new AuthError('AUTH_SESSION_EXPIRED');
    if (target.password === password) throw new AuthError('AUTH_WEAK_PASSWORD_SAME');
    const updated: StoredUser = { ...target, password };
    if (index >= 0) users[index] = updated;
    else {
      const i = users.findIndex((u) => u.id === target.id);
      if (i >= 0) users[i] = updated;
    }
    writeUsers(users);
    this.recoveryEmail = null;
  }

  async updateFullName(fullName: string): Promise<AuthUser> {
    return this.updateCurrentUser({ fullName: fullName.trim() });
  }

  async updatePseudo(pseudo: string): Promise<AuthUser> {
    return this.updateCurrentUser({ pseudo: pseudo.trim() });
  }

  private async updateCurrentUser(
    patch: Partial<Pick<AuthUser, 'fullName' | 'pseudo'>>,
  ): Promise<AuthUser> {
    const session = readSession();
    if (!session) throw new AuthError('AUTH_SESSION_EXPIRED');
    const users = readUsers();
    const index = users.findIndex((u) => u.id === session.id);
    if (index < 0) throw new AuthError('AUTH_SESSION_EXPIRED');
    const updated: StoredUser = { ...users[index]!, ...patch };
    users[index] = updated;
    writeUsers(users);
    const next = publicUser(updated);
    writeSession(next);
    this.emit(next);
    return next;
  }

  async deleteAccount(): Promise<void> {
    const session = readSession();
    if (!session) return;
    writeUsers(readUsers().filter((u) => u.id !== session.id));
    writeSession(null);
    this.emit(null);
  }
}
