import { cn } from '../../lib/cn';
import { ScenicWindow } from '../ScenicWindow';
import { LumiBuddy } from './LumiBuddy';
import '../../pages/public/landing.css';

export interface LandingArtworkProps {
  bubbleIdle: string;
  bubbleCelebrate?: string;
  celebrate?: boolean;
  chipLabel?: string;
  chipValue?: string;
  showChip?: boolean;
  className?: string;
}

/** The scenic train-window carriage with flat Lumi, shared by the landing and auth pages. */
export function LandingArtwork({
  bubbleIdle,
  bubbleCelebrate = bubbleIdle,
  celebrate = false,
  chipLabel,
  chipValue,
  showChip = true,
  className,
}: LandingArtworkProps) {
  return (
    <div className={cn('landing-art', className)}>
      <div className="landing-sun" aria-hidden="true" />
      <div className="landing-blob" aria-hidden="true" />

      <div className="landing-carriage">
        <div className="landing-window">
          <ScenicWindow showMascot={false} />
        </div>
        <div className="landing-sill-glow" aria-hidden="true" />
        <div className="landing-seat landing-seat--left" aria-hidden="true" />
        <div className="landing-seat landing-seat--right" aria-hidden="true" />
        <div className="landing-cushion" aria-hidden="true" />
        <div className="landing-mascot">
          <LumiBuddy celebrate={celebrate} />
        </div>
        <div key={celebrate ? 'celebrate' : 'idle'} className="landing-bubble" aria-hidden="true">
          {celebrate ? bubbleCelebrate : bubbleIdle}
        </div>
        <div className="landing-cushion-lip" aria-hidden="true" />
        {showChip && chipLabel && chipValue ? (
          <div className="landing-chip" aria-hidden="true">
            <span className="landing-chip-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 2M9 2h6" />
              </svg>
            </span>
            <span className="landing-chip-text">
              <small>{chipLabel}</small>
              <strong>{chipValue}</strong>
            </span>
          </div>
        ) : null}
      </div>

      <div className="landing-sticker landing-sticker--spark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 0c.8 6.8 4.4 10.4 12 12-7.6 1.6-11.2 5.2-12 12-.8-6.8-4.4-10.4-12-12C7.6 10.4 11.2 6.8 12 0Z" />
        </svg>
      </div>
      <div className="landing-sticker landing-sticker--check" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m4 12 5 6L20 6" />
        </svg>
      </div>
    </div>
  );
}
