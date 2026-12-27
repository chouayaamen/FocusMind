import { useEffect, useRef } from 'react';
import { cn } from '../../lib/cn';

export interface LumiBuddyProps {
  /** When true, Lumi hops and points its speech bubble at the primary action. */
  celebrate?: boolean;
  className?: string;
}

const INK = '#15324f';
const PAPER = '#fffdf6';
const BLUE = '#3d7ff0';

/**
 * Flat hand-drawn Lumi from the first-page mockup: a white bulb/jar character with
 * a blue cap, huge round glasses, tiny body with sparkle emblem, and noodle limbs.
 * Inline so the pupils and head can follow the pointer and the wave can animate.
 */
export function LumiBuddy({ celebrate = false, className }: LumiBuddyProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reduceMotion) return;

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;

    const apply = () => {
      frame = 0;
      const rect = svg.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height * 0.42;
      const radiusX = Math.max(220, window.innerWidth * 0.35);
      const radiusY = Math.max(180, window.innerHeight * 0.35);
      const nx = Math.max(-1, Math.min(1, (pointerX - centerX) / radiusX));
      const ny = Math.max(-1, Math.min(1, (pointerY - centerY) / radiusY));
      svg.style.setProperty('--look-x', `${(nx * 7).toFixed(2)}px`);
      svg.style.setProperty('--look-y', `${(ny * 5.5).toFixed(2)}px`);
      svg.style.setProperty('--tilt', `${(nx * 2.4).toFixed(2)}deg`);
    };

    const onPointerMove = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      if (!frame) frame = window.requestAnimationFrame(apply);
    };

    const reset = () => {
      svg.style.setProperty('--look-x', '0px');
      svg.style.setProperty('--look-y', '0px');
      svg.style.setProperty('--tilt', '0deg');
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('blur', reset);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 420 470"
      role="img"
      aria-label="Lumi, la mascotte FocusMind"
      className={cn('lumi-buddy', celebrate && 'lumi-buddy--celebrate', className)}
    >
      <g transform="rotate(-2 210 250)">
        <g className="lumi-buddy__float">
          {/* legs */}
          <path
            d="M184 386 Q180 414 178 430"
            fill="none"
            stroke={INK}
            strokeWidth="17"
            strokeLinecap="round"
          />
          <path
            d="M184 386 Q180 414 178 430"
            fill="none"
            stroke={PAPER}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M236 386 Q240 414 242 430"
            fill="none"
            stroke={INK}
            strokeWidth="17"
            strokeLinecap="round"
          />
          <path
            d="M236 386 Q240 414 242 430"
            fill="none"
            stroke={PAPER}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <ellipse cx="170" cy="444" rx="26" ry="15" fill={PAPER} stroke={INK} strokeWidth="7" />
          <ellipse cx="250" cy="444" rx="26" ry="15" fill={PAPER} stroke={INK} strokeWidth="7" />

          {/* resting arm */}
          <path
            d="M174 326 Q134 326 122 358"
            fill="none"
            stroke={INK}
            strokeWidth="17"
            strokeLinecap="round"
          />
          <path
            d="M174 326 Q134 326 122 358"
            fill="none"
            stroke={PAPER}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="119" cy="365" r="14" fill={PAPER} stroke={INK} strokeWidth="7" />

          {/* body */}
          <path
            d="M176 292 L168 360 Q166 386 190 392 L230 392 Q254 386 252 360 L244 292 Z"
            fill={PAPER}
            stroke={INK}
            strokeWidth="8"
            strokeLinejoin="round"
          />

          {/* chest emblem */}
          <rect x="183" y="317" width="54" height="54" rx="14" fill={BLUE} />
          <path
            d="M210 327 C212 339 215 342 227 344 C215 346 212 349 210 361 C208 349 205 346 193 344 C205 342 208 339 210 327 Z"
            fill={PAPER}
          />

          {/* waving arm */}
          <g className="lumi-buddy__wave">
            <g className="lumi-buddy__wave-arm">
              <path
                d="M246 326 Q286 319 304 288"
                fill="none"
                stroke={INK}
                strokeWidth="17"
                strokeLinecap="round"
              />
              <path
                d="M246 326 Q286 319 304 288"
                fill="none"
                stroke={PAPER}
                strokeWidth="7"
                strokeLinecap="round"
              />
              <circle cx="310" cy="279" r="15" fill={PAPER} stroke={INK} strokeWidth="7" />
            </g>
            <g fill="none" stroke={BLUE} strokeWidth="5" strokeLinecap="round">
              <path d="M332 262 Q340 274 333 287" />
              <path d="M347 258 Q357 273 349 290" />
            </g>
          </g>

          {/* head */}
          <path
            d="M118 104 Q118 76 152 74 L268 74 Q302 76 302 104 L302 232 Q302 300 238 304 L182 304 Q118 300 118 232 Z"
            fill={PAPER}
            stroke={INK}
            strokeWidth="8.5"
            strokeLinejoin="round"
          />

          {/* cap */}
          <path
            d="M136 82 L136 58 Q136 40 156 38 L264 38 Q284 40 284 58 L284 82 Z"
            fill={BLUE}
            stroke={INK}
            strokeWidth="8"
            strokeLinejoin="round"
          />
          <path
            d="M152 58 Q152 48 166 46 L254 46"
            fill="none"
            stroke="#a9d1ff"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.8"
          />

          {/* cheeks */}
          <ellipse cx="136" cy="250" rx="11" ry="8" fill="#ffcf5c" opacity="0.55" />
          <ellipse cx="284" cy="250" rx="11" ry="8" fill="#ffcf5c" opacity="0.55" />

          {/* glasses */}
          <circle
            cx="160"
            cy="192"
            r="45"
            fill="#e9f4ff"
            fillOpacity="0.72"
            stroke={INK}
            strokeWidth="8.5"
          />
          <circle
            cx="260"
            cy="192"
            r="45"
            fill="#e9f4ff"
            fillOpacity="0.72"
            stroke={INK}
            strokeWidth="8.5"
          />
          <path
            d="M205 187 Q210 181 215 187"
            fill="none"
            stroke={INK}
            strokeWidth="8"
            strokeLinecap="round"
          />

          {/* eyes follow the pointer via CSS variables */}
          <g className="lumi-buddy__pupils">
            <g className="lumi-buddy__eyes">
              <ellipse cx="162" cy="194" rx="10" ry="14" fill={INK} />
              <ellipse cx="258" cy="194" rx="10" ry="14" fill={INK} />
              <circle cx="158.5" cy="189" r="3.5" fill="#ffffff" />
              <circle cx="254.5" cy="189" r="3.5" fill="#ffffff" />
            </g>
          </g>

          {/* smile */}
          <path
            d="M195 254 Q210 267 225 254"
            fill="none"
            stroke={INK}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
