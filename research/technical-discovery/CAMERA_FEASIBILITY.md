# FocusMind AI — Camera Feasibility (Phase 2)

| Field | Value |
| --- | --- |
| Phase | 2 — Prototypes de faisabilité isolés |
| Report date | 2026-12-25 (evidence captured 2026-12-24 / 2026-12-25 UTC) |
| Status | Isolated prototype completed; results below are real browser measurements. No production camera code written. |
| Prototype location | `prototypes/phase2/camera.html`, `src/camera-service.js`, `src/camera-page.js` |
| Automated harness | `prototypes/phase2/scripts/run_camera_tests.cjs` |
| Raw evidence | `research/technical-discovery/evidence/phase2/camera_results.json` |
| Test machine | Dell G15 5530 · Intel Core i5-13450HX (10C/16T) · ~24 GB RAM · Windows 11 Home (build 26300) · Integrated Webcam (`0bda:5522`) |
| Browsers used | Playwright Chromium 147.0.7727.15 (fake-device tests) · Microsoft Edge 159.0.4402.78 (real integrated webcam test, headless) |

## 1. What was tested

The camera prototype is a plain HTML/JS page with a small injectable `CameraService` module. It:
- does **not** call `getUserMedia` on page load; camera access is requested only from the explicit “Enable camera” click;
- checks secure context and `navigator.mediaDevices` availability;
- lists video input devices (`enumerateDevices`) and provides a camera selector;
- starts a 640×480 ideal video-only stream (`audio: false`), attaches it to a `<video>` preview, calls `play()` and tracks active state;
- stops all tracks on Stop, clears `srcObject`, marks controls inactive/active correctly and supports restart;
- maps browser errors to structured codes/user messages (`NotAllowedError`, `NotFoundError`, `NotReadableError`, `OverconstrainedError`, `SecurityError`, `AbortError`, `InvalidStateError`, `NotSupportedError`, `TypeError`).

No frames were recorded, stored, uploaded or logged as image data.

## 2. Results (from `camera_results.json`)

### 2.1 Explicit request / initial state
- Initial page state is `idle` with no stream, no video source and no permission request (`beforeClickPhase: "idle"`).
- Clicking **Enable camera** produced the only `request_permission` event in each scenario. This satisfies the “explicit action triggers permission” prototype requirement.
- Browser camera indicator behavior remains browser-controlled as documented by MDN; the prototype adds its own state display/preview.

### 2.2 Real integrated webcam (Microsoft Edge 159, headless)
- Device: **`Integrated Webcam (0bda:5522)`**; permission granted through Playwright `context.grantPermissions(['camera'])` (native permission dialog not visually automated).
- Stream started successfully: 640×480, 30 fps requested/returned settings, video track active; preview reached `readyState = 4` with `videoWidth = 640`, `videoHeight = 480` and attached `srcObject`.
- Start latency from request event to `stream_started`: **≈ 0.77 s** on the recorded run (single run, warm OS—not a statistical benchmark).
- Clicking Stop moved state to `stopped`, released the track and cleared the preview (`hasSrcObject = false`, video dimensions reset to 0).
- No external network requests were made by the prototype.

### 2.3 Fake camera device (Chromium 147, grant path / lifecycle)
Chromium was launched with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream` and `grantPermissions(['camera'])` to exercise the granted lifecycle deterministically without relying on physical hardware:
- Started from explicit click: `fake_device_0`, 640×480 @ 20 fps reported by fake device; preview `readyState=4`, `videoWidth=640`, `videoHeight=480`, `paused=false`.
- `enumerateDevices` returned one labeled video input after permission.
- Stop: state `stopped`; all tracks returned `readyState: "ended"`; `allEnded: true`; preview `srcObject` cleared; stream inactive.
- Restart after stop: returned to `active` cleanly; final cleanup stopped all tracks.
- Zero external requests (`externalRequests: []`).

### 2.4 Device enumeration / camera selection
- Both real and fake tests had exactly **one** video input, so the single-device path was exercised; the multi-camera selector UI/logic exists but **could not be exercised with more than one device** on this machine.
- Fake/no-permission headless run returns no labeled devices until permission is granted; the prototype tolerates empty/label-less lists.

### 2.5 Error handling
| Scenario | Method | Observed prototype state |
| --- | --- | --- |
| No camera granted in plain headless Chromium | Click Enable with no fake device and no real capture support | `error` with `NotSupportedError` → mapped to clear “not supported in this browser/context” message |
| `NotFoundError` | Injected rejection from `getUserMedia` | `error` code `not_found_error`, message “No camera matching the request was found.” |
| `NotReadableError` (camera busy/unreadable) | Injected rejection | `error` code `not_readable_error`, message “The camera is in use or could not be read by the browser.” |
| `NotAllowedError` (permission denied) | Injected rejection | `error` code `not_allowed_error`, message “Camera permission was denied or blocked by the browser.” |

Injected rejections validate the error-mapping and UI state paths; they are **not** a substitute for interacting with the real browser permission prompt. `NotAllowedError` from an actual user clicking “Block” on the native prompt still needs manual/target-browser verification in a later phase.

## 3. Limitations and risks

- **Native permission prompt not automated**: headless Playwright grants/denies programmatically; real prompt UX and “ignore prompt leaves request pending” behavior (documented on MDN) need manual validation in Phase 9 QA.
- **Single camera only**: multi-camera switching logic was not exercised; must be tested on a multi-camera setup.
- **No camera hot-unplug/permission-revocation automation**: the prototype listens for track `ended` and can stop/re-start, but unplug/revoke flows were not automated in this run.
- **Preview timing**: headless browser start latency is environment-dependent; Phase 5/9 should measure cold start and test long-running preview.
- **Low light, exposure and hardware variation**: camera stream itself was verified; image quality effects on face/eye models are covered in `COMPUTER_VISION_FEASIBILITY.md`, not here.
- **Browser coverage**: only Chromium 147 and Edge 159 on Windows were tested; Firefox and Safari camera behavior remains untested (OQ-17).

## 4. Conclusion / Gate 2 camera status

**Camera critical path demonstrated:** explicit permission request, real integrated camera stream with preview, clean track release on stop, restart, error mapping and no external network traffic all worked in the prototype. Camera feasibility is **PASS with documented limitations** (native permission UX, multi-camera, unplug/revoke, other browsers pending later validation).
