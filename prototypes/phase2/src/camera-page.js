import {
  isSupportedContext,
  listVideoInputs,
  mapCameraError,
  startCameraStream,
  stopMediaStream,
  summarizeStream,
} from './camera-service.js';

const el = {
  secure: document.querySelector('#secure-ctx'),
  api: document.querySelector('#api-available'),
  select: document.querySelector('#camera-select'),
  refresh: document.querySelector('#refresh-btn'),
  enable: document.querySelector('#enable-btn'),
  stop: document.querySelector('#stop-btn'),
  status: document.querySelector('#status'),
  video: document.querySelector('#preview'),
  json: document.querySelector('#state-json'),
};

const state = {
  phase: 'idle', // idle | requesting | active | error | stopped
  stream: null,
  track: null,
  error: null,
  devices: [],
  events: [],
  startedAt: null,
  stoppedAt: null,
};

function logEvent(type, detail) {
  state.events.push({ at: new Date().toISOString(), type, detail });
  render();
}

function render() {
  el.status.textContent =
    state.phase === 'error'
      ? `State: error (${state.error?.name || 'Error'}) — ${state.error?.userMessage || ''}`
      : `State: ${state.phase}`;
  el.status.className = `status ${state.phase === 'error' ? 'error' : state.phase === 'active' ? 'ok' : ''}`;
  el.stop.disabled = state.phase !== 'active';
  el.enable.disabled = state.phase === 'requesting' || state.phase === 'active';
  el.json.textContent = JSON.stringify(
    {
      phase: state.phase,
      error: state.error,
      devices: state.devices,
      stream: summarizeStream(state.stream),
      video: {
        width: el.video.videoWidth,
        height: el.video.videoHeight,
        readyState: el.video.readyState,
        paused: el.video.paused,
      },
      startedAt: state.startedAt,
      stoppedAt: state.stoppedAt,
      events: state.events,
    },
    null,
    2,
  );
}

async function refreshDevices(trigger = 'manual') {
  try {
    state.devices = await listVideoInputs(navigator.mediaDevices);
    const current = el.select.value;
    el.select.innerHTML = '';
    for (const d of state.devices) {
      const opt = document.createElement('option');
      opt.value = d.deviceId;
      opt.textContent = d.hasLabel ? d.label : d.label;
      el.select.appendChild(opt);
    }
    if (state.devices.some((d) => d.deviceId === current)) el.select.value = current;
    logEvent('devices', { trigger, count: state.devices.length });
    return state.devices;
  } catch (error) {
    logEvent('devices_error', mapCameraError(error));
    return [];
  }
}

async function enableCamera(deviceIdOverride = null) {
  if (state.phase === 'requesting' || state.phase === 'active') return;
  state.phase = 'requesting';
  state.error = null;
  state.startedAt = null;
  state.stoppedAt = null;
  render();
  logEvent('request_permission', { deviceId: deviceIdOverride || el.select.value || null });
  try {
    const deviceId = deviceIdOverride || el.select.value || null;
    const { stream, track } = await startCameraStream({ deviceId });
    state.stream = stream;
    state.track = track;
    state.phase = 'active';
    state.startedAt = new Date().toISOString();
    el.video.srcObject = stream;
    try {
      await el.video.play();
    } catch (playError) {
      logEvent('preview_play_failed', mapCameraError(playError));
    }
    if (deviceId && track && track.label) {
      // update label in select if browser exposed it after permission
      await refreshDevicesQuiet();
    }
    if (track) {
      track.addEventListener('ended', () => {
        if (state.phase === 'active') {
          state.phase = 'stopped';
          state.stoppedAt = new Date().toISOString();
          logEvent('track_ended_externally', { label: track.label, readyState: track.readyState });
        }
      });
    }
    logEvent('stream_started', {
      label: track?.label ?? null,
      settings: track?.getSettings?.() ?? null,
      active: stream.active,
    });
  } catch (error) {
    state.phase = 'error';
    state.error = mapCameraError(error);
    state.stream = null;
    state.track = null;
    el.video.srcObject = null;
    logEvent('request_failed', state.error);
  }
  render();
}

async function refreshDevicesQuiet() {
  try {
    state.devices = await listVideoInputs(navigator.mediaDevices);
    el.select.innerHTML = '';
    for (const d of state.devices) {
      const opt = document.createElement('option');
      opt.value = d.deviceId;
      opt.textContent = d.label;
      el.select.appendChild(opt);
    }
  } catch {
    // ignore
  }
}

function stopCamera() {
  const result = stopMediaStream(state.stream);
  if (el.video.srcObject) el.video.srcObject = null;
  state.stream = null;
  state.track = null;
  state.phase = 'stopped';
  state.stoppedAt = new Date().toISOString();
  logEvent('stream_stopped', result);
  render();
  return result;
}

el.enable.addEventListener('click', () => enableCamera());
el.stop.addEventListener('click', () => stopCamera());
el.refresh.addEventListener('click', () => refreshDevices('manual'));
el.select.addEventListener('change', async () => {
  if (state.phase === 'active') {
    stopCamera();
    await enableCamera(el.select.value);
  }
});
el.video.addEventListener('loadedmetadata', () => {
  logEvent('video_loadedmetadata', {
    width: el.video.videoWidth,
    height: el.video.videoHeight,
    readyState: el.video.readyState,
  });
});

el.secure.textContent = String(Boolean(globalThis.isSecureContext));
el.api.textContent = String(Boolean(navigator.mediaDevices?.getUserMedia));
render();

// Programmatic API for Playwright harness (still no automatic permission request).
window.cameraProto = {
  getState: () => ({
    phase: state.phase,
    error: state.error,
    devices: state.devices,
    stream: summarizeStream(state.stream),
    video: {
      width: el.video.videoWidth,
      height: el.video.videoHeight,
      readyState: el.video.readyState,
      paused: el.video.paused,
      hasSrcObject: Boolean(el.video.srcObject),
    },
    startedAt: state.startedAt,
    stoppedAt: state.stoppedAt,
    events: state.events,
  }),
  listDevices: () => refreshDevices('api'),
  enable: (deviceId = null) => enableCamera(deviceId),
  stop: () => stopCamera(),
  supported: () => isSupportedContext(),
  mapCameraError,
};
