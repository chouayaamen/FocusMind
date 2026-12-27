import { useId } from 'react';
import { cn } from '../lib/cn';

export type MascotPose = 'idle' | 'reading' | 'thinking' | 'cheer' | 'rest';

export interface MascotProps {
  /** Expression and props. Defaults to a friendly wave. */
  pose?: MascotPose;
  /** Rendered width/height in CSS pixels. */
  size?: number;
  className?: string;
  /**
   * Accessible name. When omitted the mascot is decorative (`aria-hidden`),
   * which is the right choice next to text that already carries the meaning.
   */
  label?: string;
  /** `face` crops to the lamp head for compact brand marks. */
  crop?: 'full' | 'face';
  /** Set to false to keep the character completely still. */
  animated?: boolean;
}

const FULL_VIEWBOX = '0 0 160 160';
const FACE_VIEWBOX = '32 6 96 96';

const HAT_TILT: Record<MascotPose, number> = {
  idle: -6,
  reading: 5,
  thinking: -2,
  cheer: -9,
  rest: 3,
};

const INK = '#1e293b';
const SWEATER = '#334155';
const SKIN = '#fde68a';

function starPath(cx: number, cy: number, r: number): string {
  const k = r * 0.28;
  return [
    `M${cx} ${cy - r}`,
    `Q${cx + k} ${cy - k} ${cx + r} ${cy}`,
    `Q${cx + k} ${cy + k} ${cx} ${cy + r}`,
    `Q${cx - k} ${cy + k} ${cx - r} ${cy}`,
    `Q${cx - k} ${cy - k} ${cx} ${cy - r}`,
    'Z',
  ].join(' ');
}

function Arm({ d }: { d: string }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
      <path d={d} fill="none" stroke={SWEATER} strokeWidth="10" strokeLinecap="round" />
    </>
  );
}

function Hand({ cx, cy, r = 7.5 }: { cx: number; cy: number; r?: number }) {
  return <circle cx={cx} cy={cy} r={r} fill={SKIN} stroke={INK} strokeWidth="3" />;
}

/**
 * Lumi — the FocusMind study lamp mascot.
 *
 * A small glowing bulb wearing a blue lampshade hat and a slate sweater.
 * The vector art stays inline so it costs no network request, scales cleanly
 * from 24px avatars to empty-state illustrations, and follows the app palette.
 * Motion is CSS-only and gated behind `prefers-reduced-motion`.
 */
export function Mascot({
  pose = 'idle',
  size = 112,
  className,
  label,
  crop = 'full',
  animated = true,
}: MascotProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glowId = `fm-${uid}-glow`;
  const bulbId = `fm-${uid}-bulb`;
  const shadeId = `fm-${uid}-shade`;
  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };

  const face = (() => {
    switch (pose) {
      case 'reading':
        return (
          <>
            <g className="fm-lumi-eye" fill={INK}>
              <ellipse cx="68" cy="71" rx="3.6" ry="4.8" />
              <ellipse cx="92" cy="71" rx="3.6" ry="4.8" />
              <circle cx="67" cy="69" r="1.3" fill="#ffffff" />
              <circle cx="91" cy="69" r="1.3" fill="#ffffff" />
            </g>
            <circle cx="57" cy="80" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="103" cy="80" r="4.2" fill="#fb923c" opacity="0.55" />
            <path
              d="M74 85Q80 89 86 85"
              fill="none"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        );
      case 'thinking':
        return (
          <>
            <g fill={INK}>
              <ellipse cx="70" cy="66" rx="3.6" ry="5" />
              <ellipse cx="94" cy="66" rx="3.6" ry="5" />
              <circle cx="71" cy="64" r="1.3" fill="#ffffff" />
              <circle cx="95" cy="64" r="1.3" fill="#ffffff" />
            </g>
            <circle cx="58" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="102" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="85" cy="83" r="2.6" fill="none" stroke={INK} strokeWidth="2.6" />
          </>
        );
      case 'cheer':
        return (
          <>
            <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round">
              <path d="M63 68Q68 62 73 68" />
              <path d="M87 68Q92 62 97 68" />
            </g>
            <circle cx="57" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="103" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <path d="M71 79Q80 91 89 79Z" fill={INK} />
            <ellipse cx="80" cy="86.5" rx="4.2" ry="2" fill="#fb7185" />
          </>
        );
      case 'rest':
        return (
          <>
            <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round">
              <path d="M63 68Q68 72 73 68" />
              <path d="M87 68Q92 72 97 68" />
            </g>
            <circle cx="57" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="103" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <path
              d="M74 82Q80 86 86 82"
              fill="none"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        );
      case 'idle':
      default:
        return (
          <>
            <g className="fm-lumi-eye" fill={INK}>
              <ellipse cx="68" cy="68" rx="3.6" ry="5" />
              <ellipse cx="92" cy="68" rx="3.6" ry="5" />
              <circle cx="67" cy="66" r="1.3" fill="#ffffff" />
              <circle cx="91" cy="66" r="1.3" fill="#ffffff" />
            </g>
            <circle cx="58" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <circle cx="102" cy="78" r="4.2" fill="#fb923c" opacity="0.55" />
            <path
              d="M73 81Q80 87 87 81"
              fill="none"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </>
        );
    }
  })();

  const backArms = (() => {
    switch (pose) {
      case 'reading':
        return (
          <>
            <Arm d="M58 101L62 114" />
            <Arm d="M102 101L98 114" />
          </>
        );
      case 'thinking':
        return (
          <>
            <Arm d="M57 102L49 119" />
            <Hand cx={47} cy={121} />
          </>
        );
      case 'cheer':
        return (
          <>
            <Arm d="M58 102L45 81" />
            <Hand cx={43} cy={78} />
            <Arm d="M102 102L115 81" />
            <Hand cx={117} cy={78} />
          </>
        );
      case 'rest':
        return (
          <>
            <Arm d="M58 102L65 112" />
            <Arm d="M102 102L95 112" />
          </>
        );
      case 'idle':
      default:
        return (
          <>
            <Arm d="M58 102L49 119" />
            <Hand cx={47} cy={121} />
            <Arm d="M102 101L118 86" />
            <Hand cx={121} cy={82} />
          </>
        );
    }
  })();

  const front = (() => {
    if (crop === 'face') return null;
    switch (pose) {
      case 'reading':
        return (
          <>
            <path
              d="M55 104Q68 99 80 105Q92 99 105 104L105 127Q92 122 80 128Q68 122 55 127Z"
              fill="#f59e0b"
              stroke={INK}
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <path
              d="M60 104Q69 101 79 106L79 124Q69 120 60 124Z"
              fill="#fff7ed"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M100 104Q91 101 81 106L81 124Q91 120 100 124Z"
              fill="#fff7ed"
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M80 106L80 127" fill="none" stroke={INK} strokeWidth="2.2" />
            <g fill="none" stroke="#cbd5e1" strokeWidth="1.8" strokeLinecap="round">
              <path d="M65 110Q70 109 75 111" />
              <path d="M65 115Q70 114 75 116" />
              <path d="M85 111Q90 109 95 110" />
              <path d="M85 116Q90 114 95 115" />
            </g>
            <Hand cx={58} cy={115} r={6.5} />
            <Hand cx={102} cy={115} r={6.5} />
          </>
        );
      case 'thinking':
        return (
          <>
            <Arm d="M103 103L97 89" />
            <Hand cx={96} cy={86} r={7.5} />
            <g fill="#fbbf24">
              <circle className="fm-lumi-dot" cx="116" cy="42" r="2.6" />
              <circle className="fm-lumi-dot" cx="125" cy="31" r="3.4" />
              <circle className="fm-lumi-dot" cx="136" cy="19" r="4.2" />
            </g>
          </>
        );
      case 'cheer':
        return (
          <g className="fm-lumi-sparkles">
            <path d={starPath(27, 37, 8)} fill="#fbbf24" />
            <path d={starPath(134, 48, 6)} fill="#60a5fa" />
            <path d={starPath(129, 98, 4.5)} fill="#fbbf24" />
            <circle cx="21" cy="58" r="2.2" fill="#60a5fa" />
            <circle cx="143" cy="28" r="2.2" fill="#fbbf24" />
          </g>
        );
      case 'rest':
        return (
          <>
            <g fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeLinecap="round">
              <path className="fm-lumi-steam fm-lumi-steam--a" d="M75 97Q72 93 76 90" />
              <path className="fm-lumi-steam fm-lumi-steam--b" d="M84 96Q81 92 85 89" />
            </g>
            <rect
              x="69"
              y="99"
              width="24"
              height="21"
              rx="6"
              fill="#fff7ed"
              stroke={INK}
              strokeWidth="3"
            />
            <path
              d="M93 104Q102 104 102 109.5Q102 115 93 115"
              fill="none"
              stroke={INK}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <Hand cx={65} cy={112} r={7} />
            <Hand cx={95} cy={112} r={7} />
          </>
        );
      case 'idle':
      default:
        return (
          <g
            className="fm-lumi-wave"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path d="M131 71Q136 77 133 84" />
            <path d="M137 67Q144 77 140 88" />
          </g>
        );
    }
  })();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={crop === 'face' ? FACE_VIEWBOX : FULL_VIEWBOX}
      width={size}
      height={size}
      className={cn('fm-lumi', `fm-lumi--${pose}`, animated && 'fm-lumi--animated', className)}
      {...a11y}
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.55" />
          <stop offset="65%" stopColor="#fde047" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={bulbId} cx="38%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#fffbe6" />
          <stop offset="55%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#fbbf24" />
        </radialGradient>
        <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>

      {crop === 'full' ? (
        <ellipse cx="80" cy="146" rx="42" ry="6" fill="#0f172a" opacity="0.08" />
      ) : null}

      <g className="fm-lumi-body">
        <circle className="fm-lumi-glow" cx="80" cy="62" r="48" fill={`url(#${glowId})`} />

        {crop === 'full' ? (
          <>
            <rect
              x="58"
              y="126"
              width="21"
              height="16"
              rx="8"
              fill={SKIN}
              stroke={INK}
              strokeWidth="3"
            />
            <rect
              x="81"
              y="126"
              width="21"
              height="16"
              rx="8"
              fill={SKIN}
              stroke={INK}
              strokeWidth="3"
            />
            {backArms}
            <rect
              x="53"
              y="92"
              width="54"
              height="41"
              rx="20.5"
              fill={SWEATER}
              stroke={INK}
              strokeWidth="3"
            />
          </>
        ) : null}

        <circle cx="80" cy="64" r="32" fill={`url(#${bulbId})`} stroke={INK} strokeWidth="3" />
        {face}
        <g transform={`rotate(${HAT_TILT[pose]} 80 38)`}>
          <circle cx="80" cy="19" r="4.5" fill="#93c5fd" stroke={INK} strokeWidth="3" />
          <path
            d="M52 36Q53 26 64 24L96 24Q107 26 108 36L114 48Q116 54 109 54L51 54Q44 54 46 48Z"
            fill={`url(#${shadeId})`}
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M57 43Q59 35 67 31"
            fill="none"
            stroke="#bfdbfe"
            strokeWidth="3.2"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M109 51Q113 58 111 64"
            fill="none"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="111" cy="67" r="3.4" fill="#fbbf24" stroke={INK} strokeWidth="2" />
        </g>

        {front}
      </g>
    </svg>
  );
}
