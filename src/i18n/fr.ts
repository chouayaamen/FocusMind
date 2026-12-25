/**
 * French UI copy — default locale (OQ-03 approved proposal: French first,
 * centralized keys so additional locales can be added without redesign).
 * Technical event identifiers remain English in domain contracts; user-facing copy is French.
 */
export const fr = {
  app: {
    name: 'FocusMind AI',
    tagline: 'Restez concentré. Étudiez plus intelligemment.',
    phaseBadge: 'Phase 7 · Sessions, stockage et analytique',
    localBadge: '100 % local · aucune image envoyée',
    privacySidebarNote:
      'Le traitement vidéo reste dans votre navigateur. Aucune image ni vidéo n’est envoyée à un serveur.',
  },
  nav: {
    label: 'Navigation principale',
    skipToContent: 'Aller au contenu principal',
    openMenu: 'Ouvrir le menu de navigation',
    closeMenu: 'Fermer le menu de navigation',
    dashboard: 'Tableau de bord',
    session: 'Session d’étude',
    analytics: 'Analytique',
    history: 'Historique',
    coach: 'Coach IA',
    settings: 'Paramètres',
  },
  demo: {
    badge: 'Démo',
  },
  storage: {
    regionLabel: 'État du stockage local',
    initializing: 'Initialisation du stockage local…',
    ready: 'Stockage local prêt — vos sessions sont enregistrées dans ce navigateur.',
    degraded:
      'Stockage local indisponible — vos sessions ne seront pas enregistrées tant que le problème persiste.',
    retry: 'Réessayer l’initialisation',
    loadingData: 'Chargement des données locales…',
    loadError: 'Impossible de charger les données locales.',
    retryLoad: 'Réessayer',
    recoveredNotice:
      '{count} session(s) interrompue(s) ont été récupérées au dernier point de contrôle et ajoutées à l’historique.',
    recoveredNoticeTitle: 'Sessions récupérées',
  },
  storageErrors: {
    STORAGE_UNAVAILABLE:
      'Le stockage local (IndexedDB) n’est pas disponible dans ce navigateur. Vos données ne peuvent pas être enregistrées.',
    STORAGE_OPEN_FAILED:
      'Impossible d’ouvrir le stockage local. Un autre onglet ou une autre version de l’application utilise peut-être la base ; aucune donnée n’a été supprimée.',
    STORAGE_MIGRATION_FAILED:
      'La mise à jour du stockage local a échoué. Les données existantes sont conservées ; exportez-les si possible avant de réessayer.',
    STORAGE_QUOTA_EXCEEDED:
      'L’espace de stockage local est plein. Exportez puis supprimez d’anciennes sessions pour libérer de la place.',
    STORAGE_WRITE_FAILED:
      'L’enregistrement local a échoué. La session continue en mémoire mais n’est pas enregistrée.',
    STORAGE_READ_FAILED:
      'La lecture des données locales a échoué. Réessayez ou rechargez l’application.',
    STORAGE_DELETE_FAILED: 'La suppression des données locales a échoué. Réessayez.',
    EXPORT_FAILED: 'L’export des données locales a échoué. Réessayez.',
  },
  alerts: {
    regionLabel: 'Alertes visuelles de la session',
    closeLabel: 'Fermer l’alerte',
    titles: {
      phone_detected: 'Téléphone détecté',
      eyes_closed_prolonged: 'Yeux fermés de façon prolongée',
      face_absent: 'Visage non détecté',
      head_orientation_changed: 'Orientation de la tête (indicateur facultatif)',
    },
    messages: {
      phone_detected:
        'Un téléphone est visible dans le champ de la caméra. Cela ne signifie pas qu’il est utilisé.',
      eyes_closed_prolonged:
        'Fermeture des yeux observée pendant au moins 1,5 s. Observation comportementale, sans diagnostic.',
      face_absent:
        'Aucun visage détecté : les indicateurs faciaux sont suspendus. Ce n’est pas compté comme une distraction.',
      head_orientation_changed:
        'Indicateur facultatif d’orientation de la tête — jamais interprété comme une distraction.',
    },
    sound: {
      played: 'Son joué.',
      failed_not_unlocked:
        'Son indisponible : activez le son par une action explicite dans les paramètres.',
      failed_other: 'Son indisponible (échec de lecture) — l’alerte visuelle reste affichée.',
      not_configured: 'Alerte visuelle uniquement.',
    },
    channels: {
      shown: 'Affichée',
      played: 'Joué',
      failed_not_unlocked: 'Échec — son non activé',
      failed_other: 'Échec de lecture',
      not_configured: 'Non configuré',
      suppressed_cooldown: 'Supprimée (délai)',
      suppressed_duplicate: 'Supprimée (doublon)',
    },
  },
  score: {
    title: 'Score de focus',
    availableBadge: 'Estimation comportementale',
    partialBadge: 'Estimation partielle',
    insufficientBadge: 'Données insuffisantes',
    insufficientBody:
      'Le score n’est calculé qu’après au moins {minActive} de temps actif. Il s’agit d’une estimation comportementale, jamais d’une mesure de l’attention.',
    partialNote:
      'Composante visage indisponible ({reasons}) : seul le téléphone visible est pris en compte, avec une pondération renormalisée à 100.',
    liveNote:
      'Aperçu provisoire — les événements en cours sont projetés ; le score final est calculé à la fin de la session.',
    finalNote: 'Score final de cette session, enregistré localement.',
    recoveredNote:
      'Session interrompue récupérée : score recalculé à partir du dernier point de contrôle, sans extrapoler le temps non observé.',
    reasons: {
      face_observed_below_min_ms: 'temps avec visage observé insuffisant',
      face_coverage_below_min_ratio: 'couverture d’observation du visage insuffisante',
      face_component_available: 'composante visage disponible',
    },
    formulaLabel: 'Formule {version}',
    computedAtLabel: 'Calculé à {time}',
    componentsTitle: 'Composantes du calcul',
    componentsDescription:
      'Tout est calculé à partir des événements confirmés et de la couverture d’observation ; aucune pénalité cachée.',
    notAvailable: '—',
    stats: {
      activeTime: 'Temps actif',
      faceObserved: 'Temps avec visage observé',
      coverage: 'Couverture du visage',
      phoneDetected: 'Temps avec téléphone visible',
      eyesClosed: 'Temps de fermeture prolongée des yeux',
      phoneExposure: 'Exposition téléphone',
      eyeExposure: 'Exposition fermeture des yeux',
      effectiveWeights: 'Pondération utilisée',
      weightsValue: 'Téléphone {phone} % · Yeux {eyes} %',
      penaltyPhone: 'Points retirés — téléphone',
      penaltyEyes: 'Points retirés — yeux',
      penaltyTotal: 'Total des points retirés',
      estimatedFocusTime: 'Temps de concentration estimé (dérivé)',
      alertCount: 'Alertes émises',
      eventsCount: 'Événements confirmés comptabilisés',
      eventsValue: 'Téléphone {phone} · Yeux {eyes} · Visage absent {face} · Orientation {head}',
    },
  },
  sessionErrors: {
    SESSION_VIDEO_UNAVAILABLE:
      'Le flux vidéo local n’est pas disponible pour l’échantillonnage. Rechargez la page puis réessayez.',
    SESSION_ALREADY_ACTIVE:
      'Une session est déjà en cours. Terminez-la avant d’en démarrer une nouvelle.',
    SESSION_LOCKED_BY_OTHER_TAB:
      'Une session est déjà active dans un autre onglet. Terminez-la avant d’en démarrer une nouvelle ici.',
    SESSION_INVALID_DRAFT: 'Les informations de la session sont incomplètes ou invalides.',
    SESSION_INVALID_TRANSITION: 'Cette action n’est pas possible dans l’état actuel de la session.',
    UNEXPECTED_ERROR: 'Une erreur inattendue est survenue pendant la session.',
  },
  common: {
    demoValue: 'Valeur de démonstration',
    notAvailableYet: 'Disponible dans une phase ultérieure',
    scoreDisclaimer:
      'Estimation comportementale basée sur les événements observés. Ne mesure pas l’attention, la fatigue ou l’état mental.',
    scorePartial: 'Estimation partielle',
    scoreInsufficient: 'Données insuffisantes',
    minutes: 'min',
    outOf100: '/ 100',
    estimatedFocusTime: 'Temps de concentration estimé',
    notAvailable: '—',
  },
  errors: {
    boundaryTitle: 'Une erreur inattendue est survenue',
    boundaryBody:
      'La page n’a pas pu s’afficher. Vos données locales ne sont pas affectées par cette erreur. Rechargez l’application pour réessayer.',
    reload: 'Recharger l’application',
    routeTitle: 'Page introuvable',
    routeBody: 'La page demandée n’existe pas ou a été déplacée.',
    backHome: 'Retour au tableau de bord',
  },
  loading: {
    label: 'Chargement de la page en cours…',
  },
  camera: {
    sectionTitle: 'Caméra et vision locale',
    sectionDescription:
      'Activez la caméra par un clic explicite, vérifiez le cadrage, puis démarrez l’analyse locale. Le flux reste dans votre navigateur.',
    previewLabel: 'Aperçu en direct de la caméra',
    previewInactiveTitle: 'Caméra arrêtée',
    previewInactiveBody: 'Aucune image n’est capturée tant que vous n’avez pas activé la caméra.',
    requestingTitle: 'Autorisation de la caméra en cours…',
    requestingBody:
      'Acceptez la demande du navigateur pour afficher l’aperçu. La caméra n’est pas encore analysée.',
    activeLabel: 'Caméra active — traitement local uniquement',
    requestingLabel: 'Autorisation en cours…',
    inactiveLabel: 'Caméra arrêtée',
    start: 'Activer la caméra',
    stop: 'Arrêter la caméra',
    unsupportedTitle: 'Caméra indisponible',
    unsupportedBody:
      'La capture vidéo nécessite un navigateur compatible et un contexte sécurisé (HTTPS ou localhost).',
    deviceLabel: 'Caméra à utiliser',
    deviceDefault: 'Caméra par défaut du navigateur',
    deviceFallback: 'Caméra {index}',
    deviceHint:
      'La liste des caméras se précise après l’autorisation. Arrêtez la caméra pour en changer.',
    deviceRefresh: 'Actualiser la liste',
    framingGuidanceTitle: 'Cadrage conseillé',
    framingGuidance:
      'Placez votre visage au centre de l’image, avec si possible une partie du bureau visible. Le téléphone n’est détecté que s’il est visible dans le champ de la caméra.',
    privacyPoints: [
      'Autorisation demandée uniquement après un clic explicite.',
      'Analyse locale dans le navigateur ; aucune image ni vidéo n’est envoyée.',
      'Arrêt immédiat : toutes les pistes caméra sont libérées.',
      'Aucune reconnaissance d’identité, d’émotion ni diagnostic médical.',
    ],
    errorTitle: 'La caméra n’a pas pu être activée',
    globalIndicatorActive: 'Caméra active — traitement local',
    globalIndicatorRequesting: 'Autorisation caméra en cours…',
    globalStop: 'Arrêter la caméra',
    errorLabel: 'Erreur caméra',
    errors: {
      CAMERA_INSECURE_CONTEXT: 'La caméra nécessite un contexte sécurisé (HTTPS ou localhost).',
      CAMERA_NOT_SUPPORTED: 'La capture caméra n’est pas prise en charge par ce navigateur.',
      CAMERA_PERMISSION_DENIED:
        'L’accès à la caméra a été refusé ou bloqué. Autorisez la caméra dans les réglages du navigateur, puis réessayez.',
      CAMERA_NOT_FOUND:
        'Aucune caméra ne correspond à la sélection. Branchez une caméra ou choisissez la caméra par défaut.',
      CAMERA_BUSY_OR_UNREADABLE:
        'La caméra est déjà utilisée par une autre application ou ne peut pas être lue. Fermez l’application concernée puis réessayez.',
      CAMERA_CONSTRAINTS_UNSATISFIED:
        'La caméra sélectionnée ne prend pas en charge le format demandé (640 × 480 idéal). Choisissez la caméra par défaut.',
      CAMERA_TRACK_ENDED:
        'La caméra a été interrompue ou déconnectée. Rebranchez-la si nécessaire, puis réactivez la caméra.',
      CAMERA_ABORTED: 'La demande d’accès à la caméra a été annulée.',
      CAMERA_INVALID_STATE: 'La page n’est pas active. Revenez sur cette page puis réessayez.',
      CAMERA_UNKNOWN: 'Une erreur inconnue a empêché l’accès à la caméra. Réessayez.',
    },
  },
  vision: {
    title: 'Diagnostic de vision locale (Phase 5)',
    description:
      'Analyse MediaPipe (visage, yeux, téléphone) dans un Web Worker local, à 4 images par seconde. Les observations restent transitoires en mémoire et ne sont pas enregistrées.',
    startAnalysis: 'Démarrer l’analyse locale',
    stopAnalysis: 'Arrêter l’analyse',
    statusIdle: 'Analyse arrêtée',
    statusStarting: 'Chargement des modèles locaux…',
    statusRunning: 'Analyse locale active',
    statusError: 'Analyse interrompue',
    needsCamera: 'Activez d’abord la caméra pour démarrer l’analyse locale.',
    startingNote:
      'Chargement du WASM et des modèles MediaPipe auto-hébergés (environ 18 Mo, sans accès externe)…',
    idleHint:
      'Activez la caméra puis démarrez l’analyse pour afficher les observations en direct. Aucune image n’est enregistrée.',
    idleReadyHint:
      'Caméra prête. Démarrez l’analyse locale pour afficher les observations en direct. Aucune image n’est enregistrée.',
    waitingFirstFrame: 'Modèles chargés. En attente de la première image analysée…',
    initSummary:
      'Initialisation : {initMs} ms (visage {faceMs} ms, téléphone {phoneMs} ms) — worker {protocol}.',
    workerProtocolClassic: 'classique',
    errorTitle: 'L’analyse locale n’a pas pu continuer',
    errorHint:
      'La caméra a été arrêtée pour libérer les ressources. Vérifiez que les fichiers WASM et modèles locaux sont présents (npm run prepare-assets), puis réactivez la caméra et relancez l’analyse.',
    partialIssueTitle: 'Certaines analyses de la dernière image ont échoué',
    partialIssueBody:
      'Les autres résultats restent affichés ; une erreur isolée d’analyse n’est pas interprétée comme une absence.',
    experimentalNote:
      'Seuils expérimentaux et configurables (Phase 3) : fermeture prolongée ≥ 1,5 s, 3 échantillons positifs sur 5 pour le téléphone. Ces valeurs ne sont pas des vérités scientifiques.',
    notStoredNote:
      'Seuls les événements confirmés sont enregistrés localement dans l’historique ; aucune image ni observation brute n’est conservée.',
    tiles: {
      face: {
        title: 'Visage',
        detected: 'Détecté',
        absent: 'Non détecté',
        absentPending: 'Absence en cours de vérification',
        absentConfirmed: 'Absence confirmée : indicateurs faciaux suspendus',
        absentNote: 'L’absence de visage n’est pas comptée comme une distraction.',
      },
      eyes: {
        title: 'Yeux',
        blinkLabel: 'Clignements (moyenne lissée)',
        earLabel: 'Ouverture des yeux (EAR lissé)',
        open: 'Aucune fermeture prolongée',
        candidate: 'Fermeture en cours de vérification',
        confirmed: 'Yeux fermés de façon prolongée (observation confirmée)',
        suspended: 'Indicateurs suspendus (visage non détecté)',
        note: 'Un clignement normal court n’est jamais signalé.',
      },
      phone: {
        title: 'Téléphone visible',
        detected: 'Téléphone détecté (observation)',
        notDetected: 'Aucun téléphone confirmé',
        windowScoreLabel: 'Score max sur la fenêtre',
        latestScoreLabel: 'Dernier score',
        thresholdLabel: 'Seuil',
        note: 'Seuil {threshold} et persistance multi-images. Un téléphone visible n’implique pas qu’il soit utilisé ; hors champ, il n’est pas détecté.',
      },
      head: {
        title: 'Orientation de la tête (expérimentale)',
        disabled: 'Désactivée par défaut',
        toggleLabel: 'Activer l’indicateur expérimental d’orientation de la tête',
        unavailable: 'Non disponible sur cette image',
        yaw: 'Lacet',
        pitch: 'Tangage',
        roll: 'Roulis',
        reliable: 'Fiabilité indicative : oui',
        unreliable: 'Fiabilité indicative : limitée',
        note: 'Indicateur facultatif et sensible à l’angle, aux lunettes et aux occlusions. Il n’est jamais interprété comme une distraction et n’entre ni dans le score ni dans les alertes.',
        disabledNote:
          'Désactivée par défaut. Vous pouvez l’activer pour ce diagnostic uniquement ; ce choix n’est pas enregistré.',
      },
      performance: {
        title: 'Performance et files',
        faceInference: 'Inférence visage',
        phoneInference: 'Inférence téléphone',
        roundTrip: 'Aller-retour',
        framesCaptured: 'Images analysées',
        framesSkipped: 'Ignorées (occupé)',
        stale: 'Obsolètes ignorées',
        workerErrors: 'Erreurs worker',
        unitMs: 'ms',
      },
    },
    events: {
      title: 'Événements structurés',
      description:
        'Un événement n’est confirmé qu’après persistance temporelle ; une détection isolée ne suffit pas.',
      empty: 'Aucun événement confirmé pour le moment.',
      activeBadge: 'En cours',
      endedBadge: 'Terminé',
      durationLabel: 'Durée observée',
      confirmedAtLabel: 'Confirmé à',
      details: {
        eyes_closed_prolonged: 'Durée observée : {duration} · seuil {threshold}',
        phone_detected: 'Score max {maxScore} · {samples}/{window} échantillons positifs',
        face_absent: 'Seuil {threshold} · indicateurs faciaux suspendus',
      },
      types: {
        face_absent: 'Visage absent (indicateurs faciaux en pause)',
        eyes_closed_prolonged: 'Yeux fermés de façon prolongée',
        phone_detected: 'Téléphone détecté',
      },
    },
    issueCodes: {
      FACE_INFERENCE_FAILED: 'échec de l’analyse du visage',
      PHONE_INFERENCE_FAILED: 'échec de l’analyse du téléphone',
      FRAME_INVALID: 'image invalide',
      PHONE_MODEL_UNAVAILABLE: 'modèle téléphone indisponible',
      FACE_MODEL_UNAVAILABLE: 'modèle visage indisponible',
    },
    errors: {
      VISION_WORKER_START_FAILED: 'Le worker de vision n’a pas pu démarrer.',
      VISION_WORKER_TIMEOUT: 'Le chargement des modèles locaux a dépassé le délai maximal (15 s).',
      VISION_WORKER_CRASHED: 'Le worker de vision s’est arrêté de façon inattendue.',
      VISION_WORKER_NOT_READY: 'Le worker de vision n’est pas prêt.',
      VISION_WORKER_INVALID_STATE: 'Le worker de vision n’était pas dans l’état attendu.',
      VISION_WORKER_START_CANCELLED: 'Le démarrage du worker de vision a été annulé.',
      VISION_WORKER_PROTOCOL_ERROR: 'Le worker de vision a renvoyé un message invalide.',
      VISION_WORKER_SHUTDOWN_TIMEOUT: 'Le worker de vision ne s’est pas arrêté à temps.',
      VISION_MODEL_UNAVAILABLE: 'Les modèles de vision ne sont pas chargés.',
      VISION_MODEL_LOAD_FAILED: 'Le chargement des modèles locaux a échoué.',
      VISION_MODEL_INVALID: 'Les fichiers de modèles locaux sont invalides.',
      VISION_FRAME_FAILED: 'Le traitement d’une image a échoué.',
      VISION_INFERENCE_FAILED: 'L’inférence locale a échoué.',
      VISION_ASSET_NETWORK_BLOCKED:
        'Une ressource locale requise a été bloquée par la protection réseau.',
      NETWORK_BLOCKED: 'Une requête réseau non locale a été bloquée.',
    },
  },
  pages: {
    dashboard: {
      title: 'Tableau de bord',
      description:
        'Vue d’ensemble de votre étude : temps d’étude, estimation comportementale et sessions récentes enregistrées localement.',
      stats: {
        studyTime: 'Temps d’étude cette semaine',
        focusScore: 'Score de focus de la semaine',
        sessions: 'Sessions terminées cette semaine',
        alerts: 'Alertes émises cette semaine',
      },
      statsHint: {
        studyTime: 'Temps actif cumulé, semaine en cours (lundi à dimanche, heure locale)',
        focusScore: 'Moyenne pondérée par le temps actif des sessions notées',
        sessions: 'Sessions terminées ou en erreur cette semaine',
        alerts: 'Alertes émises pendant les sessions de la semaine',
      },
      quickActionsTitle: 'Actions rapides',
      quickActionsDescription:
        'Démarrez une nouvelle session ou consultez l’historique et l’analytique de vos données locales.',
      startSession: 'Démarrer une session',
      viewHistory: 'Consulter l’historique',
      viewAnalytics: 'Voir l’analytique',
      recentSessionsTitle: 'Sessions récentes',
      recentSessionsDescription: 'Vos dernières sessions enregistrées localement.',
      recentSessionsEmptyTitle: 'Aucune session enregistrée',
      recentSessionsEmptyBody:
        'Terminez une première session d’étude pour la retrouver ici. Les données restent dans ce navigateur.',
      weeklyOverviewTitle: 'Aperçu hebdomadaire',
      weeklyOverviewDescription:
        'Temps actif et temps de concentration estimé par jour (semaine en cours, heure locale). Le temps estimé est dérivé du score comportemental.',
      weeklyEmptyTitle: 'Aucune session cette semaine',
      weeklyEmptyBody:
        'Les statistiques de la semaine apparaîtront dès la fin de votre première session.',
      scoreBreakdownTitle: 'Composantes du score de la semaine',
      scoreBreakdownDescription:
        'Expositions calculées sur les sessions notées de la semaine : téléphone visible et fermeture prolongée des yeux, pondérées par la couverture d’observation.',
      scoreBreakdownEmpty: 'Aucune session notée cette semaine — données insuffisantes.',
      phoneComponent: 'Téléphone détecté (exposition)',
      eyesComponent: 'Yeux fermés de façon prolongée (exposition)',
      coverageComponent: 'Couverture d’observation du visage',
      scoreStatusAvailable: 'Estimation comportementale',
      scoreStatusPartial: 'Estimation partielle',
      scoreStatusInsufficient: 'Données insuffisantes',
      periodScoreHint: 'Moyenne pondérée sur {count} session(s) notée(s)',
      partialHint: '{count} session(s) partielle(s)',
      unscoredHint: '{count} session(s) non notée(s) exclue(s)',
      seeAlgorithm:
        'Estimation comportementale fondée sur les événements confirmés — ne mesure pas l’attention.',
    },
    session: {
      title: 'Session d’étude',
      description:
        'Créez une session, laissez la caméra locale observer vos indicateurs comportementaux et consultez votre estimation de concentration en fin de séance.',
      scopeTitle: 'Périmètre de cette page (Phase 7)',
      scopeBody:
        'La session, les alertes et le score fonctionnent réellement. La session est enregistrée localement dans ce navigateur (IndexedDB) par points de contrôle et à la fin ; rien n’est envoyé en ligne.',
      scopeNote: 'Aucune image ni vidéo n’est envoyée ou conservée.',
      formTitle: 'Nouvelle session d’étude',
      formDescription:
        'Renseignez une matière et un objectif. La durée est facultative et sert uniquement de repère visuel.',
      subjectLabel: 'Matière',
      subjectPlaceholder: 'Ex. Mathématiques',
      objectiveLabel: 'Objectif (facultatif)',
      objectivePlaceholder: 'Ex. Réviser le chapitre 4',
      durationLabel: 'Durée prévue en minutes (facultatif)',
      durationPlaceholder: 'Ex. 25',
      start: 'Démarrer la session',
      startingButton: 'Démarrage en cours…',
      cancelStart: 'Annuler le démarrage',
      validationSubject: 'La matière est obligatoire (60 caractères maximum).',
      validationObjective: 'L’objectif ne doit pas dépasser 200 caractères.',
      validationDuration:
        'La durée doit être un nombre entier compris entre 1 et 600 minutes, ou rester vide.',
      cameraTitle: 'Caméra locale',
      previewLabel: 'Aperçu de la caméra',
      previewInactiveTitle: 'Caméra arrêtée',
      previewInactiveBody:
        'La caméra ne s’active qu’au démarrage d’une session et s’arrête à la pause, à la fin ou en cas d’erreur.',
      previewStartingBody: 'Autorisation de la caméra et chargement des modèles locaux en cours…',
      previewPausedBody: 'Surveillance en pause — la caméra est libérée.',
      framingTip:
        'Cadrez votre visage et, si possible, votre bureau. Le téléphone n’est détecté que s’il est visible dans le champ de la caméra.',
      activeTitle: 'Session en cours',
      monitoringActive: 'Surveillance active — traitement local',
      monitoringInactive: 'Surveillance inactive',
      elapsedLabel: 'Temps actif',
      remainingLabel: 'Temps restant prévu',
      overtimeLabel: 'Dépassement',
      pause: 'Mettre en pause',
      resume: 'Reprendre la session',
      end: 'Terminer la session',
      stopCamera: 'Arrêter la caméra',
      pausedTitle: 'Session en pause',
      pausedHint:
        'La caméra est libérée et le temps actif est figé. La reprise nécessite un clic explicite.',
      pauseReasons: {
        user: 'Vous avez mis la session en pause.',
        tab_hidden:
          'Onglet inactif — la session a été mise en pause automatiquement. Reprenez manuellement pour relancer la caméra.',
        camera_stopped: 'Caméra arrêtée — la session est en pause.',
      },
      startingTitle: 'Démarrage de la session…',
      startingBody:
        'Autorisez la caméra si le navigateur le demande, puis attendez le chargement des modèles locaux (aucune image ne quitte l’appareil).',
      resumingTitle: 'Reprise de la session…',
      resumingBody: 'Réactivation de la caméra et de l’analyse locale en cours.',
      endingTitle: 'Finalisation de la session…',
      endingBody: 'Fermeture des événements en cours et calcul du score final.',
      errorTitle: 'La session s’est interrompue',
      errorHint:
        'Le temps passé en erreur n’est pas compté. Vous pouvez réessayer dans la même session ou l’abandonner.',
      errorRetry: 'Réessayer',
      errorDiscard: 'Abandonner',
      persistenceSaved: 'Enregistrée localement — dernier point de contrôle à {time}.',
      persistencePending: 'Enregistrement local en cours…',
      persistenceError: 'Stockage local en erreur : cette session n’est pas enregistrée. {detail}',
      persistenceStatusLabel: 'État de l’enregistrement local',
      plannedDurationLabel: 'Durée prévue',
      notSet: 'Non définie',
      livePanelTitle: 'Estimation en direct',
      livePanelDescription:
        'Données provisoires mises à jour pendant la session ; le score final est calculé à la fin.',
      livePanelIdleBody:
        'Le score et les événements confirmés apparaîtront ici dès le démarrage de la session.',
      eventsTitle: 'Événements confirmés',
      eventsDescription:
        'Seuls les événements confirmés après persistance temporelle apparaissent ici. Une détection isolée ne déclenche ni événement, ni alerte, ni comptage.',
      eventsEmpty: 'Aucun événement confirmé pour le moment.',
      eventActive: 'En cours',
      eventEnded: 'Terminé',
      eventTypes: {
        face_absent: 'Visage non détecté (indicateurs faciaux en pause)',
        eyes_closed_prolonged: 'Yeux fermés de façon prolongée',
        phone_detected: 'Téléphone détecté',
        head_orientation_changed: 'Orientation de la tête (indicateur facultatif)',
      },
      eventDetails: {
        eyes_closed_prolonged: 'Durée observée : {duration} · seuil {threshold}',
        phone_detected: 'Score max {maxScore} · {samples}/{window} échantillons positifs',
        face_absent: 'Seuil {threshold} · indicateurs faciaux suspendus',
        head_orientation_changed:
          'Lacet {yaw}° · tangage {pitch}° · roulis {roll}° · {reliability}',
      },
      eventReliability: {
        reliable: 'fiabilité indicative : oui',
        unreliable: 'fiabilité indicative : limitée',
      },
      counters: {
        title: 'Files et erreurs',
        frames: 'Images analysées',
        skipped: 'Ignorées (occupé)',
        stale: 'Obsolètes ignorées',
        workerErrors: 'Erreurs worker',
        alerts: 'Alertes émises',
      },
      completedTitle: 'Session terminée',
      completedDescription: 'Session terminée — retrouvez-la dans l’historique local.',
      newSession: 'Nouvelle session',
      viewInHistory: 'Voir le rapport dans l’historique',
      savedTitle: 'Session enregistrée localement',
      savedBody: 'Vous pouvez la retrouver dans l’historique de ce navigateur.',
      saveFailedTitle: 'Session non enregistrée',
      saveFailedBody:
        'Le stockage local a échoué : le résumé reste disponible ci-dessous, mais il disparaîtra au rechargement. {detail}',
      summaryLabel: 'Détails de la session',
      summaryActiveTime: 'Temps actif',
      summaryPausedTime: 'Temps en pause',
      summaryAlertsCount: 'Alertes émises',
      summaryAlertsTitle: 'Alertes émises',
      summaryAlertsEmpty: 'Aucune alerte émise pendant cette session.',
      summaryAlertsDescription:
        'Chaque alerte correspond à une occurrence confirmée ; une seule alerte est émise par occurrence, dans la limite du délai anti-répétition.',
      summaryEventsEmpty:
        'Aucun événement confirmé pendant cette session. Une observation propre ne prouve pas l’absence de distraction hors champ.',
      summaryAlertDetails: '{visual} · Son : {sound}',
      summaryLimitsTitle: 'Limites à garder en tête',
      summaryLimits:
        'Le score est une estimation comportementale fondée uniquement sur le téléphone visible et la fermeture prolongée des yeux, pondérés par la couverture d’observation. La caméra ne voit que son champ : un téléphone hors champ ou masqué n’est pas détecté ; les lunettes, la lumière et les occlusions influencent les signaux oculaires. Ce score ne mesure pas l’attention et ne doit pas servir à des décisions importantes.',
      explainTitle: 'Ce que cette page observe',
      explainBody:
        'Deux comportements seulement influencent le score : un téléphone visible dans le champ de la caméra et une fermeture prolongée des yeux. Le visage non détecté suspend les indicateurs faciaux et n’est jamais compté comme une distraction ; l’orientation de la tête reste un indicateur facultatif désactivé par défaut.',
      explainLimit:
        'Tout reste local : aucune image ni vidéo n’est envoyée ou conservée. Seules des données structurées (session, événements confirmés, alertes, métriques) sont enregistrées dans ce navigateur.',
    },
    analytics: {
      title: 'Analytique',
      description:
        'Tendances, temps d’étude, interruptions observées et composantes du score à partir de vos sessions locales.',
      filtersTitle: 'Période et matière',
      periodLabel: 'Période',
      period7d: '7 derniers jours',
      period30d: '30 derniers jours',
      period12w: '12 dernières semaines',
      subjectLabel: 'Matière',
      allSubjects: 'Toutes les matières',
      summaryTitle: 'Synthèse de la période',
      summaryDescription:
        'Moyenne pondérée par le temps actif des sessions notées ; les sessions non notées sont exclues et comptées.',
      periodScore: 'Score de la période',
      periodScoreHint: '{count} session(s) notée(s) · {partial} partielle(s)',
      trackedTime: 'Temps d’étude suivi',
      trackedTimeHint: 'Somme du temps actif des sessions fermées',
      estimatedFocusTime: 'Temps de concentration estimé',
      estimatedFocusHint: 'Dérivé du score comportemental — pas une mesure de l’attention',
      sessionsSummary: 'Sessions de la période',
      sessionsSummaryHint: '{unscored} non notée(s) exclue(s) · {recovered} récupérée(s)',
      phoneEvents: 'Événements « téléphone détecté »',
      eyeEvents: 'Événements « yeux fermés de façon prolongée »',
      faceAbsentEvents: 'Périodes sans visage détecté (non pénalisées)',
      faceAbsentHint: 'Information seulement — jamais compté comme distraction',
      alertsIssued: 'Alertes émises',
      weekPrefix: 'Sem. du',
      coverageLabel: 'Couverture d’observation du visage',
      phoneDetectedTime: 'Temps avec téléphone visible',
      eyesClosedTime: 'Temps de fermeture prolongée des yeux',
      chartTitle: 'Temps d’étude et temps de concentration estimé',
      chartDescription:
        'Par jour ou par semaine selon la période choisie (heure locale, semaine commençant le lundi). Le temps estimé est un dérivé comportemental.',
      chartAriaLabel:
        'Graphique du temps d’étude suivi et du temps de concentration estimé pour la période sélectionnée.',
      chartTableToggle: 'Afficher les valeurs de la période',
      chartTablePeriod: 'Période',
      chartTableTracked: 'Temps d’étude suivi',
      chartTableEstimated: 'Temps de concentration estimé',
      chartTableScore: 'Score de la période',
      scoreChartTitle: 'Score comportemental par période',
      scoreChartDescription:
        'Chaque barre est la moyenne pondérée des sessions notées de la période (heure locale).',
      scoreChartEmpty: 'Aucune période notée sur cette plage — données insuffisantes.',
      scoreChartAriaLabel: 'Graphique des scores comportementaux par période.',
      interruptionsTitle: 'Interruptions observées',
      interruptionsDescription:
        'Comptage des événements confirmés sur la période. Une détection isolée ne déclenche ni alerte ni comptage.',
      timelineTitle: 'Chronologie des événements confirmés',
      timelineDescription:
        'Les événements confirmés les plus récents de la période sélectionnée, présentés comme des observations.',
      timelineEmpty: 'Aucun événement confirmé sur cette période.',
      timelineMore: '{shown} événements affichés sur {total}.',
      emptyTitle: 'Aucune session sur cette période',
      emptyBody:
        'Terminez une session ou élargissez la période pour afficher des statistiques réelles.',
      notesTitle: 'Définitions et limites',
      notesBody:
        'Journées et semaines calculées en heure locale à partir de la date de création de la session ; la semaine ISO commence le lundi. Le score de période est la moyenne des scores de session pondérée par le temps actif ; les sessions avec données insuffisantes sont exclues et comptées. Le temps de concentration estimé est dérivé du score comportemental et ne mesure pas l’attention.',
    },
    history: {
      title: 'Historique des sessions',
      description:
        'Retrouvez les sessions enregistrées localement, leurs indicateurs, leur chronologie et leurs rapports explicables.',
      filterHeading: 'Filtrer les sessions',
      filterLabel: 'Filtrer par matière',
      allSubjects: 'Toutes les matières',
      filterHint: 'Le filtre s’applique aux sessions enregistrées dans ce navigateur.',
      listDescription: 'Sessions enregistrées localement, les plus récentes en premier.',
      tableCaption: 'Sessions enregistrées localement',
      columns: {
        date: 'Date',
        subject: 'Matière',
        duration: 'Temps actif',
        score: 'Score de focus',
        events: 'Événements',
        status: 'État',
        actions: 'Actions',
      },
      statuses: {
        starting: 'Démarrage',
        active: 'En cours',
        paused: 'En pause',
        stopping: 'Finalisation',
        completed: 'Terminée',
        interrupted: 'Interrompue — récupérée',
        error: 'Erreur',
      },
      eventsSummary: 'Téléphone : {phone} · Yeux fermés prolongés : {eyes}',
      scoreInsufficientShort: 'Données insuffisantes',
      detailAction: 'Voir le rapport',
      loadMore: 'Charger plus de sessions',
      loading: 'Chargement des sessions locales…',
      loadError: 'Impossible de charger les sessions locales.',
      emptyTitle: 'Aucune session enregistrée',
      emptyBody:
        'Terminez une session d’étude pour la retrouver ici. Les données restent dans ce navigateur.',
      noResultsTitle: 'Aucune session pour cette matière',
      noResultsBody: 'Choisissez « Toutes les matières » pour afficher les autres sessions.',
      detailTitle: 'Rapport de session',
      detailDescription:
        'Score explicable, chronologie des événements confirmés, alertes et suppression de la session.',
      detailSelectPrompt: 'Sélectionnez une session pour afficher son rapport détaillé.',
      detailLoading: 'Chargement du rapport de session…',
      detailError: 'Impossible de charger le rapport de cette session.',
      recoveredBadge: 'Interrompue — récupérée',
      recoveredNote:
        'Session interrompue lors d’une fermeture ou d’un rechargement. Le score est recalculé à partir du dernier point de contrôle, sans extrapoler le temps non observé.',
      errorNote:
        'La session s’est interrompue sur une erreur. Le temps passé en erreur n’est pas compté.',
      metaCreatedAt: 'Créée le',
      metaStartedAt: 'Démarrée le',
      metaEndedAt: 'Terminée le',
      metaLastCheckpoint: 'Dernier point de contrôle',
      metaEndReason: 'Fin',
      metaEndReasonUser: 'Terminée par vous',
      metaEndReasonInterrupted: 'Interrompue (récupération)',
      metaInProgress: 'Non terminée',
      eventsTitle: 'Chronologie des événements confirmés',
      eventsDescription:
        'Chaque événement est une observation confirmée après persistance temporelle ; jamais une preuve d’utilisation du téléphone ni un diagnostic.',
      eventsEmpty: 'Aucun événement confirmé pendant cette session.',
      alertsTitle: 'Alertes émises',
      alertsDescription:
        'Une alerte au maximum par occurrence confirmée, dans la limite du délai anti-répétition.',
      alertsEmpty: 'Aucune alerte émise pendant cette session.',
      comparisonTitle: 'Comparer avec une autre session',
      comparisonDescription:
        'Comparez les indicateurs de cette session avec une autre session enregistrée.',
      comparisonSelectLabel: 'Session à comparer',
      comparisonPrompt: 'Choisissez une autre session enregistrée pour comparer les indicateurs.',
      comparisonNeedsTwo: 'Au moins deux sessions sont nécessaires pour comparer.',
      comparisonDeltaNote: 'Écart = session comparée − session affichée.',
      comparisonScoreUnavailable: 'Données insuffisantes',
      comparisonColumnMetric: 'Indicateur',
      comparisonColumnDelta: 'Écart',
      comparedSessionOption: '{date} — {subject} ({datetime})',
      comparisonLabels: {
        score: 'Score comportemental',
        activeTime: 'Temps actif',
        phoneDetected: 'Temps avec téléphone visible',
        eyesClosed: 'Temps de fermeture prolongée des yeux',
        faceCoverage: 'Couverture du visage',
        phoneEvents: 'Événements téléphone',
        eyeEvents: 'Événements yeux fermés prolongés',
        faceAbsentEvents: 'Périodes sans visage',
        alerts: 'Alertes émises',
      },
      deleteButton: 'Supprimer cette session',
      deletingLabel: 'Suppression en cours…',
      deleteConfirmTitle: 'Supprimer cette session ?',
      deleteConfirmBody:
        'La session, ses événements et ses alertes seront supprimés de ce navigateur. Les réglages ne sont pas modifiés. Cette action est irréversible.',
      deleteConfirmAction: 'Supprimer définitivement',
      deleteCancel: 'Annuler',
      deleteSuccess: 'Session supprimée.',
      deleteDisabledActive: 'Terminez la session en cours avant de la supprimer.',
      backToDashboard: 'Retour au tableau de bord',
    },
    coach: {
      title: 'Coach IA',
      description:
        'Des résumés et des pistes de méthode locales, déterministes et explicables, fondés uniquement sur vos sessions enregistrées dans ce navigateur.',
      localOnlyTitle: 'Coach local déterministe — aucun LLM externe connecté',
      localOnlyBody:
        'Les recommandations, résumés et réponses de l’assistant sont calculés dans votre navigateur à partir de vos données locales. Aucune donnée n’est envoyée à un service externe et aucune image ni vidéo n’est utilisée. Un LLM externe optionnel n’est pas proposé dans cette version.',
      loading: 'Chargement de vos données locales pour le coach…',
      loadError: 'Impossible de charger les données locales du coach.',
      emptyTitle: 'Pas encore assez de données pour le coach',
      emptyBody:
        'Terminez au moins une session d’étude pour obtenir des résumés et des recommandations fondés sur vos données locales. Le coach n’invente aucune donnée.',
      dailyTitle: 'Résumé du jour',
      dailyDescription:
        'Bilan des sessions terminées aujourd’hui (heure locale), sans interprétation de votre état.',
      dailyNoSessions:
        'Aucune session terminée aujourd’hui. Le résumé du jour restera vide tant que vous n’aurez pas terminé une session.',
      dailyStats: {
        sessions: 'Sessions terminées',
        activeTime: 'Temps actif suivi',
        score: 'Score de la journée',
        estimatedFocus: 'Temps de concentration estimé',
        phoneEvents: 'Événements téléphone',
        eyeEvents: 'Événements yeux fermés prolongés',
        alerts: 'Alertes émises',
      },
      weeklyTitle: 'Tendance hebdomadaire',
      weeklyDescription:
        'Semaine ISO en cours (lundi à dimanche, heure locale) comparée à la semaine précédente.',
      weeklyNoData:
        'Aucune session terminée sur ces semaines — données insuffisantes pour une tendance.',
      weeklyCurrentLabel: 'Cette semaine',
      weeklyPreviousLabel: 'Semaine précédente',
      weeklyFourTitle: 'Quatre dernières semaines',
      weeklyOf: 'Semaine du {date}',
      weeklyMetricColumn: 'Indicateur',
      weeklyDeltaColumn: 'Écart',
      weeklyColumns: {
        week: 'Semaine du',
        sessions: 'Sessions',
        activeTime: 'Temps actif',
        score: 'Score',
        phoneEvents: 'Téléphone',
        eyeEvents: 'Yeux fermés',
      },
      weeklyDeltaNote: 'Écart = cette semaine − semaine précédente.',
      recommendationsTitle: 'Recommandations',
      recommendationsDescription:
        'Chaque piste est déclenchée par une règle déterministe et cite les sessions et événements locaux qui la justifient. Observation et piste de méthode sont séparées.',
      recommendationsEmptyTitle: 'Aucune recommandation déclenchée',
      recommendationsEmptyBody:
        'Les règles du coach ne sont pas déclenchées par les données des {days} derniers jours. Aucun conseil générique n’est ajouté.',
      observationLabel: 'Observation',
      suggestionLabel: 'Piste de méthode',
      sourcesLabel: 'Sources locales',
      sourceSession: 'Session du {date} — {subject}',
      sourceEvents: '{count} événement(s) confirmé(s) associé(s)',
      viewSession: 'Voir le rapport',
      rules: {
        phone_visible_repeated: {
          title: 'Téléphone visible dans le champ',
          observation:
            'Sur les {days} derniers jours, {events} événement(s) « téléphone détecté » confirmé(s) ont été observés sur {sessionsWithPhone} session(s), pour {phoneTime} avec téléphone visible dans le champ.',
          suggestion:
            'Vous pourriez essayer de placer le téléphone hors du champ de la caméra avant de commencer une session. Rappel : un téléphone visible n’implique pas qu’il soit utilisé.',
        },
        eyes_closed_repeated: {
          title: 'Fermetures prolongées des yeux observées',
          observation:
            'Sur les {days} derniers jours, {events} événement(s) « yeux fermés de façon prolongée » confirmé(s) sur {sessionsWithEyes} session(s), pour {eyesTime} de fermeture prolongée observée.',
          suggestion:
            'Vous pourriez essayer d’insérer une pause courte entre deux blocs d’étude et de vérifier votre confort d’étude (éclairage, position, distance à l’écran). Observation comportementale, sans diagnostic.',
        },
        low_face_coverage: {
          title: 'Couverture du visage à vérifier',
          observation:
            'Sur {sessionsEvaluated} session(s) évaluée(s) ces {days} derniers jours, {sessionsLowCoverage} session(s) avaient une couverture d’observation du visage inférieure à 50 % ou un score partiel ({partialSessions} session(s) partielle(s)).',
          suggestion:
            'Vous pourriez vérifier le cadrage (visage centré), l’éclairage et la position de la caméra avant de démarrer. Le visage non détecté n’est jamais compté comme une distraction.',
        },
        regular_week: {
          title: 'Sessions réparties sur plusieurs jours',
          observation:
            'Vous avez terminé {sessions} session(s) sur {daysWithSessions} jours différents au cours des {days} derniers jours.',
          suggestion:
            'Vous pourriez conserver ce rythme s’il vous convient, ou l’ajuster selon vos disponibilités. Cette observation ne préjuge pas de votre concentration.',
        },
        positive_routine: {
          title: 'Aucun événement pénalisant observé',
          observation:
            'Sur {sessions} session(s) notée(s) des {days} derniers jours, le score pondéré est de {score} / 100, sans événement « téléphone détecté » ni « yeux fermés de façon prolongée » confirmé.',
          suggestion:
            'Vous pourriez conserver votre préparation actuelle (matière et objectif renseignés avant de démarrer). Ce score reste une estimation comportementale basée sur les événements observés, pas une mesure de l’attention.',
        },
      },
      assistantTitle: 'Assistant local',
      assistantDescription:
        'Réponses déterministes calculées à partir de vos sessions locales uniquement. Aucun modèle externe, aucune requête réseau ; l’assistant indique quand les données sont insuffisantes.',
      assistantInputLabel: 'Votre question sur vos sessions locales',
      assistantPlaceholder: 'Ex. Résume ma semaine',
      assistantSubmit: 'Demander',
      assistantEmpty:
        'Posez une question sur vos sessions locales : résumé du jour, semaine, matières, téléphone visible, yeux fermés, couverture du visage, score ou recommandations.',
      assistantExamplesTitle: 'Exemples de questions',
      assistantExamples: [
        'Résume ma semaine',
        'Combien d’événements téléphone ?',
        'Quelle est ma couverture du visage ?',
        'Quelles recommandations ?',
      ],
      assistantInvalid: 'Saisissez une question (240 caractères maximum).',
      assistantYou: 'Vous',
      assistantCoach: 'Coach local',
      assistantClear: 'Effacer la conversation',
      assistantSourcesLabel: 'Sessions et événements locaux utilisés',
      assistantNoExternal: 'Réponse produite localement — aucune donnée n’a quitté ce navigateur.',
      assistantSessionFallback: 'Session {id}',
      assistantScoreUnavailable: 'Données insuffisantes',
      assistant: {
        unknown:
          'Je ne peux pas répondre de façon fiable à cette question avec les règles locales du coach. Essayez par exemple : « Résume ma semaine », « Combien d’événements téléphone ? », « Quelle est ma couverture du visage ? » ou « Quelles recommandations ? ».',
        noData:
          'Je n’ai pas encore assez de sessions terminées enregistrées pour répondre à cette question. Aucune réponse ni recommandation n’est inventée.',
        dailyNoData:
          'Aucune session terminée aujourd’hui : impossible de produire le résumé du jour.',
        weeklyNoData:
          'Aucune session terminée cette semaine ni la semaine précédente : impossible de calculer la tendance hebdomadaire.',
        scoreNoData:
          'Aucune session notée sur les {days} derniers jours (données insuffisantes) : le score de période n’est pas calculé.',
        daily_summary:
          'Aujourd’hui (heure locale) : {sessions} session(s) terminée(s), {activeTime} de temps actif suivi, score de la journée {score}, {phoneEvents} événement(s) téléphone et {eyesEvents} événement(s) yeux fermés prolongés observés.',
        weekly_summary:
          'Cette semaine : {currentSessions} session(s) terminée(s), {currentActiveTime} de temps actif, score {currentScore}. La semaine précédente : {previousSessions} session(s), {previousActiveTime}, score {previousScore}. Écart de temps actif : {activeDelta} ; écart de score : {scoreDelta}.',
        phone_observations:
          'Sur les {days} derniers jours : {events} événement(s) « téléphone détecté » confirmé(s), sur {sessionsWithPhone} session(s) parmi {sessions} session(s) terminée(s), pour {phoneTime} avec téléphone visible dans le champ. Cela ne signifie pas qu’il est utilisé ; hors champ, il n’est pas détecté.',
        eyes_observations:
          'Sur les {days} derniers jours : {events} événement(s) « yeux fermés de façon prolongée » confirmé(s), sur {sessionsWithEyes} session(s) parmi {sessions}, pour {eyesTime} de fermeture prolongée observée. Observation comportementale, sans diagnostic.',
        face_coverage:
          'Sur les {days} derniers jours : couverture d’observation du visage de {coverage} sur {sessions} session(s) terminée(s) ; {lowCoverageSessions} session(s) avec couverture inférieure à 50 % ou score partiel ({partialSessions} partielle(s)). Le visage non détecté n’est pas compté comme une distraction.',
        score_summary:
          'Sur les {days} derniers jours : score de période {score}, calculé sur {scoredSessions} session(s) notée(s) (dont {partialSessions} partielle(s)) ; {unscoredSessions} session(s) exclue(s) faute de données suffisantes. Estimation comportementale basée sur les événements observés — ne mesure pas l’attention.',
        subject_breakdown:
          'Répartition des {sessions} session(s) terminée(s) des {days} derniers jours par matière :',
        subjectLine:
          '{subject} : {sessions} session(s), {activeTime} de temps actif, score {score}',
        recommendations:
          'Sur les {days} derniers jours, {count} recommandation(s) sont déclenchées par les données locales :',
        recommendationsNone:
          'Sur les {days} derniers jours, aucune règle de recommandation n’est déclenchée par les données locales ; aucun conseil générique n’est ajouté.',
      },
      disclaimer:
        'Le coach ne prétend pas connaître votre état mental. Les observations reposent uniquement sur les événements confirmés et les statistiques enregistrées localement ; les pistes sont des suggestions de méthode, pas un diagnostic ni une garantie de résultat.',
    },
    settings: {
      title: 'Paramètres',
      description: 'Réglages de confidentialité, d’alertes, de caméra et de données locales.',
      rulesTitle: 'Règles expérimentales',
      rulesDescription:
        'Ces valeurs sont des hypothèses expérimentales, pas des vérités scientifiques. Chaque nouvelle session utilise un instantané immuable de ces réglages.',
      rulesPersistenceNote:
        'Les règles et seuils sont enregistrés localement dans ce navigateur et appliqués aux nouvelles sessions.',
      soundTitle: 'Son des alertes',
      soundEnableLabel: 'Autoriser les alertes sonores',
      soundHint:
        'Le son ne démarre qu’après une activation explicite par clic sur cette page. Les alertes visuelles restent toujours affichées.',
      soundUnlockNow: 'Activer le son maintenant',
      soundLocked: 'Son non activé sur cette page.',
      soundUnlocked: 'Son activé sur cette page.',
      soundUnlockFailed:
        'Impossible d’activer le son dans ce navigateur. Les alertes resteront visuelles.',
      volumeLabel: 'Volume des alertes (0 à 1)',
      alertRulesTitle: 'Règles d’alerte par événement',
      alertRulesNote:
        'Une occurrence confirmée ne déclenche qu’une alerte, dans la limite du délai anti-répétition. Les événements incertains ne déclenchent jamais d’alerte.',
      columns: {
        event: 'Événement',
        enabled: 'Alerte',
        visual: 'Visuelle',
        sound: 'Sonore',
        cooldown: 'Délai anti-répétition',
      },
      cooldownUnit: 's',
      cooldownOptions: [15, 30, 60, 120, 300, 600],
      ruleLabels: {
        phone_detected: 'Téléphone détecté',
        eyes_closed_prolonged: 'Yeux fermés de façon prolongée',
        face_absent: 'Visage non détecté',
        head_orientation_changed: 'Orientation de la tête (expérimentale)',
      },
      thresholdsTitle: 'Seuils temporels et de score',
      thresholdsDescription:
        'Modifiables avant le démarrage d’une session ; une session en cours conserve ses réglages.',
      thresholdsNote:
        'Les valeurs hors plage sont ramenées automatiquement dans les bornes autorisées. Les seuils restent expérimentaux et doivent être calibrés.',
      thresholdLabels: {
        prolongedClosureMs: 'Fermeture prolongée des yeux (ms)',
        faceAbsentConfirmMs: 'Confirmation d’absence de visage (ms)',
        phoneScoreThreshold: 'Seuil de score téléphone (0 à 1)',
        phoneMinPositiveSamples: 'Échantillons positifs téléphone requis',
        phoneWindowSamples: 'Fenêtre d’échantillons téléphone',
        phoneClearSamples: 'Échantillons négatifs pour effacer le téléphone',
        analysisIntervalMs: 'Intervalle d’analyse (ms)',
        eyeBlinkClosedThreshold: 'Seuil de fermeture des yeux — clignements (0 à 1)',
        eyeClosureEarThreshold: 'Seuil de fermeture des yeux — EAR (0 à 1)',
        minScorableActiveMs: 'Durée active minimale pour un score (ms)',
        minFaceObservedMs: 'Temps minimal avec visage observé (ms)',
        minFaceCoverageRatio: 'Couverture minimale du visage (0 à 1)',
        headOrientationEnabled: 'Activer l’indicateur expérimental d’orientation de la tête',
      },
      headOrientationNote:
        'Désactivé par défaut. Indicateur facultatif et prudent, jamais interprété comme une distraction, sans impact sur le score ni alerte par défaut.',
      persistenceTitle: 'Stockage local',
      persistenceReady:
        'Les réglages et les sessions sont enregistrés dans ce navigateur (IndexedDB).',
      cameraTitle: 'Caméra et confidentialité',
      cameraSelectLabel: 'Caméra préférée',
      cameraDefaultOption: 'Caméra par défaut du navigateur',
      cameraNote:
        'Une seule caméra active à la fois. Autorisation demandée uniquement au démarrage de la session.',
      cameraPreviewNote:
        'Aperçu : la sélection de caméra sera activée dans une phase ultérieure ; la caméra par défaut est utilisée.',
      dataTitle: 'Données locales',
      dataNote:
        'Les sessions, événements, alertes et réglages sont enregistrés uniquement dans ce navigateur (IndexedDB). Aucune image ni vidéo n’est enregistrée. L’export JSON n’inclut aucun média et l’import n’est pas disponible dans cette version.',
      retentionLabel: 'Durée de conservation',
      retentionKeep: 'Conserver jusqu’à suppression manuelle',
      retentionDaysOption: '{days} jours',
      retentionHint:
        'La purge s’applique au démarrage et après chaque session terminée, aux sessions fermées plus anciennes que la durée choisie.',
      exportLabel: 'Exporter mes données locales (JSON)',
      exportingLabel: 'Export en cours…',
      exportSuccessTitle: 'Export créé',
      exportSuccessBody:
        'Fichier téléchargé : {filename}. Il contient vos matières, objectifs, sessions, événements et réglages ; conservez-le en lieu sûr.',
      exportHint:
        'L’export contient du texte libre (matières, objectifs) et aucun média. Aucun import n’est proposé dans cette version.',
      deleteAllLabel: 'Supprimer toutes mes données locales',
      deletingLabel: 'Suppression en cours…',
      deleteAllConfirmTitle: 'Supprimer toutes les données locales ?',
      deleteAllConfirmBody:
        'Toutes les sessions, événements, alertes et réglages enregistrés dans ce navigateur seront supprimés. Les fichiers exportés restent sur votre appareil. Cette action est irréversible.',
      deleteAllConfirmAction: 'Supprimer définitivement tout',
      deleteAllCancel: 'Annuler',
      deleteAllSuccess: 'Toutes les données locales ont été supprimées.',
      deleteAllBlockedActive: 'Terminez la session en cours avant de supprimer toutes les données.',
      appearanceTitle: 'Apparence et accessibilité',
      appearanceNote:
        'Interface conçue pour être accessible au clavier, avec focus visible, contraste élevé et respect de la réduction des mouvements.',
      appearancePreviewNote:
        'Aperçu : les préférences d’apparence seront ajoutées dans une phase ultérieure.',
      futureSettings: [
        'Choix de la langue de l’interface',
        'Préférences d’affichage et de mouvement réduit',
      ],
    },
    notFound: {
      title: 'Page introuvable',
      description: 'La page demandée n’existe pas dans FocusMind AI.',
    },
  },
} as const;

export type Messages = typeof fr;
