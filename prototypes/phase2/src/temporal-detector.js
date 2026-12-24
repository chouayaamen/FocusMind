// Temporal blink vs prolonged eye-closure prototype.
// Thresholds below are EXPERIMENTAL Phase 2 defaults for scripted fixture testing only;
// they are not product defaults and must not be read as scientific claims.

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export class TemporalEyeClosureDetector {
  constructor({
    closedThreshold = 0.5,
    openThreshold = 0.35,
    closureDurationMs = 1200,
    releaseDurationMs = 200,
    maxGapMs = 300,
    smoothingWindow = 3,
    gapToleranceMs = 250,
  } = {}) {
    this.cfg = {
      closedThreshold,
      openThreshold,
      closureDurationMs,
      releaseDurationMs,
      maxGapMs,
      smoothingWindow,
      gapToleranceMs,
    };
    this.scores = [];
    this.state = 'open';
    this.closedSince = null;
    this.openSince = null;
    this.lastTimestamp = null;
    this.prolongedEmitted = false;
    this.events = [];
    this.lastSmoothed = null;
  }

  update({ timestampMs, facePresent = true, eyeBlinkAvg = null }) {
    const t = timestampMs;
    const out = { timestampMs: t, state: this.state, smoothedScore: null, events: [] };

    if (!facePresent || eyeBlinkAvg == null || !Number.isFinite(eyeBlinkAvg)) {
      // Face absence suspends face indicators; reset after a gap (not counted as closure).
      if (this.lastTimestamp != null && t - this.lastTimestamp > this.cfg.maxGapMs) {
        this._reset();
      }
      this.lastTimestamp = t;
      out.state = 'suspended';
      return out;
    }

    this.lastTimestamp = t;
    this.scores.push(eyeBlinkAvg);
    if (this.scores.length > this.cfg.smoothingWindow) this.scores.shift();
    const smoothed = median(this.scores);
    this.lastSmoothed = smoothed;
    out.smoothedScore = smoothed;

    const isClosed = smoothed >= this.cfg.closedThreshold;
    const isOpen = smoothed <= this.cfg.openThreshold;

    if (isClosed) {
      this.openSince = null;
      if (this.closedSince == null) {
        this.closedSince = t;
        this.prolongedEmitted = false;
        this.state = 'closed_candidate';
      }
      const duration = t - this.closedSince;
      if (duration >= this.cfg.closureDurationMs && !this.prolongedEmitted) {
        this.prolongedEmitted = true;
        this.state = 'closed_prolonged';
        const ev = {
          type: 'eyes_closed_prolonged',
          timestampMs: t,
          closedSinceMs: this.closedSince,
          observedDurationMs: duration,
          smoothedScore: smoothed,
        };
        this.events.push(ev);
        out.events.push(ev);
      }
    } else if (isOpen) {
      if (this.closedSince != null) {
        if (this.openSince == null) this.openSince = t;
        if (t - this.openSince >= this.cfg.releaseDurationMs) {
          const duration = t - this.closedSince;
          if (!this.prolongedEmitted && duration > 0) {
            const ev = {
              type: 'blink_short',
              timestampMs: t,
              durationMs: duration,
            };
            this.events.push(ev);
            out.events.push(ev);
          }
          this.closedSince = null;
          this.prolongedEmitted = false;
          this.openSince = null;
          this.state = 'open';
        }
      } else {
        this.state = 'open';
      }
    } else {
      // hysteresis band: retain current state; counts as continuing if already closing
      if (this.closedSince != null) {
        this.openSince = null;
      }
    }
    out.state = this.state;
    return out;
  }

  _reset() {
    this.scores = [];
    this.state = 'open';
    this.closedSince = null;
    this.openSince = null;
    this.prolongedEmitted = false;
  }
}
