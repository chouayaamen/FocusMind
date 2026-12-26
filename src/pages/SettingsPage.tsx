import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Camera,
  CheckCircle2,
  LogOut,
  Monitor,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { UserAvatar } from '../components/Avatar';
import { DataSettingsCard } from '../components/settings/DataSettingsCard';
import { SessionRulesSettings } from '../components/settings/SessionRulesSettings';
import { StorageStatusAlert } from '../components/StorageStatusAlert';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
import { Input } from '../components/ui/form';
import { DangerConfirm } from '../components/ui/overlays';
import { PrivacyChip, ThemeOptionCard } from '../components/ui/misc';
import { useToast } from '../components/ui/toast-context';
import { useAuth } from '../app/providers/auth-context';
import { useCamera } from '../app/providers/camera-context';
import { usePersistence } from '../app/providers/persistence-context';
import { useSessionManager, useSessionSnapshot } from '../app/providers/session-context';
import { useTheme } from '../app/providers/theme-context';
import type { ThemePreference } from '../app/providers/theme-context';
import { isAuthError } from '../domain/auth';
import { copy } from '../i18n';
import { authErrorMessage, validatePseudo } from '../i18n/auth';
import { displayName } from '../lib/profile';
import {
  clearAvatar,
  fileToAvatarDataUrl,
  removeAvatar,
  saveAvatar,
  useAvatar,
  validateAvatarFile,
} from '../lib/profile-avatar';
import { clearOnboarding } from '../lib/onboarding';

const page = copy.pages.settings;

const SECTION_LINKS = [
  { id: 'account', label: 'Account & profile' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'camera-privacy', label: 'Camera & privacy' },
  { id: 'alerts-focus', label: 'Alerts & focus' },
  { id: 'security', label: 'Security' },
  { id: 'danger', label: 'Sign out & delete' },
] as const;

function AccountCard() {
  const { user, updateFullName, updatePseudo, requestPasswordReset, kind } = useAuth();
  const avatarSrc = useAvatar(user?.id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { toast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [pseudo, setPseudo] = useState(user?.pseudo ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [pseudoError, setPseudoError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);

  const onSave = async () => {
    const nextNameError = fullName.trim().length < 2 ? 'Enter at least 2 characters.' : null;
    const nextPseudoError = validatePseudo(pseudo);
    setNameError(nextNameError);
    setPseudoError(nextPseudoError);
    if (nextNameError || nextPseudoError) return;
    setSaving(true);
    try {
      await updateFullName(fullName.trim());
      await updatePseudo(pseudo.trim());
      toast({
        variant: 'success',
        title: 'Profile updated',
        description: pseudo.trim()
          ? `Your pseudo is now ${pseudo.trim()}.`
          : 'Your display name has been saved.',
      });
    } catch (caught) {
      const message = isAuthError(caught)
        ? authErrorMessage(caught.code)
        : authErrorMessage('AUTH_UNKNOWN');
      setNameError(message);
    } finally {
      setSaving(false);
    }
  };

  const onAvatarSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user?.id) return;
    const validation = validateAvatarFile(file);
    if (validation) {
      setAvatarError(validation);
      return;
    }
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      saveAvatar(user.id, dataUrl);
      toast({
        variant: 'success',
        title: 'Profile photo updated',
        description: 'Saved on this device only.',
      });
    } catch (caught) {
      setAvatarError(caught instanceof Error ? caught.message : 'Could not update the photo.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const onRemoveAvatar = () => {
    if (!user?.id) return;
    removeAvatar(user.id);
    setAvatarError(null);
    toast({ variant: 'info', title: 'Profile photo removed' });
  };

  const onSendReset = async () => {
    if (!user?.email) return;
    setResetSent(null);
    try {
      await requestPasswordReset(
        user.email,
        `${window.location.origin}/auth/callback?type=recovery`,
      );
      setResetSent(
        kind === 'local-demo'
          ? 'Local demo mode does not send emails. In the Supabase project, a password reset link would be emailed to you.'
          : 'If email delivery is configured, a password reset link is on its way to your inbox.',
      );
    } catch (caught) {
      setResetSent(
        isAuthError(caught) ? authErrorMessage(caught.code) : authErrorMessage('AUTH_UNKNOWN'),
      );
    }
  };

  return (
    <Card id="account" className="scroll-mt-24">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]">
            <UserRound className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Account &amp; profile</CardTitle>
            <CardDescription>
              Your public profile (photo, pseudo, name) and cloud sign-in identity.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[var(--bg-subtle)] px-4 py-4 text-sm">
          <UserAvatar user={user} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-base font-semibold text-[var(--text)]">
                {user?.pseudo ? `@${user.pseudo}` : displayName(user)}
              </p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--success-text)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {user?.emailConfirmed === false ? 'Unverified' : 'Verified'}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--text-subtle)]">
              {user?.fullName}
              {user?.email ? ` · ${user.email}` : ''}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                id="settings-avatar-input"
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="sr-only"
                onChange={(event) => void onAvatarSelected(event)}
                aria-label="Upload profile photo"
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={avatarBusy}
                aria-busy={avatarBusy}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {avatarBusy ? 'Preparing…' : avatarSrc ? 'Change photo' : 'Upload photo'}
              </Button>
              {avatarSrc ? (
                <Button variant="ghost" size="sm" onClick={onRemoveAvatar}>
                  Remove photo
                </Button>
              ) : null}
              <span className="text-[11px] text-[var(--text-subtle)]">
                PNG, JPG, WebP or GIF · stored on this device only
              </span>
            </div>
            {avatarError ? (
              <p role="alert" className="mt-1.5 text-xs text-[var(--danger-text)]">
                {avatarError}
              </p>
            ) : null}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            id="settings-full-name"
            label="Full name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            error={nameError}
            autoComplete="name"
          />
          <Input
            id="settings-pseudo"
            label="Pseudo"
            value={pseudo}
            onChange={(event) => setPseudo(event.target.value)}
            error={pseudoError}
            autoComplete="username"
            leadingIcon={<span className="text-sm font-medium">@</span>}
            placeholder="alex_studies"
            hint="3–20 letters, numbers, dots or underscores. Shown across the app next to your profile photo."
          />
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="settings-email-readonly"
              className="block text-sm font-medium text-[var(--text)]"
            >
              Email
            </label>
            <input
              id="settings-email-readonly"
              readOnly
              value={user?.email ?? ''}
              className="h-11 w-full rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] px-3 text-[15px] text-[var(--text-muted)]"
            />
            <p className="text-xs text-[var(--text-subtle)]">
              Email changes are managed by your authentication provider.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => void onSave()} disabled={saving} aria-busy={saving}>
            <Save className="h-4 w-4" aria-hidden="true" /> {saving ? 'Saving…' : 'Save profile'}
          </Button>
          <span className="text-xs text-[var(--text-subtle)]">
            {kind === 'local-demo'
              ? 'Demo mode: account is stored only in this browser.'
              : 'Account managed securely by Supabase Auth.'}
          </span>
        </div>
        {resetSent ? (
          <Alert variant="info" role="status">
            {resetSent}
          </Alert>
        ) : null}
        <div className="border-t border-[var(--border)] pt-4">
          <Button variant="secondary" onClick={() => void onSendReset()}>
            Send password reset email
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function AppearanceCard() {
  const { theme, setTheme } = useTheme();
  const options: ReadonlyArray<{ value: ThemePreference; title: string; description: string }> = [
    { value: 'system', title: 'System', description: 'Follows your device appearance setting.' },
    { value: 'light', title: 'Light', description: 'Bright surfaces with violet accents.' },
    {
      value: 'dark',
      title: 'Dark',
      description: 'Midnight surfaces with violet and cyan accents.',
    },
  ];
  return (
    <Card id="appearance" className="scroll-mt-24">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-text)]">
            <Monitor className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Choose how FocusMind looks. Your preference is remembered on this device.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Theme" className="grid gap-2.5 sm:grid-cols-3">
          {options.map((option) => (
            <ThemeOptionCard
              key={option.value}
              value={option.value}
              current={theme}
              title={option.title}
              description={option.description}
              onSelect={setTheme}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-subtle)]">
          <Sun className="h-3.5 w-3.5" aria-hidden="true" /> Light
          <Moon className="h-3.5 w-3.5" aria-hidden="true" /> Dark
          <span>·</span>
          <span>Applies to every page, chart, form and sidebar.</span>
        </div>
      </CardContent>
    </Card>
  );
}

function CameraPrivacyCard() {
  const { status, devices, isSupported } = useCamera();
  const active = status.phase === 'active';
  return (
    <Card id="camera-privacy" className="scroll-mt-24">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--success-soft)] text-[var(--success-text)]">
              <Camera className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <CardTitle>Camera &amp; privacy</CardTitle>
              <CardDescription>Local processing is always on. Nothing is uploaded.</CardDescription>
            </div>
          </div>
          <PrivacyChip active={active} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="settings-camera" className="block text-sm font-medium text-[var(--text)]">
            {copy.pages.settings.cameraSelectLabel}
          </label>
          <select
            id="settings-camera"
            disabled
            defaultValue="default"
            className="w-full rounded-[10px] border border-[var(--border-control)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-70"
          >
            <option value="default">
              {devices.length > 0
                ? `${devices.length} camera(s) detected — default device`
                : copy.pages.settings.cameraDefaultOption}
            </option>
          </select>
          <p className="text-xs text-[var(--text-subtle)]">
            {isSupported
              ? 'The camera is requested only when you start a focus session or explicitly allow it during onboarding.'
              : 'Camera capture is not available in this browser/context. Manual timer sessions still work in limited mode.'}
          </p>
        </div>
        <ul className="space-y-2 text-sm text-[var(--text-muted)]">
          {copy.camera.privacyPoints.map((point) => (
            <li key={point} className="flex items-start gap-2">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success-text)]"
                aria-hidden="true"
              />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function SecurityCard() {
  const { requestPasswordReset, user, kind } = useAuth();
  const [message, setMessage] = useState<string | null>(null);

  const onReset = async () => {
    if (!user?.email) return;
    setMessage(null);
    try {
      await requestPasswordReset(
        user.email,
        `${window.location.origin}/auth/callback?type=recovery`,
      );
      setMessage(
        kind === 'local-demo'
          ? 'Local demo mode does not send emails. Connect Supabase to test password recovery emails.'
          : 'If email delivery is configured, a password reset link is on its way to your inbox.',
      );
    } catch (caught) {
      setMessage(
        isAuthError(caught) ? authErrorMessage(caught.code) : authErrorMessage('AUTH_UNKNOWN'),
      );
    }
  };

  return (
    <Card id="security" className="scroll-mt-24">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]">
            <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Security</CardTitle>
            <CardDescription>Manage your password and keep your account secure.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" onClick={() => void onReset()}>
            Send password reset email
          </Button>
          <span className="text-xs text-[var(--text-subtle)]">
            Your new password is chosen through a secure recovery link.
          </span>
        </div>
        {message ? (
          <Alert variant="info" role="status">
            {message}
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  );
}

function SignOutAndDangerCard() {
  const navigate = useNavigate();
  const { user, signOut, deleteAccount } = useAuth();
  const session = useSessionSnapshot();
  const sessionManager = useSessionManager();
  const { stopCamera } = useCamera();
  const { deleteAllData } = usePersistence();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const sessionInProgress =
    session.state === 'active' ||
    session.state === 'paused' ||
    session.state === 'starting' ||
    session.state === 'stopping';

  const signOutNow = async () => {
    try {
      if (session.state === 'active' || session.state === 'paused') {
        await sessionManager.stop().catch(() => undefined);
      } else if (session.state === 'starting') {
        await sessionManager.cancelStart().catch(() => undefined);
      }
      await stopCamera().catch(() => undefined);
    } finally {
      try {
        await signOut();
      } finally {
        navigate('/auth/sign-in', { replace: true });
      }
    }
  };

  const onDeleteAccount = async () => {
    setBusy(true);
    try {
      await deleteAllData();
      if (user) {
        clearOnboarding(user.id);
        clearAvatar(user.id);
      }
      await deleteAccount();
      toast({
        variant: 'success',
        title: 'Account deleted',
        description: 'Your account and local data have been removed.',
      });
      navigate('/', { replace: true });
    } catch (caught) {
      toast({
        variant: 'error',
        title: 'Could not delete the account',
        description: isAuthError(caught)
          ? authErrorMessage(caught.code)
          : authErrorMessage('AUTH_UNKNOWN'),
      });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Card id="danger" className="scroll-mt-24">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--danger-soft)] text-[var(--danger-text)]">
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div>
            <CardTitle>Sign out &amp; delete account</CardTitle>
            <CardDescription>
              Signing out keeps your local history. Deleting removes your account and local data.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4">
          <div>
            <p className="text-sm font-medium text-[var(--text)]">Sign out on this device</p>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-[var(--text-subtle)]">
              Stops the camera and any active session, clears in-memory state and locks the app.
              Your local history is kept until you delete it.
            </p>
          </div>
          <Button variant="secondary" onClick={() => void signOutNow()}>
            <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] p-4">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-[var(--text)]">Delete account</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
              Deletes all of your local focus history, analytics and settings on this browser, then
              deletes your cloud account (or signs you out in local demo mode). This cannot be
              undone.
            </p>
          </div>
          <Button
            variant="danger"
            onClick={() => setConfirmDelete(true)}
            disabled={sessionInProgress || busy}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete account
          </Button>
        </div>
        <p className="text-xs text-[var(--text-subtle)]">
          You can export your local data before deleting it — see Local data above.
        </p>
      </CardContent>
      <DangerConfirm
        open={confirmDelete}
        title="Delete your account?"
        description="This permanently deletes your local focus history, analytics and settings from this browser, and deletes your FocusMind account. This action cannot be undone."
        confirmLabel={busy ? 'Deleting…' : 'Delete account permanently'}
        checkboxLabel="I understand that my local history and account will be permanently deleted."
        onConfirm={() => void onDeleteAccount()}
        onCancel={() => setConfirmDelete(false)}
      />
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title={page.title} description={page.description} />
      <div className="space-y-5">
        <StorageStatusAlert />

        <nav
          aria-label="Settings sections"
          className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2"
        >
          {SECTION_LINKS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {section.label}
            </a>
          ))}
        </nav>

        <AccountCard />
        <AppearanceCard />
        <div className="grid gap-5 lg:grid-cols-2">
          <CameraPrivacyCard />
          <DataSettingsCard />
        </div>
        <div id="alerts-focus" className="scroll-mt-24">
          <div className="mb-3 flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary-text)]">
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[var(--text)]">
                Alerts &amp; focus preferences
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Sound unlock, per-event alert rules, cooldown and advanced detection thresholds.
              </p>
            </div>
          </div>
          <SessionRulesSettings />
        </div>
        <SecurityCard />
        <SignOutAndDangerCard />
      </div>
    </>
  );
}
