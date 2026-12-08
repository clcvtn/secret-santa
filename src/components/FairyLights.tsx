import type { CSSProperties } from 'react';

interface BulbSpec {
  x: number;
  y: number;
  color: string;
  glow: string;
  delay: string;
  duration: string;
  tilt: number;
}

const BULBS: BulbSpec[] = [
  { x: 52, y: 17, color: '#FCD34D', glow: '#F59E0B', delay: '0s', duration: '3.1s', tilt: -10 },
  { x: 132, y: 27, color: '#F87171', glow: '#DC2626', delay: '0.6s', duration: '3.7s', tilt: -4 },
  { x: 214, y: 31, color: '#FEF3C7', glow: '#FBBF24', delay: '1.2s', duration: '2.9s', tilt: 3 },
  { x: 296, y: 24, color: '#6EE7B7', glow: '#10B981', delay: '0.3s', duration: '4.1s', tilt: 8 },
  { x: 378, y: 15, color: '#FDE68A', glow: '#F59E0B', delay: '1.5s', duration: '3.4s', tilt: -6 },
  { x: 460, y: 24, color: '#FB7185', glow: '#E11D48', delay: '0.9s', duration: '3.0s', tilt: -2 },
  { x: 542, y: 31, color: '#FCD34D', glow: '#D97706', delay: '2.0s', duration: '3.8s', tilt: 4 },
  { x: 624, y: 27, color: '#FEF3C7', glow: '#FBBF24', delay: '0.4s', duration: '3.3s', tilt: 7 },
  { x: 706, y: 17, color: '#6EE7B7', glow: '#059669', delay: '1.7s', duration: '3.9s', tilt: -8 },
  { x: 788, y: 25, color: '#FDE68A', glow: '#F59E0B', delay: '0.8s', duration: '2.8s', tilt: -3 },
  { x: 870, y: 31, color: '#F87171', glow: '#DC2626', delay: '1.4s', duration: '3.6s', tilt: 3 },
  { x: 952, y: 26, color: '#FEF3C7', glow: '#FBBF24', delay: '0.2s', duration: '3.2s', tilt: 7 },
  { x: 1034, y: 16, color: '#FCD34D', glow: '#D97706', delay: '1.9s', duration: '3.5s', tilt: -7 },
  { x: 1116, y: 25, color: '#FB7185', glow: '#E11D48', delay: '1.0s', duration: '4.0s', tilt: 2 },
];

export function FairyLights() {
  return (
    <div
      aria-hidden="true"
      className="no-print w-full overflow-hidden pointer-events-none select-none leading-none"
    >
      <svg
        viewBox="0 0 1168 54"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
        className="w-full h-11 sm:h-13"
      >
        <defs>
          <filter id="bulb-blur" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="5.5" />
          </filter>
        </defs>

        {/* Draped dark evergreen garland wire */}
        <path
          d="M -10 8 Q 185 40 378 13 Q 542 41 706 15 Q 870 41 1034 14 Q 1105 32 1180 12"
          stroke="rgba(18, 36, 28, 0.72)"
          strokeWidth="1.8"
          fill="none"
        />
        <path
          d="M -10 8 Q 185 40 378 13 Q 542 41 706 15 Q 870 41 1034 14 Q 1105 32 1180 12"
          stroke="rgba(245, 224, 178, 0.25)"
          strokeWidth="0.7"
          fill="none"
        />

        {BULBS.map((b, i) => {
          const style = {
            '--twinkle-delay': b.delay,
            '--twinkle-duration': b.duration,
          } as CSSProperties;

          return (
            <g key={i} transform={`translate(${b.x}, ${b.y}) rotate(${b.tilt})`}>
              {/* Soft warm halo */}
              <circle
                cx="0"
                cy="10"
                r="13"
                fill={b.glow}
                filter="url(#bulb-blur)"
                className="animate-halo"
                style={style}
              />
              {/* Vintage brass/pine socket */}
              <rect x="-2.4" y="-1" width="4.8" height="4.5" rx="1" fill="#2A342E" />
              {/* Teardrop glass bulb */}
              <path
                d="M 0 3.2 C 3.4 4.2 4.6 8.2 3.8 11.6 C 3.2 14.1 1.6 15.8 0 16.4 C -1.6 15.8 -3.2 14.1 -3.8 11.6 C -4.6 8.2 -3.4 4.2 0 3.2 Z"
                fill={b.color}
                className="animate-twinkle"
                style={style}
              />
              {/* Tiny inner filament gleam */}
              <ellipse cx="-1.1" cy="8.5" rx="0.9" ry="2.2" fill="#FFFFFF" opacity="0.72" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
