import { createContext, useContext } from 'react';
import type {
  AuthClient,
  AuthClientKind,
  AuthUser,
  SignUpInput,
  SignUpResult,
} from '../../domain/auth';

export interface AuthContextValue {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  user: AuthUser | null;
  kind: AuthClientKind;
  client: AuthClient;
  signIn(email: string, password: string): Promise<AuthUser>;
  signUp(input: SignUpInput): Promise<SignUpResult>;
  signOut(): Promise<void>;
  resendVerification(email: string, emailRedirectTo?: string): Promise<void>;
  requestPasswordReset(email: string, redirectTo?: string): Promise<void>;
  updatePassword(password: string): Promise<void>;
  updateFullName(fullName: string): Promise<AuthUser>;
  updatePseudo(pseudo: string): Promise<AuthUser>;
  deleteAccount(): Promise<void>;
  refresh(): Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside an AuthProvider.');
  return value;
}
