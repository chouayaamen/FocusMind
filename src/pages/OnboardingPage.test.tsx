import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../app/router';
import { copy } from '../i18n';
import { renderWithRouter, TEST_USER } from '../test/test-utils';
import { InMemorySettingsStore } from '../application/settings-store';
import { FakeAudioService } from '../test/session-fakes';

const ONBOARDING_KEY = `focusmind:onboarding:${TEST_USER.id}`;

function setSecureContext(value: boolean) {
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value });
}

describe('OnboardingPage — guided setup', () => {
  beforeEach(() => {
    window.localStorage.removeItem(ONBOARDING_KEY);
    setSecureContext(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.removeItem(ONBOARDING_KEY);
    setSecureContext(false);
  });

  it('supports the full limited-mode path when the user declines the camera', async () => {
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/onboarding']);

    expect(
      await screen.findByRole('heading', { level: 1, name: /Welcome to FocusMind/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Get started/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'What are you focusing on?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /How FocusMind sees focus/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Allow camera access?' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Continue without camera/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Choose how you want to be nudged' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Continue/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /You're ready to focus/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Limited mode — manual timer only/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Go to dashboard/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: copy.pages.dashboard.title }),
    ).toBeInTheDocument();

    const saved = JSON.parse(window.localStorage.getItem(ONBOARDING_KEY) ?? '{}') as {
      completed?: boolean;
      limitedMode?: boolean;
    };
    expect(saved.completed).toBe(true);
    expect(saved.limitedMode).toBe(true);
  });

  it('requests the camera only on explicit click, runs readiness, and finishes into the focus page', async () => {
    setSecureContext(true);
    const stop = vi.fn();
    const stream = {
      getTracks: () => [{ stop, readyState: 'live' }],
      getVideoTracks: () => [{ stop, readyState: 'live' }],
    };
    const getUserMedia = vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
      configurable: true,
      get: () => 4,
    });
    Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', {
      configurable: true,
      get: () => 640,
    });

    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/onboarding']);
    await screen.findByRole('heading', { level: 1, name: /Welcome to FocusMind/i });
    await user.click(screen.getByRole('button', { name: /Get started/i }));
    await user.click(await screen.findByRole('button', { name: /Continue/i }));
    await user.click(await screen.findByRole('button', { name: /Continue/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Allow camera access?' }),
    ).toBeInTheDocument();
    expect(getUserMedia).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Allow camera/i }));
    expect(await screen.findByText(/Camera access granted/i)).toBeInTheDocument();
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Continue to camera test/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /Let's check your camera/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Camera looks good — Continue/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Quick readiness check' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Run readiness check/i }));
    expect((await screen.findAllByText('Ready')).length).toBeGreaterThanOrEqual(3);
    await user.click(screen.getByRole('button', { name: /^Continue$/i }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Choose how you want to be nudged' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Continue$/i }));

    expect(
      await screen.findByRole('heading', { level: 1, name: /You're ready to focus/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Start your first focus session/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: copy.pages.session.title }),
    ).toBeInTheDocument();
    expect(stop).toHaveBeenCalled();
  });

  it('unlocks the shared audio service and persists sound/visual alert preferences into settings', async () => {
    const store = new InMemorySettingsStore();
    const audio = new FakeAudioService(false);
    const user = userEvent.setup();
    renderWithRouter(<AppRoutes />, ['/onboarding'], {
      settingsStore: store,
      audioService: audio,
    });

    await screen.findByRole('heading', { level: 1, name: /Welcome to FocusMind/i });
    await user.click(screen.getByRole('button', { name: /Get started/i }));
    await user.click(await screen.findByRole('button', { name: /Continue/i }));
    await user.click(await screen.findByRole('button', { name: /Continue/i }));
    await user.click(await screen.findByRole('button', { name: /Continue without camera/i }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Choose how you want to be nudged' }),
    ).toBeInTheDocument();
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(false);

    // Toggling Sound alerts on is an explicit user gesture: unlock the shared AudioService,
    // play a chime and persist the preference used by AlertManager during focus sessions.
    await user.click(screen.getByRole('button', { name: 'Enable sound alerts' }));
    await waitFor(() => {
      expect(store.getSettings().alerts.audioEnabledByPreference).toBe(true);
    });
    expect(audio.unlockCalls).toBe(1);
    expect(audio.calls.length).toBe(1);
    expect(screen.getByRole('switch', { name: 'Sound alerts' })).toBeChecked();
    expect(await screen.findByText(/Sound enabled/i)).toBeInTheDocument();

    // Turning sound off persists the preference off; turning it back on unlocks again.
    await user.click(screen.getByRole('switch', { name: 'Sound alerts' }));
    expect(store.getSettings().alerts.audioEnabledByPreference).toBe(false);
    await user.click(screen.getByRole('switch', { name: 'Sound alerts' }));
    await waitFor(() => {
      expect(store.getSettings().alerts.audioEnabledByPreference).toBe(true);
    });
    expect(audio.unlockCalls).toBe(2);

    // Visual alerts map to the default alert rules.
    await user.click(screen.getByRole('switch', { name: 'Visual alerts' }));
    expect(store.getSettings().alerts.rules.phone_detected.visual).toBe(false);
    expect(store.getSettings().alerts.rules.eyes_closed_prolonged.visual).toBe(false);
    await user.click(screen.getByRole('switch', { name: 'Visual alerts' }));
    expect(store.getSettings().alerts.rules.phone_detected.visual).toBe(true);
    expect(store.getSettings().alerts.rules.eyes_closed_prolonged.visual).toBe(true);
  });
});
