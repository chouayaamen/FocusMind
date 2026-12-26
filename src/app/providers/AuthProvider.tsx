import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthClient, AuthUser, SignUpInput } from '../../domain/auth';
import { createAuthClient } from '../../adapters/create-auth-client';
import { AuthContext, type AuthContextValue } from './auth-context';

export interface AuthProviderProps {
  children: ReactNode;
  /** Injectable client for tests / stories. Defaults to Supabase or local demo. */
  client?: AuthClient;
}

/**
 * Owns the cloud identity session. Local intelligence services mount only when a user
 * is authenticated (see AuthenticatedApp). When Supabase env vars are absent, the local
 * demo adapter is used and surfaced as demo mode in the UI.
 */
export function AuthProvider({ children, client: injectedClient }: AuthProviderProps) {
  const [client] = useState<AuthClient>(() => injectedClient ?? createAuthClient());

  const [state, setState] = useState<{
    status: 'loading' | 'authenticated' | 'unauthenticated';
    user: AuthUser | null;
  }>({ status: 'loading', user: null });

  const refresh = useCallback(async () => {
    try {
      const user = await client.getSession();
      setState({ status: user ? 'authenticated' : 'unauthenticated', user });
    } catch {
      setState({ status: 'unauthenticated', user: null });
    }
  }, [client]);

  useEffect(() => {
    let cancelled = false;
    void client
      .getSession()
      .then((user) => {
        if (!cancelled) setState({ status: user ? 'authenticated' : 'unauthenticated', user });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'unauthenticated', user: null });
      });
    const unsubscribe = client.onAuthStateChange((user) => {
      if (!cancelled) setState({ status: user ? 'authenticated' : 'unauthenticated', user });
    });
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === 'focusmind:demo-auth-session' ||
        event.key === 'focusmind-auth' ||
        event.key === null
      ) {
        void client
          .getSession()
          .then((user) => {
            if (!cancelled) setState({ status: user ? 'authenticated' : 'unauthenticated', user });
          })
          .catch(() => undefined);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener('storage', onStorage);
    };
  }, [client]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const user = await client.signIn(email, password);
      setState({ status: 'authenticated', user });
      return user;
    },
    [client],
  );

  const signUp = useCallback(
    async (input: SignUpInput) => {
      const result = await client.signUp(input);
      if (result.user && !result.needsEmailConfirmation) {
        setState({ status: 'authenticated', user: result.user });
      }
      return result;
    },
    [client],
  );

  const signOut = useCallback(async () => {
    try {
      await client.signOut();
    } finally {
      setState({ status: 'unauthenticated', user: null });
    }
  }, [client]);

  const resendVerification = useCallback(
    async (email: string, emailRedirectTo?: string) =>
      client.resendVerification(email, emailRedirectTo),
    [client],
  );

  const requestPasswordReset = useCallback(
    async (email: string, redirectTo?: string) => client.requestPasswordReset(email, redirectTo),
    [client],
  );

  const updatePassword = useCallback(
    async (password: string) => client.updatePassword(password),
    [client],
  );

  const updateFullName = useCallback(
    async (fullName: string) => {
      const user = await client.updateFullName(fullName);
      setState({ status: 'authenticated', user });
      return user;
    },
    [client],
  );

  const updatePseudo = useCallback(
    async (pseudo: string) => {
      const user = await client.updatePseudo(pseudo);
      setState({ status: 'authenticated', user });
      return user;
    },
    [client],
  );

  const deleteAccount = useCallback(async () => {
    if (client.deleteAccount) await client.deleteAccount();
    else await client.signOut();
    setState({ status: 'unauthenticated', user: null });
  }, [client]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      kind: client.kind,
      client,
      signIn,
      signUp,
      signOut,
      resendVerification,
      requestPasswordReset,
      updatePassword,
      updateFullName,
      updatePseudo,
      deleteAccount,
      refresh,
    }),
    [
      state.status,
      state.user,
      client,
      signIn,
      signUp,
      signOut,
      resendVerification,
      requestPasswordReset,
      updatePassword,
      updateFullName,
      updatePseudo,
      deleteAccount,
      refresh,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
