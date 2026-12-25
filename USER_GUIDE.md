# FocusMind AI — User Guide (v1.0.0)

FocusMind AI is a **local-first, single-user study companion** that runs entirely in your browser. Camera analysis, session records, history, analytics, export and the coach all stay on your computer. Nothing is uploaded; there is no account or cloud service.

> **Important:** FocusMind does **not** measure attention, concentration, fatigue, sleepiness or mental state. The Focus Score is a transparent behavioral **estimate** based on two observed behaviors (visible phone in the camera field, prolonged eye closure) and observation coverage. It is not a medical device and must not be used for high-stakes decisions.

## 1. Requirements and starting the app

- A desktop/laptop browser with webcam support in a **secure context**: `https://` or `http://localhost` / `http://127.0.0.1` (Edge/Chromium is the validated browser; Firefox/Safari are best-effort and not validated in this release).
- Use the locally built app (`npm run preview` at `http://127.0.0.1:4173` or a static HTTPS host configured with the required headers — see `docs/DEPLOYMENT.md`).
- Camera permission is requested **only** when you click “Démarrer la session” (or “Reprendre la session”). No audio is recorded or requested (video-only stream).

## 2. First-run settings (`Paramètres`)

- **Règles expérimentales**
  - Sound is **off** by default and can only be activated by an explicit click (“Autoriser les alertes sonores” / “Activer le son maintenant”); alert tones are synthesized locally with no audio files. If the browser blocks audio, the error is shown and visual alerts continue.
  - Per-event alert rules: enable/disable, visual/sound channels, cooldown (15/30/60/120/300/600 s). Defaults: phone and prolonged eye closure enabled visual+sound (sound requires preference+unlock), cooldown 60 s; face absence and optional head-orientation rule disabled by default (cooldown 120 s).
  - Thresholds (experimental, saved in this browser and applied to **new** sessions only; an active session keeps its immutable snapshot): prolonged closure (default 1500 ms), face-absence confirmation (1500 ms), analysis interval (250 ms), phone confidence threshold (0.20) and sample window (3 positives/5, clear 3), eye closure thresholds, minimum scorable active time (30 000 ms), minimum face-observed time (10 000 ms), minimum face coverage (0.20), opt-in head-orientation indicator (disabled by default).
  - Values outside allowed ranges are automatically clamped; rules are saved locally in IndexedDB.
- **Données locales**
  - **Durée de conservation:** default “Conserver jusqu’à suppression manuelle” (`null`); or 7/30/90/180/365 days. Retention pruning runs at app startup and after each completed session, deleting only closed sessions (`completed`/`error`) whose end time is older than the chosen duration (with their events/alerts). Active/paused sessions are never pruned automatically.
  - **Exporter mes données locales (JSON):** downloads `focusmind-export-YYYYMMDD-HHmmss.json` (local time) containing all sessions, nested events/alerts, settings and metrics. It contains **no images/video/audio/landmarks**. It contains your free-text subjects/objectives — store the file safely. There is **no import/restore** in v1.
  - **Supprimer toutes mes données locales:** requires explicit confirmation; deletes all sessions/events/alerts/settings in this browser and resets default settings. This cannot be undone (previously exported files outside the app are not affected). Blocked while a session is in progress; finish/end the session first.
- **Caméra et confidentialité / Apparence:** currently labeled preview cards (camera selector and appearance preferences are not active in this release; the default browser camera is used).
- Storage status: the Settings page shows a loading/error banner with a retry button if local storage cannot be opened or is degraded.

## 3. Running a study session (`Session d’étude`)

1. Open **Session d’étude**, enter a **Matière** (required, 1–60 chars), optional **Objectif** (0–200 chars) and optional **Durée prévue** (1–600 min; display countdown/overtime only — the session never stops automatically).
2. Click **Démarrer la session**. The browser may ask for camera permission. The session becomes **active** only after the local camera, worker and local models are ready (video preview 640×480 ideal, frames analysed locally at ~4 Hz).
3. During an active session:
   - **Temps actif** (monotonic timer) and optional remaining/overtime are shown; the global “Caméra active — traitement local” indicator appears at the top.
   - **Mettre en pause** stops sampling/camera, closes active events and freezes the active timer; the worker/models stay resident. Resuming (**Reprendre la session**) requires an explicit click and reacquires the camera.
   - **Arrêter la caméra** immediately releases the camera and moves the session to paused (`Caméra arrêtée`).
   - Switching tab/ hiding the page auto-pauses with reason “Onglet inactif”; it never auto-resumes.
   - **Terminer la session** releases resources, closes events, computes the final score and saves the session locally.
   - A session in progress is protected by a cross-tab lock; a second tab shows “Une session est déjà active dans un autre onglet…” and cannot start another session or overwrite the active one.
4. **Persistence status** is shown under the state card: “Enregistrée localement — dernier point de contrôle à HH:MM:SS”, “Enregistrement local en cours…” or a storage-error warning. Checkpoints are written every 5 s while active and on events/state changes. If local storage fails, the session continues in memory, is never marked saved, and the summary tells you it will disappear on reload.
5. **After ending** the summary shows active/paused times, planned duration, Focus Score panel (components, weights, penalties, coverage, formula version, disclaimer), confirmed events, alerts with delivery outcomes (visual shown, sound played/failed/not configured), limits, and a **Voir le rapport dans l’historique** link.
6. **What is observed (and not):**
   - `Téléphone détecté` = a phone is visible in the camera field after multi-frame confirmation. **It does not mean the phone is being used**, and a phone out of frame or hidden is not detected.
   - `Yeux fermés de façon prolongée` = prolonged eye closure after temporal confirmation. A normal blink is not reported. Observation only — no diagnosis of drowsiness/fatigue.
   - `Visage non détecté` = face absent; face indicators are suspended and this is **never** counted as distraction or penalized.
   - `Orientation de la tête` = optional cautious indicator (disabled by default, never a distraction, no score impact).
7. **Errors and recovery:**
   - Camera denied/not found/busy: a specific French error card appears; “Réessayer” retries the same session, “Abandonner” discards the failed attempt (the error session record remains in history as `Erreur`).
   - Worker/camera error mid-session: error time is excluded from active time; retry continues the same session accumulators or discard returns to the form.
   - Cancel before the session ever becomes active: “Annuler le démarrage” returns to the form and removes the never-active starting record.
   - After a reload/crash during an active/paused session, the next app start finalizes the orphaned session as **Interrompue — récupérée** from the last checkpoint (no extrapolated time, no automatic monitoring resume). It appears in History with the recovered badge and a recovered-score note; Dashboard shows a recovered-sessions notice.

## 4. Dashboard (`Tableau de bord`)

- Current ISO week (Monday–Sunday local time) stats: tracked active study time, weighted behavioral Focus Score (average weighted by each scored session’s active time), completed/error sessions, alerts emitted.
- Weekly activity chart (tracked time and derived estimated focus time per day, accessible image + value table) and score breakdown exposures/coverage with the behavioral-estimate disclaimer.
- Recent persisted sessions and quick links to start a session, Analytics and History. Zero-data/empty states are shown when nothing is stored.

## 5. Analytics (`Analytique`)

- Choose period: **7 derniers jours**, **30 derniers jours**, or **12 dernières semaines** (bucketed by day or ISO week); filter by **Matière**.
- Summary cards: period score (activeMs-weighted average over scored sessions; “Données insuffisantes” when none), tracked active time, derived estimated focus time, session counts (partial/unscored/recovered counts in hints).
- Activity chart + score-by-period chart; interruption breakdown (confirmed phone/eye events, face-absent periods informational, face coverage, alerts, durations); confirmed-event timeline (latest 25, with total count note); definitions/limits note (local-time days, Monday ISO weeks, `createdAt` anchor, insufficient sessions excluded and counted, estimated focus time is derived, not attention).
- Loading/error-with-retry/empty states.

## 6. History (`Historique`)

- Paginated list (20 per page + “Charger plus de sessions”), filter by subject, status badges (`Terminée`, `Interrompue — récupérée`, `Erreur`, or active states).
- Select **Voir le rapport** to open a persisted session report: metadata (created/started/ended/last checkpoint/end reason), recovered/error notes, Focus Score panel (with recovered-score explanation when applicable), confirmed-event timeline, alert delivery list.
- **Compare with another session:** pick another loaded session to see side-by-side values and deltas (`Écart = session comparée − session affichée`) for score, active time, phone-visible time, prolonged eye closure, coverage, event counts and alerts.
- **Delete this session:** explicit confirmation (“Supprimer cette session ?”); deletes the session with its events and alerts; settings are untouched. Disabled for a session still in progress. The deletion persists after reload.
- Deep link `?session=<id>` opens a specific report (used by Dashboard/Coach source links).
- Empty/no-filter/error states are explicit; no demo data is shown.

## 7. Coach (`Coach IA`) — local deterministic coach

- Explicit notice: **“Coach local déterministe — aucun LLM externe connecté”**; recommendations/summaries/answers are computed in your browser from local sessions only; no external service, no images/video, no network requests.
- **Résumé du jour:** today’s closed sessions (local day), active time, score/insufficient-data, derived estimated focus time, phone/eye event counts, alerts.
- **Tendance hebdomadaire:** current ISO week vs previous week comparison (sessions, active time, score, phone/eye events; deltas) plus a four-week table.
- **Recommandations:** triggered by deterministic rules over the last 14 rolling days (7 days for regularity). Each card shows:
  - **Observation** (the factual metric with counts/times),
  - **Piste de méthode** (a cautious study-method suggestion, never a diagnosis or guarantee),
  - **Sources locales** with links to the exact supporting session reports and confirmed-event count.
  Rules: repeated visible-phone events (≥2), repeated prolonged eye-closure events (≥2), low face coverage (<50%/partial), sessions spread over ≥3 distinct days in the last 7 days, or a positive routine (≥2 scored clean sessions, weighted score ≥85, coverage ≥50%, no phone/eye events). If no rule is triggered, the page says so and adds no generic advice.
- **Assistant local:** type a question or click an example. Supported local topics: daily summary (e.g. “Résumé du jour”), weekly summary (“Résume ma semaine”), phone events, eye-closure events, face coverage, score, subjects breakdown, recommendations. Answers show local values and source session links/event counts, plus “Réponse produite localement — aucune donnée n’a quitté ce navigateur.” Unsupported questions receive an explicit refusal; missing/insufficient data receives a no-data message; nothing is invented. “Effacer la conversation” clears displayed exchanges.

## 8. Settings data, privacy and retention

- All persistent data lives in browser IndexedDB database `focusmind` on this origin (structured records only; no raw media/blobs/landmarks). The only other browser storage used is a temporary `localStorage` lock lease fallback if the browser lacks Web Locks; no cookies/sessionStorage/analytics.
- Clearing browser site data/browser storage removes FocusMind data (the app will create a fresh empty database next time). Export first if you want a backup.
- Deleting a session or all data in the app removes those local records permanently; exported files remain on your device unless you delete them.
- No external LLM, no upload/import, no telemetry; MediaPipe’s built-in telemetry attempt is blocked by strict CSP and the runtime network guard (see `PRIVACY_AUDIT.md`).

## 9. Troubleshooting

| Symptom | What it means / what to do |
| --- | --- |
| “L’accès à la caméra a été refusé…” (`CAMERA_PERMISSION_DENIED`) | Allow camera permission in the browser site settings, check no policy blocks it, then retry. |
| “Aucune caméra ne correspond…” (`CAMERA_NOT_FOUND`) | Connect/enable a camera or choose the default camera; retry. |
| “La caméra est déjà utilisée…” (`CAMERA_BUSY_OR_UNREADABLE`) | Close other apps/tabs using the camera, reconnect, retry. |
| “La caméra a été interrompue ou déconnectée…” (`CAMERA_TRACK_ENDED`) | Reconnect camera or check permission; retry or discard; error time is excluded. |
| `SESSION_VIDEO_UNAVAILABLE` | Reload the page; internal preview element missing. |
| Vision worker/model load failure (`VISION_*`) | Ensure `npm run prepare-assets` was run and `/workers`, `/wasm`, `/models` are served locally with strict headers; retry. |
| “Une session est déjà active dans un autre onglet…” | Another tab owns monitoring. Finish/end it in that tab (or close that tab) before starting here. |
| Storage blocked/open/migration error banner | Another tab may be blocking an upgrade or storage is unavailable; close other app tabs, check private mode/storage permissions, retry. Existing data is not deleted by failed migrations. |
| Quota-exceeded/write error during a session | Free browser storage or export/delete old sessions; the current session continues in memory but is not saved and the summary warns it will disappear on reload. |
| Score shows “Données insuffisantes” | Active time below the minimum (default 30 s) or conditions not met; no numeric score is invented. |
| Score shows “Estimation partielle” | Face observation below the minimum time/coverage; only the phone component is used with renormalized weight 100. |
| Coach shows “Aucune recommandation déclenchée” | No rule threshold was met for the lookback window; no generic advice is fabricated. |
| Assistant refuses or says no data | Question not covered by local topics, or no closed sessions in the relevant window. Try an example question or complete a session. |
| Sound alert does not play | Enable the sound preference via an explicit click in Settings; unlock audio on that page; visual alerts still appear. |
| Recovered session appears after reload | The previous session was still active/paused at checkpoint; it was finalized as interrupted from the last checkpoint without extrapolation. You can view or delete it in History. |

## 10. Known limitations

- Focus Score is a behavioral estimate only, built from visible phone and prolonged eye closure with observation coverage; it does not see a phone out of frame, hidden or not held near the camera field; glasses/lighting/occlusions and distance affect detections. Thresholds are experimental defaults, not validated scientific values.
- Browser coverage: Edge 159 (Chromium) validated; Firefox/Safari not tested. Real-world lighting/glasses/pose/phone-position and long-duration/hardware performance validation remain open; see `docs/qa/QA_REPORT.md` and `PERFORMANCE_REPORT.md`.
- Coach is deterministic and keyword-based (French); no generative AI or external LLM is available. No data import/restore; export is JSON only. Project license is undecided (`OQ-04`).
