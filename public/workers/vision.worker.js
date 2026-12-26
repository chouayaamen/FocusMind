/*
 * FocusMind AI — Phase 5 classic Vision Worker.
 *
 * Classic (non-module) worker is required because @mediapipe/tasks-vision 1.5.0 loads its
 * Emscripten WASM factory via importScripts(); ES-module workers fail with "ModuleFactory not set."
 * No DOM access, no persistence, no image retention: frames are processed transiently and the
 * ImageBitmap is closed in a finally block. Returns only compact structured observations.
 *
 * Protocol: fm-vision-v1 (see src/domain/vision.ts, docs/architecture/ARCHITECTURE.md §4.2).
 */
(function () {
  'use strict';

  var PROTOCOL = 'fm-vision-v1';
  var ALLOWED_ASSET_PREFIXES = ['/wasm/mediapipe/', '/models/'];
  var BUNDLE_PATH = '/wasm/mediapipe/vision_bundle.js';

  // ---- Defence-in-depth local network guard (CSP connect-src 'self' is primary, ADR-0005) ----
  var blockedNetworkAttempts = 0;

  function toUrl(input) {
    var raw;
    if (typeof input === 'string') {
      raw = input;
    } else if (input && typeof input === 'object' && 'url' in input) {
      raw = String(input.url);
    } else {
      raw = String(input);
    }
    return new URL(raw, self.location.href);
  }

  function isAllowedUrl(input) {
    try {
      var url = toUrl(input);
      if (url.protocol === 'data:' || url.protocol === 'blob:') return true;
      return url.origin === self.location.origin;
    } catch (_error) {
      return false;
    }
  }

  function isAllowedWebSocketUrl(input) {
    try {
      var base = new URL(self.location.href);
      var url = toUrl(input);
      if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return isAllowedUrl(input);
      var urlPort = url.port || (url.protocol === 'wss:' ? '443' : '80');
      var basePort = base.port || (base.protocol === 'https:' ? '443' : '80');
      return url.hostname === base.hostname && urlPort === basePort;
    } catch (_error) {
      return false;
    }
  }

  function makeBlockedError(input) {
    var error = new Error(
      'Non-local network request blocked by FocusMind network guard: ' + String(input),
    );
    error.name = 'NETWORK_BLOCKED';
    return error;
  }

  if (typeof self.fetch === 'function') {
    var originalFetch = self.fetch.bind(self);
    self.fetch = function guardedFetch(input, init) {
      if (!isAllowedUrl(input)) {
        blockedNetworkAttempts += 1;
        return Promise.reject(makeBlockedError(input));
      }
      return originalFetch(input, init);
    };
  }

  if (typeof self.XMLHttpRequest !== 'undefined' && self.XMLHttpRequest.prototype) {
    var originalXhrOpen = self.XMLHttpRequest.prototype.open;
    self.XMLHttpRequest.prototype.open = function guardedOpen(method, url) {
      if (!isAllowedUrl(url)) {
        blockedNetworkAttempts += 1;
        throw makeBlockedError(url);
      }
      return originalXhrOpen.apply(this, arguments);
    };
  }

  if (typeof self.importScripts === 'function') {
    var originalImportScripts = self.importScripts.bind(self);
    self.importScripts = function guardedImportScripts() {
      for (var i = 0; i < arguments.length; i += 1) {
        if (!isAllowedUrl(arguments[i])) {
          blockedNetworkAttempts += 1;
          throw makeBlockedError(arguments[i]);
        }
      }
      return originalImportScripts.apply(null, arguments);
    };
  }

  if (typeof self.WebSocket !== 'undefined') {
    var OriginalWebSocket = self.WebSocket;
    var GuardedWebSocket = function GuardedWebSocket(url, protocols) {
      if (!isAllowedWebSocketUrl(url)) {
        blockedNetworkAttempts += 1;
        throw makeBlockedError(url);
      }
      return protocols === undefined
        ? new OriginalWebSocket(url)
        : new OriginalWebSocket(url, protocols);
    };
    GuardedWebSocket.prototype = OriginalWebSocket.prototype;
    Object.setPrototypeOf(GuardedWebSocket, OriginalWebSocket);
    self.WebSocket = GuardedWebSocket;
  }

  // Load the pinned MediaPipe classic bundle from our own origin (no CDN).
  self.importScripts(BUNDLE_PATH);
  var MediaPipeVision = self.Vision;
  if (!MediaPipeVision) {
    throw new Error('Local MediaPipe Vision bundle failed to load.');
  }
  var FaceLandmarker = MediaPipeVision.FaceLandmarker;
  var FilesetResolver = MediaPipeVision.FilesetResolver;
  var ObjectDetector = MediaPipeVision.ObjectDetector;

  // ---- Pure metrics helpers (mirrored and unit-tested in src/domain/face-metrics.ts & phone-metrics.ts) ----
  var EYES = {
    a: { corners: [33, 133], upper: [159, 158], lower: [145, 153] },
    b: { corners: [362, 263], upper: [386, 385], lower: [374, 380] },
  };

  function dist2d(p, q) {
    if (!p || !q || typeof p.x !== 'number' || typeof p.y !== 'number') return null;
    if (typeof q.x !== 'number' || typeof q.y !== 'number') return null;
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function earForEye(landmarks, eye) {
    var maxIndex = Math.max.apply(null, eye.corners.concat(eye.upper, eye.lower));
    if (landmarks.length <= maxIndex) return null;
    var horizontal = dist2d(landmarks[eye.corners[0]], landmarks[eye.corners[1]]);
    if (!horizontal) return null;
    var v1 = dist2d(landmarks[eye.upper[0]], landmarks[eye.lower[0]]);
    var v2 = dist2d(landmarks[eye.upper[1]], landmarks[eye.lower[1]]);
    if (v1 === null || v2 === null) return null;
    return (v1 + v2) / (2 * horizontal);
  }

  function computeEar(landmarks) {
    var earA = earForEye(landmarks, EYES.a);
    var earB = earForEye(landmarks, EYES.b);
    var valid = [earA, earB].filter(function (value) {
      return typeof value === 'number' && Number.isFinite(value);
    });
    return {
      earA: earA,
      earB: earB,
      earAvg: valid.length
        ? valid.reduce(function (sum, value) {
            return sum + value;
          }, 0) / valid.length
        : null,
    };
  }

  function extractBlendshapeMap(result) {
    var faceShapes = result && result.faceBlendshapes && result.faceBlendshapes[0];
    var categories = (faceShapes && faceShapes.categories) || [];
    var map = {};
    for (var i = 0; i < categories.length; i += 1) {
      var item = categories[i];
      if (item && typeof item.categoryName === 'string' && typeof item.score === 'number') {
        map[item.categoryName] = item.score;
      }
    }
    return map;
  }

  /**
   * Row-major 4x4 facial transformation matrix from MediaPipe (verified Phase 2/5):
   * upper-left 3x3 rotation, translation in the last row. Cautious yaw/pitch/roll estimate
   * only — optional experimental indicator, sensitive to roll/yaw conventions and occlusion.
   */
  function computeHeadPose(matrix) {
    if (!matrix) return null;
    var data = null;
    if (Array.isArray(matrix)) {
      data = matrix;
    } else if (
      matrix.rows === 4 &&
      matrix.columns === 4 &&
      matrix.data &&
      Array.isArray(matrix.data)
    ) {
      data = matrix.data;
    }
    if (!data || data.length !== 16) return null;
    for (var i = 0; i < 16; i += 1) {
      if (typeof data[i] !== 'number' || !Number.isFinite(data[i])) return null;
    }
    var toDeg = function (radians) {
      return (radians * 180) / Math.PI;
    };
    var round1 = function (value) {
      return Math.round(value * 10) / 10;
    };
    var yaw = toDeg(Math.atan2(data[2], data[10]));
    var pitch = toDeg(Math.atan2(data[9], data[10]));
    var roll = toDeg(Math.atan2(data[4], data[0]));
    if (![yaw, pitch, roll].every(Number.isFinite)) return null;
    return {
      yawDeg: round1(yaw),
      pitchDeg: round1(pitch),
      rollDeg: round1(roll),
      reliable: Math.abs(yaw) <= 80 && Math.abs(pitch) <= 60 && Math.abs(roll) <= 90,
    };
  }

  function round(value, digits) {
    var factor = Math.pow(10, digits);
    return Math.round(value * factor) / factor;
  }

  // Canonical MediaPipe FaceMesh eye-ring loops (subject's right/left eye). Used only to
  // render the live local overlay; coordinates stay normalized 0..1 and are never persisted.
  var EYE_CONTOUR_INDICES = {
    right: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
    left: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466],
  };

  function extractEyeContours(landmarks) {
    if (!landmarks || landmarks.length < 468) return null;
    var readLoop = function (indices) {
      var points = [];
      for (var i = 0; i < indices.length; i += 1) {
        var point = landmarks[indices[i]];
        if (
          !point ||
          typeof point.x !== 'number' ||
          typeof point.y !== 'number' ||
          !Number.isFinite(point.x) ||
          !Number.isFinite(point.y)
        ) {
          return null;
        }
        points.push({
          x: round(Math.min(1, Math.max(0, point.x)), 4),
          y: round(Math.min(1, Math.max(0, point.y)), 4),
        });
      }
      return points;
    };
    var left = readLoop(EYE_CONTOUR_INDICES.left);
    var right = readLoop(EYE_CONTOUR_INDICES.right);
    if (!left || !right) return null;
    return { left: left, right: right };
  }

  function summarizeFace(result, inferenceMs) {
    var faceCount = (result && result.faceLandmarks && result.faceLandmarks.length) || 0;
    if (faceCount === 0) {
      return {
        status: 'absent',
        faceCount: 0,
        eyeBlinkLeft: null,
        eyeBlinkRight: null,
        eyeBlinkAvg: null,
        earAvg: null,
        earA: null,
        earB: null,
        poseMatrixPresent: false,
        headPose: null,
        inferenceMs: round(inferenceMs, 2),
        eyeContours: null,
      };
    }
    var landmarks = result.faceLandmarks[0] || [];
    var shapes = extractBlendshapeMap(result);
    var eyeBlinkLeft = typeof shapes.eyeBlinkLeft === 'number' ? shapes.eyeBlinkLeft : null;
    var eyeBlinkRight = typeof shapes.eyeBlinkRight === 'number' ? shapes.eyeBlinkRight : null;
    var eyeScores = [eyeBlinkLeft, eyeBlinkRight].filter(function (value) {
      return typeof value === 'number';
    });
    var eyeBlinkAvg = eyeScores.length
      ? eyeScores.reduce(function (a, b) {
          return a + b;
        }, 0) / eyeScores.length
      : null;
    var ear = computeEar(landmarks);
    var matrix =
      result && result.facialTransformationMatrixes
        ? result.facialTransformationMatrixes[0] || null
        : null;
    return {
      status: 'detected',
      faceCount: faceCount,
      eyeBlinkLeft: eyeBlinkLeft,
      eyeBlinkRight: eyeBlinkRight,
      eyeBlinkAvg: eyeBlinkAvg,
      earAvg: ear.earAvg,
      earA: ear.earA,
      earB: ear.earB,
      poseMatrixPresent: Boolean(matrix),
      headPose: computeHeadPose(matrix),
      inferenceMs: round(inferenceMs, 2),
      eyeContours: extractEyeContours(landmarks),
    };
  }

  function summarizePhone(result, inferenceMs, threshold, width, height) {
    var detections = (result && result.detections) || [];
    var maxScore = 0;
    var bestBox = null;
    var safeWidth = typeof width === 'number' && width > 0 ? width : null;
    var safeHeight = typeof height === 'number' && height > 0 ? height : null;
    for (var i = 0; i < detections.length; i += 1) {
      var detection = detections[i];
      var categories = (detection && detection.categories) || [];
      for (var j = 0; j < categories.length; j += 1) {
        var category = categories[j];
        var name = category && (category.categoryName || category.displayName);
        if (
          name === 'cell phone' &&
          typeof category.score === 'number' &&
          category.score > maxScore
        ) {
          maxScore = category.score;
          var box = (detection && detection.boundingBox) || null;
          if (box && safeWidth !== null && safeHeight !== null) {
            var x = Math.min(Math.max(box.originX || 0, 0), safeWidth);
            var y = Math.min(Math.max(box.originY || 0, 0), safeHeight);
            var w = Math.max(0, box.width || 0);
            var h = Math.max(0, box.height || 0);
            bestBox = {
              xMin: round(Math.min(1, Math.max(0, x / safeWidth)), 4),
              yMin: round(Math.min(1, Math.max(0, y / safeHeight)), 4),
              xMax: round(Math.min(1, Math.max(0, (x + w) / safeWidth)), 4),
              yMax: round(Math.min(1, Math.max(0, (y + h) / safeHeight)), 4),
            };
          } else {
            bestBox = null;
          }
        }
      }
    }
    return {
      detected: maxScore >= threshold,
      maxScore: round(maxScore, 4),
      box: bestBox,
      inferenceMs: round(inferenceMs, 2),
    };
  }

  // ---- Worker state ----
  var config = null;
  var faceAnalyzer = null;
  var objectDetector = null;
  var videoTimestampMs = 0;
  var lastCapturedAt = null;

  function makeWorkerError(code, message, recoverable) {
    return {
      code: code,
      message: String(message || code),
      recoverable: recoverable !== false,
    };
  }

  function isValidConfigPath(value, allowedPrefixes) {
    if (typeof value !== 'string' || value.length === 0) return false;
    try {
      var url = new URL(value, self.location.href);
      if (url.origin !== self.location.origin) return false;
      return allowedPrefixes.some(function (prefix) {
        return url.pathname.indexOf(prefix) === 0;
      });
    } catch (_error) {
      return false;
    }
  }

  function validateConfig(input) {
    if (!input || typeof input !== 'object') throw new Error('Missing worker configuration.');
    if (input.delegate !== 'CPU') {
      throw new Error('Only the CPU delegate is supported (ADR-0003/0004).');
    }
    var wasmBase = String(input.wasmBaseUrl || '').replace(/\/+$/, '');
    if (!isValidConfigPath(wasmBase + '/', ['/wasm/mediapipe/'])) {
      throw new Error('Invalid or non-local MediaPipe WASM base URL.');
    }
    if (!isValidConfigPath(input.faceModelUrl, ALLOWED_ASSET_PREFIXES)) {
      throw new Error('Invalid or non-local face model URL.');
    }
    if (!isValidConfigPath(input.phoneModelUrl, ALLOWED_ASSET_PREFIXES)) {
      throw new Error('Invalid or non-local phone model URL.');
    }
    var confidence = input.faceConfidence || {};
    var numberOr = function (value, fallback) {
      return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
    };
    return {
      wasmBaseUrl: wasmBase,
      faceModelUrl: input.faceModelUrl,
      phoneModelUrl: input.phoneModelUrl,
      faceConfidence: {
        detection: numberOr(confidence.detection, 0.5),
        presence: numberOr(confidence.presence, 0.5),
        tracking: numberOr(confidence.tracking, 0.5),
      },
      phoneScoreThreshold: Math.min(1, Math.max(0, numberOr(input.phoneScoreThreshold, 0.2))),
    };
  }

  function createFaceAnalyzer() {
    var landmarker = null;
    return {
      init: async function (cfg, fileset) {
        landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: cfg.faceModelUrl, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          minFaceDetectionConfidence: cfg.faceConfidence.detection,
          minFacePresenceConfidence: cfg.faceConfidence.presence,
          minTrackingConfidence: cfg.faceConfidence.tracking,
        });
      },
      observe: function (bitmap, timestampMs) {
        var startedAt = performance.now();
        var result = landmarker.detectForVideo(bitmap, timestampMs);
        return summarizeFace(result, performance.now() - startedAt);
      },
      close: function () {
        if (landmarker) {
          try {
            landmarker.close();
          } catch (_error) {
            // ignore cleanup errors
          }
        }
        landmarker = null;
      },
    };
  }

  function createObjectDetector() {
    var detector = null;
    return {
      init: async function (cfg, fileset) {
        detector = await ObjectDetector.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: cfg.phoneModelUrl, delegate: 'CPU' },
          runningMode: 'IMAGE',
          scoreThreshold: 0.01,
          maxResults: 20,
        });
      },
      observe: function (bitmap, width, height) {
        var startedAt = performance.now();
        var result = detector.detect(bitmap);
        return summarizePhone(
          result,
          performance.now() - startedAt,
          config.phoneScoreThreshold,
          width,
          height,
        );
      },
      close: function () {
        if (detector) {
          try {
            detector.close();
          } catch (_error) {
            // ignore cleanup errors
          }
        }
        detector = null;
      },
    };
  }

  // ---- Initialization ----
  async function initTasks(rawConfig) {
    var cfg = validateConfig(rawConfig);
    var totalStart = performance.now();
    var fileset = await FilesetResolver.forVisionTasks(cfg.wasmBaseUrl);
    var face = createFaceAnalyzer();
    var phone = createObjectDetector();

    var faceStart = performance.now();
    await face.init(cfg, fileset);
    var faceInitMs = performance.now() - faceStart;

    var phoneInitMs = 0;
    try {
      var phoneStart = performance.now();
      await phone.init(cfg, fileset);
      phoneInitMs = performance.now() - phoneStart;
    } catch (error) {
      face.close();
      throw error;
    }

    faceAnalyzer = face;
    objectDetector = phone;
    config = cfg;
    videoTimestampMs = 0;
    lastCapturedAt = null;
    return {
      initMs: round(performance.now() - totalStart, 2),
      faceInitMs: round(faceInitMs, 2),
      phoneInitMs: round(phoneInitMs, 2),
      workerProtocol: 'classic',
    };
  }

  function closeTasks() {
    if (faceAnalyzer) faceAnalyzer.close();
    if (objectDetector) objectDetector.close();
    faceAnalyzer = null;
    objectDetector = null;
    config = null;
    lastCapturedAt = null;
    videoTimestampMs = 0;
  }

  function postIssue(requestId, error, frameId) {
    self.postMessage({
      protocol: PROTOCOL,
      type: 'issue',
      ...(requestId ? { requestId: requestId } : {}),
      error: error,
      ...(frameId !== undefined ? { frameId: frameId } : {}),
    });
  }

  async function processFrame(msg) {
    var bitmap = msg.bitmap;
    if (!faceAnalyzer || !objectDetector || !config) {
      if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      postIssue(
        undefined,
        makeWorkerError('VISION_MODEL_UNAVAILABLE', 'Vision models are not initialized.', false),
        msg.frameId,
      );
      return;
    }

    var startedAt = performance.now();
    var face = null;
    var phone = null;
    var issues = [];

    if (lastCapturedAt === null) {
      videoTimestampMs = 0;
    } else {
      // MediaPipe VIDEO mode requires strictly increasing timestamps (ms).
      videoTimestampMs += Math.min(1000, Math.max(1, msg.capturedAt - lastCapturedAt));
    }
    lastCapturedAt = msg.capturedAt;

    try {
      try {
        face = faceAnalyzer.observe(bitmap, videoTimestampMs);
      } catch (error) {
        issues.push({
          code: 'FACE_INFERENCE_FAILED',
          recoverable: true,
          message: String((error && error.message) || error),
        });
      }
      try {
        phone = objectDetector.observe(bitmap, msg.width, msg.height);
      } catch (error) {
        issues.push({
          code: 'PHONE_INFERENCE_FAILED',
          recoverable: true,
          message: String((error && error.message) || error),
        });
      }
    } finally {
      try {
        if (bitmap && typeof bitmap.close === 'function') bitmap.close();
      } catch (_closeError) {
        // ignore
      }
    }

    var processedAt = Date.now();
    self.postMessage({
      protocol: PROTOCOL,
      type: 'observation',
      observation: {
        protocol: PROTOCOL,
        sessionId: msg.sessionId,
        generation: msg.generation,
        frameId: msg.frameId,
        capturedAt: msg.capturedAt,
        processedAt: processedAt,
        processingMs: round(performance.now() - startedAt, 2),
        face: face,
        phone: phone,
        issues: issues,
      },
      meta: {
        frameId: msg.frameId,
        roundTripMs: round(Math.max(0, processedAt - msg.capturedAt), 2),
        lastFaceInferenceMs: face ? face.inferenceMs : null,
        lastPhoneInferenceMs: phone ? phone.inferenceMs : null,
      },
    });
  }

  // Frames are processed strictly one at a time (no internal queue; client keeps 1 in flight).
  var frameChain = Promise.resolve();

  self.onmessage = function (event) {
    var msg = event.data;
    if (!msg || msg.protocol !== PROTOCOL) {
      postIssue(
        undefined,
        makeWorkerError('VISION_PROTOCOL_ERROR', 'Invalid worker message.', false),
      );
      return;
    }

    if (msg.type === 'init') {
      initTasks(msg.config)
        .then(function (info) {
          self.postMessage({
            protocol: PROTOCOL,
            type: 'ready',
            requestId: msg.requestId,
            info: info,
          });
        })
        .catch(function (error) {
          var message = String((error && error.message) || error);
          var blocked =
            (error && error.name === 'NETWORK_BLOCKED') || message.indexOf('blocked') >= 0;
          postIssue(
            msg.requestId,
            makeWorkerError(
              blocked ? 'VISION_ASSET_NETWORK_BLOCKED' : 'VISION_MODEL_LOAD_FAILED',
              message,
              false,
            ),
          );
        });
      return;
    }

    if (msg.type === 'frame') {
      frameChain = frameChain
        .then(function () {
          return processFrame(msg);
        })
        .catch(function (error) {
          try {
            if (msg.bitmap && typeof msg.bitmap.close === 'function') msg.bitmap.close();
          } catch (_closeError) {
            // ignore
          }
          postIssue(
            undefined,
            makeWorkerError('VISION_FRAME_FAILED', String((error && error.message) || error), true),
            msg.frameId,
          );
        });
      return;
    }

    if (msg.type === 'shutdown') {
      frameChain = frameChain.then(function () {
        closeTasks();
        self.postMessage({
          protocol: PROTOCOL,
          type: 'shutdown-complete',
          requestId: msg.requestId,
        });
      });
      return;
    }

    postIssue(
      undefined,
      makeWorkerError('VISION_PROTOCOL_ERROR', 'Unknown worker message type.', false),
    );
  };

  // Diagnostic accessor for validation harnesses (counts only, never data).
  self.__focusmindWorkerDiagnostics = function () {
    return { blockedNetworkAttempts: blockedNetworkAttempts };
  };
})();
