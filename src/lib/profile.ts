/** Display-name helpers shared by the shell, greeting, avatar and settings. */

export interface ProfileLike {
  pseudo?: string | null;
  fullName?: string | null;
  email?: string | null;
}

/** Primary display name: chosen pseudo, else full name, else email local-part. */
export function displayName(user?: ProfileLike | null): string {
  const pseudo = user?.pseudo?.trim();
  if (pseudo) return pseudo;
  const fullName = user?.fullName?.trim();
  if (fullName) return fullName;
  const email = user?.email?.trim();
  if (email) return email.split('@')[0] ?? email;
  return 'FocusMind user';
}

/** Short name used in greetings (pseudo, or the first word of the full name). */
export function greetingName(user?: ProfileLike | null): string {
  const pseudo = user?.pseudo?.trim();
  if (pseudo) return pseudo;
  const fullName = user?.fullName?.trim();
  if (fullName) return fullName.split(/\s+/)[0] ?? fullName;
  return 'there';
}

/** Initials for the fallback avatar: up to two characters. */
export function initialsFor(user?: ProfileLike | null): string {
  const pseudo = user?.pseudo?.trim();
  if (pseudo) {
    const letters = pseudo.replace(/[^A-Za-z0-9]/g, '');
    return (letters.slice(0, 2) || 'FM').toUpperCase();
  }
  const fullName = user?.fullName?.trim();
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
    }
    return fullName.slice(0, 2).toUpperCase();
  }
  const email = user?.email?.trim();
  if (email) return (email.split('@')[0] ?? email).slice(0, 2).toUpperCase();
  return 'FM';
}
