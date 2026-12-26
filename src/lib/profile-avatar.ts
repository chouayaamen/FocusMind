import { useCallback, useSyncExternalStore } from 'react';

/**
 * Per-account profile picture stored locally in this browser (like focus history).
 * Images are resized client-side to at most 256×256 and kept as data URLs under
 * `focusmind:avatar:<userId>`; no avatar is uploaded to the cloud.
 */

const KEY_PREFIX = 'focusmind:avatar:';
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
export const AVATAR_MAX_DIMENSION = 256;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'] as const;

const listeners = new Set<() => void>();

function avatarKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

function emit(): void {
  for (const listener of [...listeners]) listener();
}

export function subscribeAvatar(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAvatar(userId: string | null | undefined): string | null {
  if (!userId) return null;
  try {
    const value = window.localStorage.getItem(avatarKey(userId));
    return value && value.startsWith('data:image/') ? value : null;
  } catch {
    return null;
  }
}

export function saveAvatar(userId: string, dataUrl: string): void {
  try {
    window.localStorage.setItem(avatarKey(userId), dataUrl);
  } catch {
    throw new Error('Could not save the profile photo in this browser.');
  }
  emit();
}

export function removeAvatar(userId: string | null | undefined): void {
  if (!userId) return;
  try {
    window.localStorage.removeItem(avatarKey(userId));
  } catch {
    // ignore
  }
  emit();
}

/** Removes the stored avatar for an account (used on account deletion and manual removal). */
export function clearAvatar(userId: string | null | undefined): void {
  removeAvatar(userId);
}

export function isAcceptedAvatarType(type: string): boolean {
  return (ACCEPTED_TYPES as readonly string[]).includes(type);
}

/** Returns an error message for an invalid avatar file, or null when acceptable. */
export function validateAvatarFile(file: { type: string; size: number }): string | null {
  if (!isAcceptedAvatarType(file.type)) {
    return 'Choose an image file (PNG, JPG, WebP or GIF).';
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return 'That image is too large. Choose one under 5 MB.';
  }
  return null;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('read-failed'));
    };
    image.src = url;
  });
}

/**
 * Reads an image file, validates it, square-crops/resizes it to at most 256×256 and
 * returns a compact JPEG data URL suitable for localStorage.
 */
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  const validation = validateAvatarFile(file);
  if (validation) throw new Error(validation);

  let image: HTMLImageElement | ImageBitmap;
  try {
    if (typeof createImageBitmap === 'function') {
      image = await createImageBitmap(file);
    } else {
      image = await loadImageElement(file);
    }
  } catch {
    throw new Error('We could not read that image. Try another file.');
  }

  const width = 'width' in image ? image.width : 0;
  const height = 'height' in image ? image.height : 0;
  if (!width || !height) {
    throw new Error('We could not read that image. Try another file.');
  }

  const side = Math.min(width, height);
  const sourceX = (width - side) / 2;
  const sourceY = (height - side) / 2;
  const target = Math.min(AVATAR_MAX_DIMENSION, side);
  const canvas = document.createElement('canvas');
  canvas.width = target;
  canvas.height = target;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Your browser could not prepare this image.');
  }
  context.drawImage(image, sourceX, sourceY, side, side, 0, 0, target, target);
  if ('close' in image && typeof image.close === 'function') image.close();
  try {
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    throw new Error('Your browser could not prepare this image.');
  }
}

/** Reactive avatar data URL for the given signed-in account (or null). */
export function useAvatar(userId: string | null | undefined): string | null {
  const subscribe = useCallback((onChange: () => void) => subscribeAvatar(onChange), []);
  const getSnapshot = useCallback(() => getAvatar(userId), [userId]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
