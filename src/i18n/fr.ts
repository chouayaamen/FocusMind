/**
 * French UI copy — Phase 4 default locale (OQ-03 approved proposal: French first,
 * centralized keys so additional locales can be added without redesign).
 * Technical event identifiers remain English in domain contracts; user-facing copy is French.
 */
export const fr = {
  app: {
    name: 'FocusMind AI',
    tagline: 'Restez concentré. Étudiez plus intelligemment.',
    phaseBadge: 'Phase 4 · Coquille applicative',
    localBadge: '100 % local · aucune image envoyée',
    privacySidebarNote:
      'Le traitement vidéo restera dans votre navigateur. Aucune image ni vidéo ne sera envoyée à un serveur.',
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
    bannerTitle: 'Données de démonstration',
    bannerBody:
      'Les chiffres, sessions, graphiques et recommandations de cette page sont des exemples de démonstration clairement identifiés. Aucune donnée réelle n’est encore enregistrée et aucune fonctionnalité de suivi n’est active.',
    previewNote:
      'Aperçu de l’interface uniquement : les contrôles réels seront activés dans les phases suivantes (webcam et vision en Phase 5, sessions et stockage en Phase 7).',
    chartLabel: 'Graphique de démonstration',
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
  },
  errors: {
    boundaryTitle: 'Une erreur inattendue est survenue',
    boundaryBody:
      'La page n’a pas pu s’afficher. Vos données locales ne sont pas affectées par cette coquille de démonstration. Rechargez l’application pour réessayer.',
    reload: 'Recharger l’application',
    routeTitle: 'Page introuvable',
    routeBody: 'La page demandée n’existe pas ou a été déplacée.',
    backHome: 'Retour au tableau de bord',
  },
  loading: {
    label: 'Chargement de la page en cours…',
  },
  pages: {
    dashboard: {
      title: 'Tableau de bord',
      description:
        'Vue d’ensemble de votre étude : temps d’étude, estimation comportementale et sessions récentes.',
      stats: {
        studyTime: 'Temps d’étude cette semaine',
        focusScore: 'Score de focus',
        sessions: 'Sessions terminées',
        alerts: 'Alertes déclenchées',
      },
      statsHint: {
        studyTime: '7 dernières périodes de démonstration',
        focusScore: 'Moyenne pondérée — exemple de démonstration',
        sessions: 'Période de démonstration',
        alerts: 'Téléphone détecté et yeux fermés prolongés',
      },
      quickActionsTitle: 'Actions rapides',
      quickActionsDescription:
        'Les actions ci-dessous ouvrent les pages de la coquille. Le démarrage réel d’une session arrive en Phase 7.',
      startSession: 'Démarrer une session',
      viewHistory: 'Consulter l’historique',
      viewAnalytics: 'Voir l’analytique',
      recentSessionsTitle: 'Sessions récentes',
      recentSessionsDescription: 'Exemples de démonstration — aucune session réelle enregistrée.',
      weeklyOverviewTitle: 'Aperçu hebdomadaire',
      weeklyOverviewDescription:
        'Temps d’étude et temps de concentration estimé (données de démonstration).',
      scoreBreakdownTitle: 'Composantes du score de démonstration',
      scoreBreakdownDescription:
        'Le score est expliqué par ses composantes : temps avec téléphone visible et fermeture prolongée des yeux.',
      phoneComponent: 'Téléphone détecté (exposition)',
      eyesComponent: 'Yeux fermés de façon prolongée (exposition)',
      coverageComponent: 'Couverture d’observation du visage',
      seeAlgorithm: 'Formule et limites détaillées dans la spécification du score (Phase 3).',
    },
    session: {
      title: 'Session d’étude',
      description:
        'Préparez une session, vérifiez le cadrage de la caméra puis suivez votre étude.',
      formTitle: 'Paramètres de la session (aperçu)',
      subjectLabel: 'Matière',
      subjectPlaceholder: 'Ex. Mathématiques',
      objectiveLabel: 'Objectif',
      objectivePlaceholder: 'Ex. Réviser le chapitre 4',
      durationLabel: 'Durée prévue (minutes, facultatif)',
      durationPlaceholder: 'Ex. 25',
      startPreview: 'Démarrer la session',
      stopCamera: 'Arrêter la caméra',
      pause: 'Mettre en pause',
      resume: 'Reprendre',
      end: 'Terminer la session',
      cameraTitle: 'Caméra et surveillance',
      cameraDescription:
        'La caméra ne sera activée qu’après votre autorisation explicite. Vous pourrez l’arrêter immédiatement à tout moment.',
      cameraPreviewPlaceholder: 'Aperçu caméra non actif',
      cameraPreviewHint:
        'Le flux vidéo et la détection locale (MediaPipe) seront intégrés en Phase 5. Aucune image n’est enregistrée ni envoyée.',
      monitoringInactive: 'Surveillance inactive — aperçu',
      privacyPoints: [
        'Autorisation caméra demandée uniquement après un clic explicite.',
        'Traitement des images localement dans le navigateur ; aucune image envoyée.',
        'Arrêt immédiat de la caméra disponible à tout moment.',
        'Aucune reconnaissance d’identité, d’émotion ou diagnostic médical.',
      ],
      previewNote:
        'Les champs et boutons sont désactivés dans cette coquille. La session réelle (minuteur, pause, reprise, fin) sera implémentée en Phase 7.',
    },
    analytics: {
      title: 'Analytique',
      description:
        'Tendances, temps d’étude, interruptions détectées et composantes du score au fil du temps.',
      weeklyChartTitle: 'Temps d’étude et temps de concentration estimé',
      weeklyChartDescription:
        'Exemple de démonstration sur sept jours. Le temps de concentration estimé est dérivé du score comportemental, ce n’est pas une mesure scientifique.',
      sessionScoreChartTitle: 'Scores des sessions de démonstration',
      sessionScoreChartDescription:
        'Chaque barre représente une session de démonstration. Les scores sont des estimations comportementales.',
      interruptionsTitle: 'Interruptions détectées (démonstration)',
      interruptionsDescription:
        'Comptage d’événements confirmés de démonstration. Les détections isolées ne déclenchent ni alerte ni comptage.',
      phoneEvents: 'Événements « téléphone détecté »',
      eyeEvents: 'Événements « yeux fermés de façon prolongée »',
      faceAbsentEvents: 'Périodes sans visage détecté (non pénalisées)',
      coverageLabel: 'Couverture moyenne d’observation du visage',
      callout:
        'Rappel : les données affichées sont fictives et servent uniquement à valider la mise en page. Les statistiques réelles proviendront uniquement des sessions enregistrées localement.',
    },
    history: {
      title: 'Historique des sessions',
      description:
        'Retrouvez les sessions terminées, leurs indicateurs et leurs rapports explicables.',
      filterLabel: 'Filtrer par matière (démonstration)',
      filterPlaceholder: 'Ex. Mathématiques',
      filterHint: 'Filtre de démonstration appliqué aux lignes fictives de cette page.',
      tableCaption: 'Sessions de démonstration',
      columns: {
        date: 'Date',
        subject: 'Matière',
        duration: 'Durée',
        score: 'Score de focus',
        events: 'Événements',
        status: 'État',
      },
      statusCompleted: 'Terminée (démo)',
      eventsSummary: 'Téléphone : {phone} · Yeux fermés prolongés : {eyes}',
      noResultsTitle: 'Aucune session de démonstration ne correspond',
      noResultsBody: 'Modifiez le filtre pour afficher d’autres exemples.',
      detailTitle: 'Rapport de session (aperçu)',
      detailDescription:
        'Le rapport détaillé, la timeline et les recommandations réelles seront construits en Phase 7–8.',
      detailScoreLabel: 'Score de focus de démonstration',
      detailEmptyHint:
        'Sélectionnez une session de démonstration pour afficher un aperçu du rapport.',
      backToDashboard: 'Retour au tableau de bord',
      mockReportNote:
        'Rapport de démonstration : les événements sont présentés comme des observations prudentes, jamais comme des diagnostics ou une mesure scientifique de l’attention.',
    },
    coach: {
      title: 'Coach IA',
      description:
        'Des conseils locaux, déterministes et explicables, fondés uniquement sur vos données enregistrées.',
      localOnlyTitle: 'Coach local uniquement',
      localOnlyBody:
        'Le coach analysera vos sessions et événements localement. Aucun modèle externe ni service cloud n’est connecté dans cette version. Un assistant interactif et un LLM externe optionnel ne seront envisagés qu’ultérieurement, avec consentement explicite.',
      recommendationsTitle: 'Exemples de recommandations (démonstration)',
      recommendationsDescription:
        'Chaque conseil de démonstration est relié aux données qui le justifient. Les recommandations réelles arriveront en Phase 8.',
      evidenceLabel: 'Données à l’origine du conseil',
      disclaimer:
        'Le coach ne prétend pas connaître votre état mental. Les conseils sont des suggestions de méthode, pas un diagnostic.',
      assistantTitle: 'Assistant conversationnel',
      assistantDescription:
        'Interface prévue pour répondre uniquement à partir des données locales autorisées. Non disponible dans cette phase.',
      assistantDisabledButton: 'Assistant — phase ultérieure',
    },
    settings: {
      title: 'Paramètres',
      description: 'Réglages de confidentialité, d’alertes, de caméra et de données locales.',
      previewNote:
        'Tous les contrôles de cette page sont des aperçus désactivés. La persistance réelle des réglages sera implémentée en Phase 7.',
      cameraTitle: 'Caméra et confidentialité',
      cameraSelectLabel: 'Caméra préférée',
      cameraDefaultOption: 'Caméra par défaut du navigateur',
      cameraNote:
        'Une seule caméra active à la fois. Autorisation demandée uniquement au démarrage.',
      alertsTitle: 'Alertes visuelles et sonores',
      alertPhoneLabel: 'Téléphone détecté — alerte visuelle',
      alertEyesLabel: 'Yeux fermés de façon prolongée — alerte visuelle',
      alertSoundLabel: 'Son activé (nécessite une action explicite après chargement)',
      alertCooldownLabel: 'Délai anti-répétition (secondes)',
      alertsNote:
        'Une détection isolée ne déclenche jamais d’alerte. Les valeurs par défaut sont expérimentales et configurables.',
      dataTitle: 'Données locales',
      retentionLabel: 'Durée de conservation',
      retentionKeep: 'Conserver jusqu’à suppression manuelle',
      exportLabel: 'Exporter mes données locales (JSON)',
      deleteAllLabel: 'Supprimer toutes mes données locales',
      dataNote:
        'Les exports et suppressions réels seront disponibles en Phase 7. Aucune image ni vidéo n’est enregistrée.',
      appearanceTitle: 'Apparence et accessibilité',
      appearanceNote:
        'Interface conçue pour être accessible au clavier, avec focus visible, contraste élevé et respect de la réduction des mouvements.',
      futureSettings: [
        'Réglages des seuils expérimentaux (fermeture des yeux, persistance téléphone)',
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
