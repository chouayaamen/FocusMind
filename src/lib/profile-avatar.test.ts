import { beforeEach, describe, expect, it, vi } from 'vitest';
import { displayName, greetingName, initialsFor } from './profile';
import {
  clearAvatar,
  getAvatar,
  isAcceptedAvatarType,
  removeAvatar,
  saveAvatar,
  subscribeAvatar,
  validateAvatarFile,
} from './profile-avatar';
import { validatePseudo } from '../i18n/auth';

const DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2w==';

describe('profile display helpers', () => {
  it('prefers pseudo, then full name, then email local part', () => {
    expect(displayName({ pseudo: 'alex_studies', fullName: 'Alex Morgan', email: 'a@b.c' })).toBe(
      'alex_studies',
    );
    expect(displayName({ pseudo: '', fullName: 'Alex Morgan', email: 'a@b.c' })).toBe(
      'Alex Morgan',
    );
    expect(displayName({ fullName: '', email: 'alex@example.com' })).toBe('alex');
    expect(displayName(null)).toBe('FocusMind user');
    expect(greetingName({ pseudo: 'alex_studies', fullName: 'Alex Morgan' })).toBe('alex_studies');
    expect(greetingName({ pseudo: '', fullName: 'Alex Morgan' })).toBe('Alex');
    expect(greetingName(null)).toBe('there');
    expect(initialsFor({ pseudo: 'alex_studies' })).toBe('AL');
    expect(initialsFor({ fullName: 'Alex Morgan' })).toBe('AM');
    expect(initialsFor({ email: 'alex@example.com' })).toBe('AL');
    expect(initialsFor(null)).toBe('FM');
  });

  it('validates the optional pseudo format', () => {
    expect(validatePseudo('')).toBeNull();
    expect(validatePseudo('alex_studies')).toBeNull();
    expect(validatePseudo('alex.99')).toBeNull();
    expect(validatePseudo('ab')).toMatch(/3–20/);
    expect(validatePseudo('bad name!')).toMatch(/3–20/);
    expect(validatePseudo('a'.repeat(21))).toMatch(/3–20/);
  });
});

describe('per-account local profile photo', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores, reads and isolates avatars per user', () => {
    expect(getAvatar('user-a')).toBeNull();
    saveAvatar('user-a', DATA_URL);
    expect(getAvatar('user-a')).toBe(DATA_URL);
    expect(getAvatar('user-b')).toBeNull();
    expect(getAvatar(null)).toBeNull();
    removeAvatar('user-a');
    expect(getAvatar('user-a')).toBeNull();
  });

  it('notifies subscribers and clears avatars', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAvatar(listener);
    saveAvatar('user-a', DATA_URL);
    expect(listener).toHaveBeenCalledTimes(1);
    clearAvatar('user-a');
    expect(getAvatar('user-a')).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
    saveAvatar('user-a', DATA_URL);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('ignores non-image storage values and validates upload constraints', () => {
    window.localStorage.setItem('focusmind:avatar:user-a', 'javascript:alert(1)');
    expect(getAvatar('user-a')).toBeNull();
    expect(isAcceptedAvatarType('image/png')).toBe(true);
    expect(isAcceptedAvatarType('image/svg+xml')).toBe(false);
    expect(validateAvatarFile({ type: 'image/png', size: 2_000 })).toBeNull();
    expect(validateAvatarFile({ type: 'text/plain', size: 2_000 })).toMatch(/image/i);
    expect(validateAvatarFile({ type: 'image/png', size: 6 * 1024 * 1024 })).toMatch(/too large/i);
  });
});
