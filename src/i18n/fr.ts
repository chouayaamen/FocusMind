/**
 * English UI copy — default locale (exported as `fr` to preserve existing
 * imports; centralized keys so additional locales can be added without redesign).
 * Technical event identifiers remain English in domain contracts; user-facing copy is English.
 */
export const fr = {
  app: {
    name: 'FocusMind AI',
    tagline: 'Stay focused. Study smarter.',
    phaseBadge: 'Phase 7 · Sessions, storage and analytics',
    localBadge: '100% local · no image uploaded',
    privacySidebarNote:
      'Video processing stays in your browser. No image or video is sent to a server.',
  },
  nav: {
    label: 'Main navigation',
    skipToContent: 'Skip to main content',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    dashboard: 'Dashboard',
    session: 'Study session',
    analytics: 'Analytics',
    history: 'History',
    coach: 'AI Coach',
    settings: 'Settings',
  },
  demo: {
    badge: 'Demo',
  },
  storage: {
    regionLabel: 'Local storage status',
    initializing: 'Initialising local storage…',
    ready: 'Local storage ready — your sessions are saved in this browser.',
    degraded:
      'Local storage unavailable — your sessions will not be saved while the issue persists.',
    retry: 'Retry initialisation',
    loadingData: 'Loading local data…',
    loadError: 'Could not load local data.',
    retryLoad: 'Retry',
    recoveredNotice:
      '{count} interrupted session(s) were recovered from the last checkpoint and added to history.',
    recoveredNoticeTitle: 'Recovered sessions',
  },
  storageErrors: {
    STORAGE_UNAVAILABLE:
      'Local storage (IndexedDB) is not available in this browser. Your data cannot be saved.',
    STORAGE_OPEN_FAILED:
      'Could not open local storage. Another tab or another version of the app may be using the database; no data was deleted.',
    STORAGE_MIGRATION_FAILED:
      'Updating local storage failed. Existing data is preserved; export it if possible before trying again.',
    STORAGE_QUOTA_EXCEEDED:
      'Local storage is full. Export and then delete old sessions to free up space.',
    STORAGE_WRITE_FAILED:
      'Saving locally failed. The session continues in memory but is not saved.',
    STORAGE_READ_FAILED: 'Reading local data failed. Try again or reload the app.',
    STORAGE_DELETE_FAILED: 'Deleting local data failed. Try again.',
    EXPORT_FAILED: 'Exporting local data failed. Try again.',
  },
  alerts: {
    regionLabel: 'Session visual alerts',
    closeLabel: 'Close alert',
    titles: {
      phone_detected: 'Phone detected',
      eyes_closed_prolonged: 'Prolonged eye closure',
      face_absent: 'Face not detected',
      head_orientation_changed: 'Head orientation (optional indicator)',
    },
    messages: {
      phone_detected:
        'A phone is visible in the camera field of view. This does not mean it is being used.',
      eyes_closed_prolonged:
        'Eyes observed closed for at least 1.5 s. Behavioural observation, not a diagnosis.',
      face_absent:
        'No face detected: facial indicators are suspended. This is not counted as a distraction.',
      head_orientation_changed:
        'Optional head orientation indicator — never interpreted as a distraction.',
    },
    sound: {
      played: 'Sound played.',
      failed_not_unlocked:
        'Sound unavailable: enable sound through an explicit action in settings.',
      failed_other: 'Sound unavailable (playback failed) — the visual alert remains displayed.',
      not_configured: 'Visual alert only.',
    },
    channels: {
      shown: 'Shown',
      played: 'Played',
      failed_not_unlocked: 'Failed — sound not enabled',
      failed_other: 'Playback failed',
      not_configured: 'Not configured',
      suppressed_cooldown: 'Suppressed (cooldown)',
      suppressed_duplicate: 'Suppressed (duplicate)',
    },
  },
  score: {
    title: 'Focus score',
    availableBadge: 'Behavioural estimate',
    partialBadge: 'Partial estimate',
    insufficientBadge: 'Insufficient data',
    insufficientBody:
      'The score is only calculated after at least {minActive} of active time. It is a behavioural estimate, never a measure of attention.',
    partialNote:
      'Face component unavailable ({reasons}): only the visible phone is taken into account, with weights renormalised to 100.',
    liveNote:
      'Provisional preview — ongoing events are projected; the final score is calculated at the end of the session.',
    finalNote: 'Final score for this session, saved locally.',
    recoveredNote:
      'Recovered interrupted session: score recalculated from the last checkpoint, without extrapolating unobserved time.',
    reasons: {
      face_observed_below_min_ms: 'insufficient face-observed time',
      face_coverage_below_min_ratio: 'insufficient face observation coverage',
      face_component_available: 'face component available',
    },
    formulaLabel: 'Formula {version}',
    computedAtLabel: 'Computed at {time}',
    componentsTitle: 'Score components',
    componentsDescription:
      'Everything is calculated from confirmed events and observation coverage; no hidden penalties.',
    notAvailable: '—',
    stats: {
      activeTime: 'Active time',
      faceObserved: 'Face-observed time',
      coverage: 'Face coverage',
      phoneDetected: 'Phone-visible time',
      eyesClosed: 'Prolonged eye closure time',
      phoneExposure: 'Phone exposure',
      eyeExposure: 'Eye closure exposure',
      effectiveWeights: 'Effective weights',
      weightsValue: 'Phone {phone}% · Eyes {eyes}%',
      penaltyPhone: 'Points removed — phone',
      penaltyEyes: 'Points removed — eyes',
      penaltyTotal: 'Total points removed',
      estimatedFocusTime: 'Estimated focus time (derived)',
      alertCount: 'Alerts issued',
      eventsCount: 'Confirmed events counted',
      eventsValue: 'Phone {phone} · Eyes {eyes} · Face absent {face} · Orientation {head}',
    },
  },
  sessionErrors: {
    SESSION_VIDEO_UNAVAILABLE:
      'The local video stream is unavailable for sampling. Reload the page and try again.',
    SESSION_ALREADY_ACTIVE: 'A session is already in progress. End it before starting a new one.',
    SESSION_LOCKED_BY_OTHER_TAB:
      'A session is already active in another tab. End it before starting a new one here.',
    SESSION_INVALID_DRAFT: 'Session information is incomplete or invalid.',
    SESSION_INVALID_TRANSITION: 'This action is not possible in the current session state.',
    UNEXPECTED_ERROR: 'An unexpected error occurred during the session.',
  },
  common: {
    demoValue: 'Demo value',
    notAvailableYet: 'Available in a later phase',
    scoreDisclaimer:
      'Behavioural estimate based on observed events. Does not measure attention, fatigue or mental state.',
    scorePartial: 'Partial estimate',
    scoreInsufficient: 'Insufficient data',
    minutes: 'min',
    outOf100: '/ 100',
    estimatedFocusTime: 'Estimated focus time',
    notAvailable: '—',
  },
  errors: {
    boundaryTitle: 'An unexpected error occurred',
    boundaryBody:
      'The page could not be displayed. Your local data is not affected by this error. Reload the app to try again.',
    reload: 'Reload the app',
    routeTitle: 'Page not found',
    routeBody: 'The requested page does not exist or has been moved.',
    backHome: 'Back to dashboard',
  },
  loading: {
    label: 'Loading page…',
  },
  landing: {
    navLabel: 'Site navigation',
    nav: {
      features: 'Features',
      privacy: 'Privacy',
      faq: 'FAQ',
    },
    openDashboard: 'Open dashboard',
    startFocusing: 'Start focusing',
    registerCta: 'Register',
    signInCta: 'Sign in',
    eyebrow: 'Your private focus companion',
    titleLine1: 'Your window',
    titleLine2Before: 'to ',
    titleLine2Accent: 'focus.',
    subtitle:
      'A calm view of your session, an explainable score, and Lumi riding along. Your camera and history stay in this browser.',
    secondaryCta: 'See how it works',
    trust: 'Camera stays local · no webcam uploads',
    bubbleIdle: 'READY TO FOCUS?',
    bubbleCelebrate: "LET'S GO!",
    chipLabel: 'Session in progress',
    chipValue: 'Maths · 24:12',
    features: {
      title: 'Quiet by design.',
      items: [
        {
          title: 'Your camera stays local',
          body: 'Video is analysed inside your browser during a session. No frame or video is ever uploaded.',
        },
        {
          title: 'A score that explains itself',
          body: 'The Focus Score is a behavioural estimate: its components and limits stay visible.',
        },
        {
          title: 'A deterministic coach',
          body: 'Practical suggestions grounded in your local sessions — no external LLM, no invented data.',
        },
      ],
    },
    privacy: {
      title: 'Your data stays on board.',
      body: 'Cloud identity. Local intelligence. Your sessions and settings live in this browser, on this device. No webcam uploads, no tracking — export or delete your data anytime.',
      chips: ['Camera stays local', 'Local session history', 'Cloud identity only', 'No trackers'],
    },
    faq: {
      title: 'Good to know',
      items: [
        {
          question: 'Do I need an account?',
          answer:
            'Yes — a lightweight account for sign-in and cloud identity. Your focus sessions and camera observations stay on this device.',
        },
        {
          question: 'Where are my sessions stored?',
          answer:
            'In this browser’s local storage, separated per account. You can export or delete them in Settings.',
        },
        {
          question: 'What does the Focus Score measure?',
          answer:
            'It is a behavioural estimate based on confirmed observations and how much of the session was observed. It is not a measure of attention, fatigue or mental state, and not a medical device.',
        },
        {
          question: 'Is my camera data sent to an AI?',
          answer:
            'No. Frames are analysed on-device and discarded. The coach is local and deterministic — no external LLM is connected.',
        },
      ],
    },
    footerTagline: 'Stay focused. Study smarter.',
  },
  camera: {
    sectionTitle: 'Camera and local vision',
    sectionDescription:
      'Enable the camera with an explicit click, check the framing, then start local analysis. The stream stays in your browser.',
    previewLabel: 'Live camera preview',
    previewInactiveTitle: 'Camera off',
    previewInactiveBody: 'No image is captured until you enable the camera.',
    requestingTitle: 'Requesting camera permission…',
    requestingBody:
      'Accept the browser prompt to display the preview. The camera is not being analysed yet.',
    activeLabel: 'Camera active — local processing only',
    requestingLabel: 'Requesting permission…',
    inactiveLabel: 'Camera off',
    start: 'Enable camera',
    stop: 'Stop camera',
    unsupportedTitle: 'Camera unavailable',
    unsupportedBody:
      'Video capture requires a compatible browser and a secure context (HTTPS or localhost).',
    deviceLabel: 'Camera to use',
    deviceDefault: 'Browser default camera',
    deviceFallback: 'Camera {index}',
    deviceHint:
      'The camera list becomes more accurate after permission is granted. Stop the camera to change it.',
    deviceRefresh: 'Refresh list',
    framingGuidanceTitle: 'Suggested framing',
    framingGuidance:
      'Place your face in the centre of the frame, with part of your desk visible if possible. A phone is only detected if it is visible in the camera field of view.',
    privacyPoints: [
      'Permission is requested only after an explicit click.',
      'Local analysis in the browser; no image or video is sent.',
      'Immediate stop: all camera tracks are released.',
      'No identity or emotion recognition and no medical diagnosis.',
    ],
    errorTitle: 'The camera could not be enabled',
    globalIndicatorActive: 'Camera active — local processing',
    globalIndicatorRequesting: 'Requesting camera permission…',
    globalStop: 'Stop camera',
    errorLabel: 'Camera error',
    errors: {
      CAMERA_INSECURE_CONTEXT: 'The camera requires a secure context (HTTPS or localhost).',
      CAMERA_NOT_SUPPORTED: 'Camera capture is not supported by this browser.',
      CAMERA_PERMISSION_DENIED:
        'Camera access was denied or blocked. Allow the camera in the browser settings, then try again.',
      CAMERA_NOT_FOUND:
        'No camera matches the selection. Connect a camera or choose the default camera.',
      CAMERA_BUSY_OR_UNREADABLE:
        'The camera is already in use by another application or cannot be read. Close the application concerned and try again.',
      CAMERA_CONSTRAINTS_UNSATISFIED:
        'The selected camera does not support the requested format (640 × 480 ideal). Choose the default camera.',
      CAMERA_TRACK_ENDED:
        'The camera was interrupted or disconnected. Reconnect it if necessary, then enable the camera again.',
      CAMERA_ABORTED: 'The camera access request was cancelled.',
      CAMERA_INVALID_STATE: 'The page is not active. Return to this page and try again.',
      CAMERA_UNKNOWN: 'An unknown error prevented camera access. Try again.',
    },
  },
  vision: {
    title: 'Local vision diagnostics (Phase 5)',
    description:
      'MediaPipe analysis (face, eyes, phone) in a local Web Worker, at 4 frames per second. Observations remain transient in memory and are not recorded.',
    startAnalysis: 'Start local analysis',
    stopAnalysis: 'Stop analysis',
    statusIdle: 'Analysis stopped',
    statusStarting: 'Loading local models…',
    statusRunning: 'Local analysis active',
    statusError: 'Analysis interrupted',
    needsCamera: 'Enable the camera first to start local analysis.',
    startingNote:
      'Loading WASM and self-hosted MediaPipe models (about 18 MB, no external access)…',
    idleHint:
      'Enable the camera then start analysis to display live observations. No image is recorded.',
    idleReadyHint:
      'Camera ready. Start local analysis to display live observations. No image is recorded.',
    waitingFirstFrame: 'Models loaded. Waiting for the first analysed frame…',
    initSummary:
      'Initialisation: {initMs} ms (face {faceMs} ms, phone {phoneMs} ms) — {protocol} worker.',
    workerProtocolClassic: 'classic',
    errorTitle: 'Local analysis could not continue',
    errorHint:
      'The camera was stopped to free resources. Check that the local WASM and model files are present (npm run prepare-assets), then enable the camera again and restart analysis.',
    partialIssueTitle: 'Some analyses of the latest frame failed',
    partialIssueBody:
      'Other results remain displayed; an isolated analysis error is not interpreted as an absence.',
    experimentalNote:
      'Experimental and configurable thresholds (Phase 3): prolonged closure ≥ 1.5 s, 3 positive samples out of 5 for the phone. These values are not scientific truths.',
    notStoredNote:
      'Only confirmed events are saved locally in history; no image or raw observation is kept.',
    tiles: {
      face: {
        title: 'Face',
        detected: 'Detected',
        absent: 'Not detected',
        absentPending: 'Absence being confirmed',
        absentConfirmed: 'Absence confirmed: facial indicators suspended',
        absentNote: 'Face absence is not counted as a distraction.',
      },
      eyes: {
        title: 'Eyes',
        blinkLabel: 'Blinks (smoothed average)',
        earLabel: 'Eye openness (smoothed EAR)',
        open: 'No prolonged closure',
        candidate: 'Closure being confirmed',
        confirmed: 'Eyes closed for a prolonged period (confirmed observation)',
        suspended: 'Indicators suspended (face not detected)',
        note: 'A normal brief blink is never flagged.',
      },
      phone: {
        title: 'Phone visible in camera',
        detected: 'Phone detected (observation)',
        notDetected: 'No confirmed phone',
        windowScoreLabel: 'Max score over window',
        latestScoreLabel: 'Latest score',
        thresholdLabel: 'Threshold',
        note: 'Threshold {threshold} and multi-frame persistence. A visible phone does not imply it is being used; outside the field of view, it is not detected.',
      },
      head: {
        title: 'Head orientation (experimental)',
        disabled: 'Disabled by default',
        toggleLabel: 'Enable the experimental head orientation indicator',
        unavailable: 'Not available on this frame',
        yaw: 'Yaw',
        pitch: 'Pitch',
        roll: 'Roll',
        reliable: 'Indicative reliability: yes',
        unreliable: 'Indicative reliability: limited',
        note: 'Optional indicator, sensitive to angle, glasses and occlusions. It is never interpreted as a distraction and is not included in the score or alerts.',
        disabledNote:
          'Disabled by default. You can enable it for this diagnostic only; this choice is not saved.',
      },
      performance: {
        title: 'Performance and queues',
        faceInference: 'Face inference',
        phoneInference: 'Phone inference',
        roundTrip: 'Round trip',
        framesCaptured: 'Frames analysed',
        framesSkipped: 'Skipped (busy)',
        stale: 'Stale frames skipped',
        workerErrors: 'Worker errors',
        unitMs: 'ms',
      },
    },
    events: {
      title: 'Structured events',
      description:
        'An event is only confirmed after temporal persistence; an isolated detection is not sufficient.',
      empty: 'No confirmed events yet.',
      activeBadge: 'Ongoing',
      endedBadge: 'Ended',
      durationLabel: 'Observed duration',
      confirmedAtLabel: 'Confirmed at',
      details: {
        eyes_closed_prolonged: 'Observed duration: {duration} · threshold {threshold}',
        phone_detected: 'Max score {maxScore} · {samples}/{window} positive samples',
        face_absent: 'Threshold {threshold} · facial indicators suspended',
      },
      types: {
        face_absent: 'Face absent (facial indicators paused)',
        eyes_closed_prolonged: 'Prolonged eye closure',
        phone_detected: 'Phone detected',
      },
    },
    issueCodes: {
      FACE_INFERENCE_FAILED: 'face analysis failed',
      PHONE_INFERENCE_FAILED: 'phone analysis failed',
      FRAME_INVALID: 'invalid frame',
      PHONE_MODEL_UNAVAILABLE: 'phone model unavailable',
      FACE_MODEL_UNAVAILABLE: 'face model unavailable',
    },
    errors: {
      VISION_WORKER_START_FAILED: 'The vision worker could not start.',
      VISION_WORKER_TIMEOUT: 'Loading local models exceeded the maximum delay (15 s).',
      VISION_WORKER_CRASHED: 'The vision worker stopped unexpectedly.',
      VISION_WORKER_NOT_READY: 'The vision worker is not ready.',
      VISION_WORKER_INVALID_STATE: 'The vision worker was not in the expected state.',
      VISION_WORKER_START_CANCELLED: 'Starting the vision worker was cancelled.',
      VISION_WORKER_PROTOCOL_ERROR: 'The vision worker returned an invalid message.',
      VISION_WORKER_SHUTDOWN_TIMEOUT: 'The vision worker did not stop in time.',
      VISION_MODEL_UNAVAILABLE: 'Vision models are not loaded.',
      VISION_MODEL_LOAD_FAILED: 'Loading local models failed.',
      VISION_MODEL_INVALID: 'Local model files are invalid.',
      VISION_FRAME_FAILED: 'Processing a frame failed.',
      VISION_INFERENCE_FAILED: 'Local inference failed.',
      VISION_ASSET_NETWORK_BLOCKED: 'A required local resource was blocked by network protection.',
      NETWORK_BLOCKED: 'A non-local network request was blocked.',
    },
  },
  pages: {
    dashboard: {
      title: 'Dashboard',
      description:
        'Overview of your study: study time, behavioural estimate and recent sessions saved locally.',
      stats: {
        studyTime: 'Study time this week',
        focusScore: 'Weekly focus score',
        sessions: 'Sessions completed this week',
        alerts: 'Alerts issued this week',
      },
      statsHint: {
        studyTime: 'Cumulative active time, current week (Monday to Sunday, local time)',
        focusScore: 'Active-time-weighted average of scored sessions',
        sessions: 'Sessions completed or in error this week',
        alerts: 'Alerts issued during this week’s sessions',
      },
      quickActionsTitle: 'Quick actions',
      quickActionsDescription:
        'Start a new session or view the history and analytics of your local data.',
      startSession: 'Start a session',
      viewHistory: 'View history',
      viewAnalytics: 'View analytics',
      recentSessionsTitle: 'Recent sessions',
      recentSessionsDescription: 'Your latest sessions saved locally.',
      recentSessionsEmptyTitle: 'No sessions saved',
      recentSessionsEmptyBody:
        'Complete a first study session to find it here. Data stays in this browser.',
      weeklyOverviewTitle: 'Weekly overview',
      weeklyOverviewDescription:
        'Active time and estimated focus time per day (current week, local time). Estimated time is derived from the behavioural score.',
      weeklyEmptyTitle: 'No sessions this week',
      weeklyEmptyBody: 'Weekly statistics will appear once your first session ends.',
      scoreBreakdownTitle: 'Weekly score components',
      scoreBreakdownDescription:
        'Exposures calculated over this week’s scored sessions: visible phone and prolonged eye closure, weighted by observation coverage.',
      scoreBreakdownEmpty: 'No scored sessions this week — insufficient data.',
      phoneComponent: 'Phone detected (exposure)',
      eyesComponent: 'Prolonged eye closure (exposure)',
      coverageComponent: 'Face observation coverage',
      scoreStatusAvailable: 'Behavioural estimate',
      scoreStatusPartial: 'Partial estimate',
      scoreStatusInsufficient: 'Insufficient data',
      periodScoreHint: 'Weighted average over {count} scored session(s)',
      partialHint: '{count} partial session(s)',
      unscoredHint: '{count} unscored session(s) excluded',
      seeAlgorithm: 'Behavioural estimate based on confirmed events — does not measure attention.',
    },
    session: {
      title: 'Study session',
      description:
        'Create a session, let the local camera observe your behavioural indicators and review your focus estimate at the end of the session.',
      scopeTitle: 'Scope of this page (Phase 7)',
      scopeBody:
        'The session, alerts and score work for real. The session is saved locally in this browser (IndexedDB) through checkpoints and at the end; nothing is sent online.',
      scopeNote: 'No image or video is sent or kept.',
      formTitle: 'New study session',
      formDescription:
        'Enter a subject and an objective. Duration is optional and only serves as a visual guide.',
      subjectLabel: 'Subject',
      subjectPlaceholder: 'e.g. Mathematics',
      objectiveLabel: 'Objective (optional)',
      objectivePlaceholder: 'e.g. Review chapter 4',
      durationLabel: 'Planned duration in minutes (optional)',
      durationPlaceholder: 'e.g. 25',
      start: 'Start session',
      startingButton: 'Starting…',
      cancelStart: 'Cancel start',
      validationSubject: 'Subject is required (60 characters maximum).',
      validationObjective: 'Objective must not exceed 200 characters.',
      validationDuration:
        'Duration must be a whole number between 1 and 600 minutes, or left empty.',
      cameraTitle: 'Local camera',
      previewLabel: 'Camera preview',
      previewInactiveTitle: 'Camera off',
      previewInactiveBody:
        'The camera only turns on when a session starts and turns off on pause, at the end or on error.',
      previewStartingBody: 'Requesting camera permission and loading local models…',
      previewPausedBody: 'Monitoring paused — the camera is released.',
      framingTip:
        'Frame your face and, if possible, your desk. A phone is only detected if it is visible in the camera field of view.',
      activeTitle: 'Session in progress',
      monitoringActive: 'Monitoring active — local processing',
      monitoringInactive: 'Monitoring inactive',
      elapsedLabel: 'Active time',
      remainingLabel: 'Planned time remaining',
      overtimeLabel: 'Overtime',
      pause: 'Pause',
      resume: 'Resume session',
      end: 'End session',
      stopCamera: 'Stop camera',
      pausedTitle: 'Session paused',
      pausedHint:
        'The camera is released and active time is frozen. Resuming requires an explicit click.',
      pauseReasons: {
        user: 'You paused the session.',
        tab_hidden:
          'Inactive tab — the session was paused automatically. Resume manually to restart the camera.',
        camera_stopped: 'Camera stopped — the session is paused.',
      },
      startingTitle: 'Starting session…',
      startingBody:
        'Allow the camera if the browser asks, then wait for the local models to load (no image leaves the device).',
      resumingTitle: 'Resuming session…',
      resumingBody: 'Reactivating the camera and local analysis.',
      endingTitle: 'Finalising session…',
      endingBody: 'Closing ongoing events and calculating the final score.',
      errorTitle: 'The session was interrupted',
      errorHint:
        'Time spent in error is not counted. You can retry within the same session or abandon it.',
      errorRetry: 'Retry',
      errorDiscard: 'Discard',
      persistenceSaved: 'Saved locally — last checkpoint at {time}.',
      persistencePending: 'Saving locally…',
      persistenceError: 'Local storage error: this session is not saved. {detail}',
      persistenceStatusLabel: 'Local save status',
      plannedDurationLabel: 'Planned duration',
      notSet: 'Not set',
      livePanelTitle: 'Live estimate',
      livePanelDescription:
        'Provisional data updated during the session; the final score is calculated at the end.',
      livePanelIdleBody: 'The score and confirmed events will appear here once the session starts.',
      eventsTitle: 'Confirmed events',
      eventsDescription:
        'Only events confirmed after temporal persistence appear here. An isolated detection triggers neither an event, nor an alert, nor a count.',
      eventsEmpty: 'No confirmed events yet.',
      eventActive: 'Ongoing',
      eventEnded: 'Ended',
      eventTypes: {
        face_absent: 'Face not detected (facial indicators paused)',
        eyes_closed_prolonged: 'Prolonged eye closure',
        phone_detected: 'Phone detected',
        head_orientation_changed: 'Head orientation (optional indicator)',
      },
      eventDetails: {
        eyes_closed_prolonged: 'Observed duration: {duration} · threshold {threshold}',
        phone_detected: 'Max score {maxScore} · {samples}/{window} positive samples',
        face_absent: 'Threshold {threshold} · facial indicators suspended',
        head_orientation_changed: 'Yaw {yaw}° · pitch {pitch}° · roll {roll}° · {reliability}',
      },
      eventReliability: {
        reliable: 'indicative reliability: yes',
        unreliable: 'indicative reliability: limited',
      },
      counters: {
        title: 'Queues and errors',
        frames: 'Frames analysed',
        skipped: 'Skipped (busy)',
        stale: 'Stale frames skipped',
        workerErrors: 'Worker errors',
        alerts: 'Alerts issued',
      },
      completedTitle: 'Session completed',
      completedDescription: 'Session completed — find it in your local history.',
      newSession: 'New session',
      viewInHistory: 'View report in history',
      savedTitle: 'Session saved locally',
      savedBody: 'You can find it in this browser’s history.',
      saveFailedTitle: 'Session not saved',
      saveFailedBody:
        'Local storage failed: the summary remains available below, but it will disappear on reload. {detail}',
      summaryLabel: 'Session details',
      summaryActiveTime: 'Active time',
      summaryPausedTime: 'Paused time',
      summaryAlertsCount: 'Alerts issued',
      summaryAlertsTitle: 'Alerts issued',
      summaryAlertsEmpty: 'No alerts issued during this session.',
      summaryAlertsDescription:
        'Each alert corresponds to one confirmed occurrence; only one alert is issued per occurrence, within the anti-repeat cooldown.',
      summaryEventsEmpty:
        'No confirmed events during this session. A clean observation does not prove the absence of distraction outside the frame.',
      summaryAlertDetails: '{visual} · Sound: {sound}',
      summaryLimitsTitle: 'Limits to keep in mind',
      summaryLimits:
        'The score is a behavioural estimate based only on visible phone and prolonged eye closure, weighted by observation coverage. The camera only sees its field of view: a phone outside the frame or hidden is not detected; glasses, lighting and occlusions influence eye signals. This score does not measure attention and must not be used for important decisions.',
      explainTitle: 'What this page observes',
      explainBody:
        'Only two behaviours influence the score: a phone visible in the camera field of view and prolonged eye closure. A face not detected suspends facial indicators and is never counted as a distraction; head orientation remains an optional indicator disabled by default.',
      explainLimit:
        'Everything stays local: no image or video is sent or kept. Only structured data (session, confirmed events, alerts, metrics) is saved in this browser.',
    },
    analytics: {
      title: 'Analytics',
      description:
        'Trends, study time, observed interruptions and score components from your local sessions.',
      filtersTitle: 'Period and subject',
      periodLabel: 'Period',
      period7d: 'Last 7 days',
      period30d: 'Last 30 days',
      period12w: 'Last 12 weeks',
      subjectLabel: 'Subject',
      allSubjects: 'All subjects',
      summaryTitle: 'Period summary',
      summaryDescription:
        'Active-time-weighted average of scored sessions; unscored sessions are excluded and counted.',
      periodScore: 'Period score',
      periodScoreHint: '{count} scored session(s) · {partial} partial',
      trackedTime: 'Tracked study time',
      trackedTimeHint: 'Sum of active time of closed sessions',
      estimatedFocusTime: 'Estimated focus time',
      estimatedFocusHint: 'Derived from the behavioural score — not a measure of attention',
      sessionsSummary: 'Sessions in the period',
      sessionsSummaryHint: '{unscored} unscored session(s) excluded · {recovered} recovered',
      phoneEvents: '“Phone detected” events',
      eyeEvents: '“Prolonged eye closure” events',
      faceAbsentEvents: 'Periods with no face detected (not penalised)',
      faceAbsentHint: 'Information only — never counted as a distraction',
      alertsIssued: 'Alerts issued',
      weekPrefix: 'Week of',
      coverageLabel: 'Face observation coverage',
      phoneDetectedTime: 'Phone-visible time',
      eyesClosedTime: 'Prolonged eye closure time',
      chartTitle: 'Study time and estimated focus time',
      chartDescription:
        'By day or by week depending on the selected period (local time, week starting on Monday). Estimated time is a behavioural derivative.',
      chartAriaLabel:
        'Chart of tracked study time and estimated focus time for the selected period.',
      chartTableToggle: 'Show period values',
      chartTablePeriod: 'Period',
      chartTableTracked: 'Tracked study time',
      chartTableEstimated: 'Estimated focus time',
      chartTableScore: 'Period score',
      scoreChartTitle: 'Behavioural score by period',
      scoreChartDescription:
        'Each bar is the weighted average of scored sessions in the period (local time).',
      scoreChartEmpty: 'No scored period in this range — insufficient data.',
      scoreChartAriaLabel: 'Chart of behavioural scores by period.',
      interruptionsTitle: 'Observed interruptions',
      interruptionsDescription:
        'Count of confirmed events over the period. An isolated detection triggers neither an alert nor a count.',
      timelineTitle: 'Confirmed events timeline',
      timelineDescription:
        'The most recent confirmed events in the selected period, presented as observations.',
      timelineEmpty: 'No confirmed events in this period.',
      timelineMore: 'Showing {shown} events out of {total}.',
      emptyTitle: 'No sessions in this period',
      emptyBody: 'Complete a session or widen the period to display real statistics.',
      notesTitle: 'Definitions and limits',
      notesBody:
        'Days and weeks are calculated in local time from the session creation date; the ISO week starts on Monday. The period score is the average of session scores weighted by active time; sessions with insufficient data are excluded and counted. Estimated focus time is derived from the behavioural score and does not measure attention.',
    },
    history: {
      title: 'Session history',
      description:
        'Find sessions saved locally, their indicators, their timeline and their explainable reports.',
      filterHeading: 'Filter sessions',
      filterLabel: 'Filter by subject',
      allSubjects: 'All subjects',
      filterHint: 'The filter applies to sessions saved in this browser.',
      listDescription: 'Sessions saved locally, most recent first.',
      tableCaption: 'Sessions saved locally',
      columns: {
        date: 'Date',
        subject: 'Subject',
        duration: 'Active time',
        score: 'Focus score',
        events: 'Events',
        status: 'Status',
        actions: 'Actions',
      },
      statuses: {
        starting: 'Starting',
        active: 'Active',
        paused: 'Paused',
        stopping: 'Finalising',
        completed: 'Completed',
        interrupted: 'Interrupted — recovered',
        error: 'Error',
      },
      eventsSummary: 'Phone: {phone} · Prolonged eye closure: {eyes}',
      scoreInsufficientShort: 'Insufficient data',
      detailAction: 'View report',
      loadMore: 'Load more sessions',
      loading: 'Loading local sessions…',
      loadError: 'Could not load local sessions.',
      emptyTitle: 'No sessions saved',
      emptyBody: 'Complete a study session to find it here. Data stays in this browser.',
      noResultsTitle: 'No sessions for this subject',
      noResultsBody: 'Choose “All subjects” to display other sessions.',
      detailTitle: 'Session report',
      detailDescription:
        'Explainable score, timeline of confirmed events, alerts and session deletion.',
      detailSelectPrompt: 'Select a session to display its detailed report.',
      detailLoading: 'Loading session report…',
      detailError: 'Could not load this session’s report.',
      recoveredBadge: 'Interrupted — recovered',
      recoveredNote:
        'Session interrupted during a close or reload. The score is recalculated from the last checkpoint, without extrapolating unobserved time.',
      errorNote: 'The session was interrupted by an error. Time spent in error is not counted.',
      metaCreatedAt: 'Created on',
      metaStartedAt: 'Started on',
      metaEndedAt: 'Ended on',
      metaLastCheckpoint: 'Last checkpoint',
      metaEndReason: 'End',
      metaEndReasonUser: 'Ended by you',
      metaEndReasonInterrupted: 'Interrupted (recovery)',
      metaInProgress: 'Not completed',
      eventsTitle: 'Confirmed events timeline',
      eventsDescription:
        'Each event is an observation confirmed after temporal persistence; never proof of phone use or a diagnosis.',
      eventsEmpty: 'No confirmed events during this session.',
      alertsTitle: 'Alerts issued',
      alertsDescription:
        'At most one alert per confirmed occurrence, within the anti-repeat cooldown.',
      alertsEmpty: 'No alerts issued during this session.',
      comparisonTitle: 'Compare with another session',
      comparisonDescription: 'Compare this session’s indicators with another saved session.',
      comparisonSelectLabel: 'Session to compare',
      comparisonPrompt: 'Choose another saved session to compare indicators.',
      comparisonNeedsTwo: 'At least two sessions are needed to compare.',
      comparisonDeltaNote: 'Difference = compared session − displayed session.',
      comparisonScoreUnavailable: 'Insufficient data',
      comparisonColumnMetric: 'Indicator',
      comparisonColumnDelta: 'Difference',
      comparedSessionOption: '{date} — {subject} ({datetime})',
      comparisonLabels: {
        score: 'Behavioural score',
        activeTime: 'Active time',
        phoneDetected: 'Phone-visible time',
        eyesClosed: 'Prolonged eye closure time',
        faceCoverage: 'Face coverage',
        phoneEvents: 'Phone events',
        eyeEvents: 'Prolonged eye closure events',
        faceAbsentEvents: 'Periods without a face',
        alerts: 'Alerts issued',
      },
      deleteButton: 'Delete this session',
      deletingLabel: 'Deleting…',
      deleteConfirmTitle: 'Delete this session?',
      deleteConfirmBody:
        'The session, its events and its alerts will be deleted from this browser. Settings are not modified. This action is irreversible.',
      deleteConfirmAction: 'Delete permanently',
      deleteCancel: 'Cancel',
      deleteSuccess: 'Session deleted.',
      deleteDisabledActive: 'End the current session before deleting it.',
      backToDashboard: 'Back to dashboard',
    },
    coach: {
      title: 'AI Coach',
      description:
        'Local, deterministic and explainable summaries and method suggestions, based only on your sessions saved in this browser.',
      localOnlyTitle: 'Local deterministic coach — no external LLM connected',
      localOnlyBody:
        'Recommendations, summaries and assistant answers are computed in your browser from your local data. No data is sent to an external service and no image or video is used. An optional external LLM is not offered in this version.',
      loading: 'Loading your local data for the coach…',
      loadError: 'Could not load the coach’s local data.',
      emptyTitle: 'Not enough data for the coach yet',
      emptyBody:
        'Complete at least one study session to get summaries and recommendations based on your local data. The coach does not invent any data.',
      dailyTitle: 'Today’s summary',
      dailyDescription:
        'Review of sessions completed today (local time), without interpreting your state.',
      dailyNoSessions:
        'No session completed today. Today’s summary will remain empty until you complete a session.',
      dailyStats: {
        sessions: 'Sessions completed',
        activeTime: 'Tracked active time',
        score: 'Score for the day',
        estimatedFocus: 'Estimated focus time',
        phoneEvents: 'Phone events',
        eyeEvents: 'Prolonged eye closure events',
        alerts: 'Alerts issued',
      },
      weeklyTitle: 'Weekly trend',
      weeklyDescription:
        'Current ISO week (Monday to Sunday, local time) compared with the previous week.',
      weeklyNoData: 'No session completed over these weeks — insufficient data for a trend.',
      weeklyCurrentLabel: 'This week',
      weeklyPreviousLabel: 'Previous week',
      weeklyFourTitle: 'Last four weeks',
      weeklyOf: 'Week of {date}',
      weeklyMetricColumn: 'Indicator',
      weeklyDeltaColumn: 'Difference',
      weeklyColumns: {
        week: 'Week of',
        sessions: 'Sessions',
        activeTime: 'Active time',
        score: 'Score',
        phoneEvents: 'Phone',
        eyeEvents: 'Eyes closed',
      },
      weeklyDeltaNote: 'Difference = this week − previous week.',
      recommendationsTitle: 'Recommendations',
      recommendationsDescription:
        'Each suggestion is triggered by a deterministic rule and cites the local sessions and events that justify it. Observation and method suggestion are kept separate.',
      recommendationsEmptyTitle: 'No recommendation triggered',
      recommendationsEmptyBody:
        'The coach’s rules are not triggered by data from the last {days} days. No generic advice is added.',
      observationLabel: 'Observation',
      suggestionLabel: 'Method suggestion',
      sourcesLabel: 'Local sources',
      sourceSession: 'Session of {date} — {subject}',
      sourceEvents: '{count} confirmed event(s) linked',
      viewSession: 'View report',
      rules: {
        phone_visible_repeated: {
          title: 'Phone visible in the field of view',
          observation:
            'Over the last {days} days, {events} confirmed “phone detected” event(s) were observed across {sessionsWithPhone} session(s), for {phoneTime} with a phone visible in the field of view.',
          suggestion:
            'You could try placing the phone outside the camera field of view before starting a session. Reminder: a visible phone does not imply it is being used.',
        },
        eyes_closed_repeated: {
          title: 'Prolonged eye closures observed',
          observation:
            'Over the last {days} days, {events} confirmed “prolonged eye closure” event(s) across {sessionsWithEyes} session(s), for {eyesTime} of observed prolonged closure.',
          suggestion:
            'You could try inserting a short break between two study blocks and checking your study comfort (lighting, posture, distance to the screen). Behavioural observation, not a diagnosis.',
        },
        low_face_coverage: {
          title: 'Face coverage to check',
          observation:
            'Over {sessionsEvaluated} evaluated session(s) in the last {days} days, {sessionsLowCoverage} session(s) had face observation coverage below 50% or a partial score ({partialSessions} partial session(s)).',
          suggestion:
            'You could check the framing (face centred), lighting and camera position before starting. A face not detected is never counted as a distraction.',
        },
        regular_week: {
          title: 'Sessions spread over several days',
          observation:
            'You completed {sessions} session(s) on {daysWithSessions} different days over the last {days} days.',
          suggestion:
            'You could keep this rhythm if it suits you, or adjust it to your availability. This observation does not prejudge your focus.',
        },
        positive_routine: {
          title: 'No penalising event observed',
          observation:
            'Over {sessions} scored session(s) in the last {days} days, the weighted score is {score} / 100, with no confirmed “phone detected” or “prolonged eye closure” event.',
          suggestion:
            'You could keep your current preparation (subject and objective filled in before starting). This score remains a behavioural estimate based on observed events, not a measure of attention.',
        },
      },
      assistantTitle: 'Local assistant',
      assistantDescription:
        'Deterministic answers computed from your local sessions only. No external model, no network request; the assistant states when data is insufficient.',
      assistantInputLabel: 'Your question about your local sessions',
      assistantPlaceholder: 'e.g. Summarise my week',
      assistantSubmit: 'Ask',
      assistantEmpty:
        'Ask a question about your local sessions: daily summary, week, subjects, visible phone, closed eyes, face coverage, score or recommendations.',
      assistantExamplesTitle: 'Example questions',
      assistantExamples: [
        'Summarise my week',
        'How many phone events?',
        'What is my face coverage?',
        'What recommendations are there?',
      ],
      assistantInvalid: 'Enter a question (240 characters maximum).',
      assistantYou: 'You',
      assistantCoach: 'Local coach',
      assistantClear: 'Clear conversation',
      assistantSourcesLabel: 'Local sessions and events used',
      assistantNoExternal: 'Answer produced locally — no data left this browser.',
      assistantSessionFallback: 'Session {id}',
      assistantScoreUnavailable: 'Insufficient data',
      assistant: {
        unknown:
          'I cannot reliably answer that question with the coach’s local rules. Try for example: “Summarise my week”, “How many phone events?”, “What is my face coverage?” or “What recommendations are there?”.',
        noData:
          'I do not yet have enough completed sessions saved to answer that question. No answer or recommendation is invented.',
        dailyNoData: 'No session completed today: the daily summary cannot be produced.',
        weeklyNoData:
          'No session completed this week or the previous week: the weekly trend cannot be calculated.',
        scoreNoData:
          'No scored session in the last {days} days (insufficient data): the period score is not calculated.',
        daily_summary:
          'Today (local time): {sessions} completed session(s), {activeTime} of tracked active time, score for the day {score}, {phoneEvents} phone event(s) and {eyesEvents} prolonged eye closure event(s) observed.',
        weekly_summary:
          'This week: {currentSessions} completed session(s), {currentActiveTime} of active time, score {currentScore}. Previous week: {previousSessions} session(s), {previousActiveTime}, score {previousScore}. Active time difference: {activeDelta}; score difference: {scoreDelta}.',
        phone_observations:
          'Over the last {days} days: {events} confirmed “phone detected” event(s), across {sessionsWithPhone} session(s) out of {sessions} completed session(s), for {phoneTime} with a phone visible in the field of view. This does not mean it is being used; outside the field of view, it is not detected.',
        eyes_observations:
          'Over the last {days} days: {events} confirmed “prolonged eye closure” event(s), across {sessionsWithEyes} session(s) out of {sessions}, for {eyesTime} of observed prolonged closure. Behavioural observation, not a diagnosis.',
        face_coverage:
          'Over the last {days} days: face observation coverage of {coverage} across {sessions} completed session(s); {lowCoverageSessions} session(s) with coverage below 50% or a partial score ({partialSessions} partial). A face not detected is not counted as a distraction.',
        score_summary:
          'Over the last {days} days: period score {score}, calculated over {scoredSessions} scored session(s) (including {partialSessions} partial); {unscoredSessions} session(s) excluded for insufficient data. Behavioural estimate based on observed events — does not measure attention.',
        subject_breakdown:
          'Breakdown of {sessions} completed session(s) over the last {days} days by subject:',
        subjectLine: '{subject}: {sessions} session(s), {activeTime} of active time, score {score}',
        recommendations:
          'Over the last {days} days, {count} recommendation(s) are triggered by local data:',
        recommendationsNone:
          'Over the last {days} days, no recommendation rule is triggered by local data; no generic advice is added.',
      },
      disclaimer:
        'The coach does not claim to know your mental state. Observations rely only on confirmed events and locally saved statistics; suggestions are method ideas, not a diagnosis or a guarantee of results.',
    },
    settings: {
      title: 'Settings',
      description: 'Privacy, alert, camera and local data settings.',
      rulesTitle: 'Experimental rules',
      rulesDescription:
        'These values are experimental assumptions, not scientific truths. Each new session uses an immutable snapshot of these settings.',
      rulesPersistenceNote:
        'Rules and thresholds are saved locally in this browser and applied to new sessions.',
      soundTitle: 'Alert sound',
      soundEnableLabel: 'Allow sound alerts',
      soundHint:
        'Sound only starts after an explicit activation by clicking on this page. Visual alerts are always displayed.',
      soundUnlockNow: 'Enable sound now',
      soundLocked: 'Sound not enabled on this page.',
      soundUnlocked: 'Sound enabled on this page.',
      soundUnlockFailed: 'Could not enable sound in this browser. Alerts will remain visual.',
      volumeLabel: 'Alert volume (0 to 1)',
      alertRulesTitle: 'Per-event alert rules',
      alertRulesNote:
        'A confirmed occurrence triggers only one alert, within the anti-repeat cooldown. Uncertain events never trigger alerts.',
      columns: {
        event: 'Event',
        enabled: 'Alert',
        visual: 'Visual',
        sound: 'Sound',
        cooldown: 'Anti-repeat cooldown',
      },
      cooldownUnit: 's',
      cooldownOptions: [15, 30, 60, 120, 300, 600],
      ruleLabels: {
        phone_detected: 'Phone detected',
        eyes_closed_prolonged: 'Prolonged eye closure',
        face_absent: 'Face not detected',
        head_orientation_changed: 'Head orientation (experimental)',
      },
      thresholdsTitle: 'Time and score thresholds',
      thresholdsDescription:
        'Editable before a session starts; an ongoing session keeps its settings.',
      thresholdsNote:
        'Out-of-range values are automatically brought back within the allowed bounds. Thresholds remain experimental and must be calibrated.',
      thresholdLabels: {
        prolongedClosureMs: 'Prolonged eye closure (ms)',
        faceAbsentConfirmMs: 'Face absence confirmation (ms)',
        phoneScoreThreshold: 'Phone score threshold (0 to 1)',
        phoneMinPositiveSamples: 'Required positive phone samples',
        phoneWindowSamples: 'Phone sample window',
        phoneClearSamples: 'Negative samples to clear phone',
        analysisIntervalMs: 'Analysis interval (ms)',
        eyeBlinkClosedThreshold: 'Eye closure threshold — blinks (0 to 1)',
        eyeClosureEarThreshold: 'Eye closure threshold — EAR (0 to 1)',
        minScorableActiveMs: 'Minimum active time for a score (ms)',
        minFaceObservedMs: 'Minimum face-observed time (ms)',
        minFaceCoverageRatio: 'Minimum face coverage (0 to 1)',
        headOrientationEnabled: 'Enable the experimental head orientation indicator',
      },
      headOrientationNote:
        'Disabled by default. Optional and cautious indicator, never interpreted as a distraction, with no impact on the score or default alerts.',
      persistenceTitle: 'Local storage',
      persistenceReady: 'Settings and sessions are saved in this browser (IndexedDB).',
      cameraTitle: 'Camera and privacy',
      cameraSelectLabel: 'Preferred camera',
      cameraDefaultOption: 'Browser default camera',
      cameraNote:
        'Only one camera active at a time. Permission requested only when the session starts.',
      cameraPreviewNote:
        'Preview: camera selection will be enabled in a later phase; the default camera is used.',
      dataTitle: 'Local data',
      dataNote:
        'Sessions, events, alerts and settings are saved only in this browser (IndexedDB). No image or video is saved. JSON export includes no media and import is not available in this version.',
      retentionLabel: 'Retention period',
      retentionKeep: 'Keep until manually deleted',
      retentionDaysOption: '{days} days',
      retentionHint:
        'Purge runs at startup and after each completed session, for closed sessions older than the chosen period.',
      exportLabel: 'Export my local data (JSON)',
      exportingLabel: 'Exporting…',
      exportSuccessTitle: 'Export created',
      exportSuccessBody:
        'Downloaded file: {filename}. It contains your subjects, objectives, sessions, events and settings; keep it in a safe place.',
      exportHint:
        'The export contains free text (subjects, objectives) and no media. No import is offered in this version.',
      deleteAllLabel: 'Delete all my local data',
      deletingLabel: 'Deleting…',
      deleteAllConfirmTitle: 'Delete all local data?',
      deleteAllConfirmBody:
        'All sessions, events, alerts and settings saved in this browser will be deleted. Exported files remain on your device. This action is irreversible.',
      deleteAllConfirmAction: 'Delete everything permanently',
      deleteAllCancel: 'Cancel',
      deleteAllSuccess: 'All local data has been deleted.',
      deleteAllBlockedActive: 'End the current session before deleting all data.',
      appearanceTitle: 'Appearance and accessibility',
      appearanceNote:
        'Interface designed to be keyboard accessible, with visible focus, high contrast and respect for reduced motion.',
      appearancePreviewNote: 'Preview: appearance preferences will be added in a later phase.',
      futureSettings: ['Interface language choice', 'Display and reduced-motion preferences'],
    },
    notFound: {
      title: 'Page not found',
      description: 'The requested page does not exist in FocusMind AI.',
    },
  },
} as const;

export type Messages = typeof fr;
