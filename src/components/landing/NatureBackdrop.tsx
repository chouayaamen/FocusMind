import { useId } from 'react';
import { cn } from '../../lib/cn';
import './NatureBackdrop.css';

const TILE = 600;

function TileUses({ tileId }: { tileId: string }) {
  return (
    <>
      <use href={`#${tileId}`} />
      <use href={`#${tileId}`} x={TILE} />
      <use href={`#${tileId}`} x={TILE * 2} />
    </>
  );
}

export interface NatureBackdropProps {
  className?: string;
  animated?: boolean;
}

/** Full-bleed animated mountain/meadow scenery from the train window, without the carriage frame. */
export function NatureBackdrop({ className, animated = true }: NatureBackdropProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ids = {
    sky: `fm-${uid}-sky`,
    sun: `fm-${uid}-sun`,
    far: `fm-${uid}-far`,
    mid: `fm-${uid}-mid`,
    near: `fm-${uid}-near`,
    clouds: `fm-${uid}-clouds`,
    farTile: `fm-${uid}-far-tile`,
    midTile: `fm-${uid}-mid-tile`,
    nearTile: `fm-${uid}-near-tile`,
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 240"
      preserveAspectRatio="xMidYMid slice"
      className={cn('fm-nature', animated && 'fm-nature--animated', className)}
    >
      <defs>
        <linearGradient id={ids.sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7cc3dc" />
          <stop offset="42%" stopColor="#b9e1e8" />
          <stop offset="72%" stopColor="#e6f2e3" />
          <stop offset="100%" stopColor="#f4ecd0" />
        </linearGradient>
        <radialGradient id={ids.sun} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4c2" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#ffe9a8" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={ids.far} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6f97bb" />
          <stop offset="60%" stopColor="#7fa4c2" />
          <stop offset="100%" stopColor="#a7c4d5" />
        </linearGradient>
        <linearGradient id={ids.mid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9cc28c" />
          <stop offset="100%" stopColor="#6f9e72" />
        </linearGradient>
        <linearGradient id={ids.near} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c7d68d" />
          <stop offset="55%" stopColor="#9fc07c" />
          <stop offset="100%" stopColor="#6f9866" />
        </linearGradient>

        <g id={ids.clouds}>
          <g fill="#fff9ec" opacity="0.92">
            <ellipse cx="96" cy="54" rx="38" ry="13" />
            <ellipse cx="120" cy="45" rx="24" ry="13" />
            <ellipse cx="72" cy="47" rx="18" ry="10" />
            <ellipse cx="300" cy="78" rx="32" ry="11" />
            <ellipse cx="324" cy="70" rx="21" ry="11" />
            <ellipse cx="486" cy="42" rx="42" ry="14" />
            <ellipse cx="516" cy="33" rx="24" ry="12" />
            <ellipse cx="458" cy="35" rx="20" ry="10" />
          </g>
        </g>

        <g id={ids.farTile}>
          <path
            d="M0 146L80 104L150 124L232 76L310 112L380 94L460 124L540 98L600 124L600 300L0 300Z"
            fill="#a9c6d9"
            opacity="0.85"
          />
          <path
            d="M0 152L70 112L120 86L170 116L230 58L285 104L340 84L400 126L462 70L525 108L565 92L600 126L600 300L0 300Z"
            fill={`url(#${ids.far})`}
          />
          <path d="M230 58L247 74L236 77L230 69L221 79L211 76Z" fill="#f5fbff" opacity="0.95" />
          <path d="M462 70L478 84L468 87L462 79L453 88L444 85Z" fill="#f5fbff" opacity="0.95" />
          <path d="M120 86L134 99L125 101L120 93L112 103L103 100Z" fill="#eef8fd" opacity="0.9" />
          <path d="M340 84L352 95L344 97L340 90L332 99L324 96Z" fill="#eef8fd" opacity="0.85" />
        </g>

        <g id={ids.midTile}>
          <path
            d="M0 154Q75 136 150 148T300 144T450 150T600 154L600 300L0 300Z"
            fill={`url(#${ids.mid})`}
          />
          <g fill="#2f5d54">
            <path d="M388 154L397 134L406 154Z" />
            <path d="M402 154L413 128L424 154Z" />
            <path d="M420 154L429 136L438 154Z" />
            <path d="M436 154L446 131L456 154Z" />
            <path d="M454 154L463 138L472 154Z" />
            <path d="M70 152L78 135L86 152Z" />
            <path d="M83 152L92 131L101 152Z" />
            <path d="M99 152L107 137L115 152Z" />
          </g>
        </g>

        <g id={ids.nearTile}>
          <path
            d="M0 166Q100 152 200 162T400 160T600 166L600 300L0 300Z"
            fill={`url(#${ids.near})`}
          />
          <g fill="none" stroke="#e7dc9b" strokeWidth="2" strokeLinecap="round" opacity="0.55">
            <path d="M60 176Q78 168 98 173" />
            <path d="M250 180Q270 171 292 177" />
            <path d="M430 174Q448 166 468 172" />
            <path d="M520 184Q540 176 560 182" />
          </g>
          <g fill="#fff3c0" opacity="0.85">
            <circle cx="140" cy="178" r="2.2" />
            <circle cx="152" cy="182" r="1.8" />
            <circle cx="345" cy="176" r="2" />
            <circle cx="360" cy="181" r="1.6" />
            <circle cx="480" cy="179" r="2" />
          </g>
          <path
            d="M0 190Q60 180 120 188T240 186T360 189T480 186T600 190L600 300L0 300Z"
            fill="#5f8b5a"
            opacity="0.55"
          />
        </g>
      </defs>

      <rect width="1200" height="240" fill={`url(#${ids.sky})`} />
      <circle cx="860" cy="42" r="110" fill={`url(#${ids.sun})`} />
      <g className="fm-nature-clouds">
        <TileUses tileId={ids.clouds} />
      </g>
      <g className="fm-nature-far">
        <TileUses tileId={ids.farTile} />
      </g>
      <g className="fm-nature-mid">
        <TileUses tileId={ids.midTile} />
      </g>
      <g className="fm-nature-near">
        <TileUses tileId={ids.nearTile} />
      </g>
    </svg>
  );
}
