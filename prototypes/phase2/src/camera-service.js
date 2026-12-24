// Phase 2 Camera prototype service (isolated, not production code).
// Pure camera lifecycle helpers modelled on MediaDevices; injectable for tests.

export function mapCameraError(error) {
  const name = error?.name || 'UnknownError';
  const userMessages = {
    NotAllowedError: 'Camera permission was denied or blocked by the browser.',
    NotFoundError: 'No camera matching the request was found.',
    NotReadableError: 'The camera is in use or could not be read by the browser.',
    OverconstrainedError: 'The requested camera constraints could not be satisfied.',
    SecurityError: 'Camera access is unavailable in this context (secure context required).',
    AbortError: 'The camera request was aborted by the browser/hardware.',
    InvalidStateError: 'The page is not fully active.',
    NotSupportedError: 'Camera capture is not supported in this browser/context (e.g. headless without a capture device).',
    TypeError: 'Invalid camera request or insecure context (navigator.mediaDevices missing).',
  };
  return {
    name,
    code: name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase(),
    message: error?.message ?? '',
    userMessage: userMessages[name] || 'Camera error.',
  };
}

export function isSupportedContext(mediaDevices = globalThis.navigator?.mediaDevices) {
  return Boolean(globalThis.isSecureContext) && Boolean(mediaDevices?.getUserMedia);
}

export async function listVideoInputs(mediaDevices = navigator.mediaDevices) {
  if (!mediaDevices?.enumerateDevices) throw new TypeError('enumerateDevices unavailable');
  const devices = await mediaDevices.enumerateDevices();
  let index = 0;
  return devices
    .filter((d) => d.kind === 'videoinput')
    .map((d) => ({
      deviceId: d.deviceId || '',
      groupId: d.groupId || '',
      label: d.label || `Camera ${++index}`,
      hasLabel: Boolean(d.label),
    }));
}

export async function startCameraStream({
  deviceId = null,
  mediaDevices = globalThis.navigator?.mediaDevices,
  width = 640,
  height = 480,
} = {}) {
  if (!globalThis.isSecureContext || !mediaDevices?.getUserMedia) {
    const err = new Error('Camera API unavailable: secure context (HTTPS/localhost) required.');
    err.name = 'SecurityError';
    throw err;
  }
  const video = {
    width: { ideal: width },
    height: { ideal: height },
  };
  if (deviceId) video.deviceId = { exact: deviceId };

  const stream = await mediaDevices.getUserMedia({ video, audio: false });
  const track = stream.getVideoTracks()[0] || null;
  return { stream, track };
}

export function stopMediaStream(stream) {
  if (!stream) return { tracks: [], allEnded: true };
  const tracks = typeof stream.getTracks === 'function' ? stream.getTracks() : [];
  for (const track of tracks) {
    try {
      track.stop();
    } catch {
      // ignore
    }
  }
  const summary = tracks.map((t) => ({ kind: t.kind, readyState: t.readyState, label: t.label }));
  return { tracks: summary, allEnded: summary.every((t) => t.readyState === 'ended') };
}

export function summarizeStream(stream) {
  if (!stream) return { present: false, active: false, tracks: [] };
  const tracks = stream.getTracks().map((t) => ({
    kind: t.kind,
    label: t.label,
    readyState: t.readyState,
    enabled: t.enabled,
    muted: t.muted,
    settings: typeof t.getSettings === 'function' ? t.getSettings() : null,
  }));
  return {
    present: true,
    active: stream.active,
    videoTracks: stream.getVideoTracks().length,
    audioTracks: stream.getAudioTracks().length,
    tracks,
  };
}
