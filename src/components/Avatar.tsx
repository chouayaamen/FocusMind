import { cn } from '../lib/cn';
import { initialsFor, type ProfileLike } from '../lib/profile';
import { useAvatar } from '../lib/profile-avatar';
import { displayName } from '../lib/profile';

const SIZE_PX = { xs: 28, sm: 32, md: 40, lg: 56, xl: 72 } as const;
const TEXT_SIZE = {
  xs: 'text-[10px]',
  sm: 'text-[11px]',
  md: 'text-xs',
  lg: 'text-base',
  xl: 'text-xl',
} as const;

export interface UserAvatarProps {
  user?: (ProfileLike & { id?: string | null }) | null;
  size?: keyof typeof SIZE_PX;
  className?: string;
}

/**
 * Shows the account's local profile photo when set, otherwise initials on the brand gradient.
 * Accessible image alternative is derived from the account's display name (pseudo/full name).
 */
export function UserAvatar({ user, size = 'md', className }: UserAvatarProps) {
  const source = useAvatar(user?.id ?? null);
  const name = displayName(user);
  const px = SIZE_PX[size];
  const base = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--accent)] font-semibold text-[var(--primary-foreground)]',
    TEXT_SIZE[size],
    className,
  );
  if (source) {
    return (
      <span className={base} style={{ width: px, height: px }}>
        <img
          src={source}
          alt={`${name}'s profile picture`}
          className="h-full w-full object-cover"
        />
      </span>
    );
  }
  return (
    <span
      className={base}
      style={{ width: px, height: px }}
      role="img"
      aria-label={`${name} (no profile picture)`}
    >
      {initialsFor(user)}
    </span>
  );
}
