import { ReactNode, SVGProps, useEffect, useId, useRef, useState } from 'react';

/**
 * LapShield loader (no circles / ripples / orbits): a short "story" that loops.
 * Tuned to the Lapshield Panel color palette (#2D4DE0 -> #4C2CE8, #0B172A, #38BDF8).
 */

type Props = SVGProps<SVGSVGElement> & { theme?: 'light' | 'dark'; label?: string };

const FONT = 'Inter, ui-sans-serif, system-ui, sans-serif';
const PRIMARY = '#2D4DE0';
const ACCENT = '#38BDF8';
const VIOLET = '#4C2CE8';
export const LAPSHIELD_LOADER_DURATION_MS = 2200;
const T = LAPSHIELD_LOADER_DURATION_MS / 1000; // seconds per full animation story
const SCALE = T / 4.6; // keeps fixed-duration accents proportional to the main loop

/**
 * Keep a loader visible for at least one full animation cycle when `loading` is true
 * on mount, so fast API responses never cut the animation off mid-story.
 * Returns false immediately if `loading` was already false on mount (no flash on
 * subsequent routes or on fresh login visits).
 */
export function useMinimumLoaderTime(
  loading: boolean,
  minMs = LAPSHIELD_LOADER_DURATION_MS,
): boolean {
  const startedLoading = useRef(loading);
  const [minElapsed, setMinElapsed] = useState(!startedLoading.current);

  useEffect(() => {
    if (!startedLoading.current) return;
    const timer = window.setTimeout(() => setMinElapsed(true), minMs);
    return () => window.clearTimeout(timer);
  }, [minMs]);

  return loading || !minElapsed;
}

const clamp = (v: number) => Math.min(1, Math.max(0, +v.toFixed(3)));
const kt = (...v: number[]) => v.map(clamp).join(';');

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  return `#${A.map((x, i) =>
    Math.round(x + (B[i] - x) * t)
      .toString(16)
      .padStart(2, '0'),
  ).join('')}`;
};

const SEGMENTS = 10;

function Pop({ a, children, x, y }: { a: number; children: ReactNode; x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g opacity="0">
        {children}
        <animate
          attributeName="opacity"
          values="0;0;1;1"
          keyTimes={kt(0, a, a + 0.04, 1)}
          dur={`${T}s`}
          repeatCount="indefinite"
        />
        <animateTransform
          attributeName="transform"
          type="scale"
          values="0.4;0.4;1.08;1;1"
          keyTimes={kt(0, a, a + 0.045, a + 0.07, 1)}
          dur={`${T}s`}
          repeatCount="indefinite"
        />
      </g>
    </g>
  );
}

export const LapShieldLoaderSVG = ({ theme = 'light', label = 'LOADING', ...props }: Props) => {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const dark = theme === 'dark';
  const ink = dark ? '#FFFFFF' : '#0B172A';
  const sub = dark ? '#94A3B8' : '#64748B';
  const base = dark ? '#1E293B' : '#DBEAFE';
  const seg = dark ? '#FFFFFF' : PRIMARY;

  const fadeOut = (
    <animate
      attributeName="opacity"
      values="1;1;0;0"
      keyTimes={kt(0, 0.93, 0.985, 1)}
      dur={`${T}s`}
      repeatCount="indefinite"
    />
  );

  return (
    <svg
      viewBox="0 0 320 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="LapShield is loading"
      {...props}
    >
      <defs>
        <linearGradient id={id('line')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={PRIMARY} />
          <stop offset="1" stopColor={ACCENT} />
        </linearGradient>
        <linearGradient id={id('shield')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#60A5FA" />
          <stop offset="0.5" stopColor={PRIMARY} />
          <stop offset="1" stopColor={VIOLET} />
        </linearGradient>
        <linearGradient id={id('screen')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#162544" />
          <stop offset="1" stopColor="#0B172A" />
        </linearGradient>
        <clipPath id={id('scr')}>
          <rect x="98" y="60" width="124" height="80" rx="5" />
        </clipPath>
        <filter id={id('blur')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      <rect
        x="70"
        y="56"
        width="180"
        height="108"
        rx="44"
        fill={PRIMARY}
        opacity="0.28"
        filter={`url(#${id('blur')})`}
      >
        <animate
          attributeName="opacity"
          values="0.16;0.38;0.16"
          dur={`${2.3 * SCALE}s`}
          repeatCount="indefinite"
        />
      </rect>

      <g>
        {fadeOut}

        {/* ============ LAPTOP ============ */}
        <rect
          x="98"
          y="60"
          width="124"
          height="80"
          rx="5"
          fill={`url(#${id('screen')})`}
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0;1;1"
            keyTimes={kt(0, 0.22, 0.32, 1)}
            dur={`${T}s`}
            repeatCount="indefinite"
          />
        </rect>
        <path
          d="M70 152 H250 L243 166 Q241 168 237 168 H83 Q79 168 77 166 Z"
          fill={base}
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0;1;1"
            keyTimes={kt(0, 0.2, 0.3, 1)}
            dur={`${T}s`}
            repeatCount="indefinite"
          />
        </path>
        <rect x="140" y="152" width="40" height="5" rx="2.5" fill={PRIMARY} opacity="0.35" />

        <rect
          x="90"
          y="52"
          width="140"
          height="96"
          rx="11"
          stroke={`url(#${id('line')})`}
          strokeWidth="4"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset="1"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="1;0;0"
            keyTimes={kt(0, 0.28, 1)}
            dur={`${T}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.45 0 0.55 1;0 0 1 1"
          />
        </rect>
        <path
          d="M70 152 H250 L243 166 Q241 168 237 168 H83 Q79 168 77 166 Z"
          stroke={`url(#${id('line')})`}
          strokeWidth="3.4"
          strokeLinejoin="round"
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset="1"
        >
          <animate
            attributeName="stroke-dashoffset"
            values="1;1;0;0"
            keyTimes={kt(0, 0.1, 0.34, 1)}
            dur={`${T}s`}
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0 0 1 1;0.45 0 0.55 1;0 0 1 1"
          />
        </path>

        {/* ============ PAGE BUILDS ON THE SCREEN ============ */}
        <g clipPath={`url(#${id('scr')})`}>
          <g>
            <animate
              attributeName="opacity"
              values="1;1;0.3;0.3"
              keyTimes={kt(0, 0.7, 0.8, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />
            <Pop a={0.3} x={106} y={70}>
              <rect width="108" height="8" rx="4" fill="#FFFFFF" opacity="0.55" />
              <rect x="94" y="1.5" width="12" height="5" rx="2.5" fill={ACCENT} />
            </Pop>
            {[0, 1, 2].map((i) => (
              <Pop key={i} a={0.38 + i * 0.06} x={106 + i * 38 + 16} y={96}>
                <rect x="-16" y="-14" width="32" height="28" rx="5" fill="#FFFFFF" opacity="0.2" />
                <rect
                  x="-11"
                  y="-9"
                  width="22"
                  height="11"
                  rx="3"
                  fill={i === 1 ? ACCENT : '#93C5FD'}
                  opacity="0.9"
                />
                <rect x="-11" y="6" width="14" height="3" rx="1.5" fill="#FFFFFF" opacity="0.7" />
              </Pop>
            ))}
            <Pop a={0.56} x={106} y={118}>
              <rect width="80" height="5" rx="2.5" fill="#FFFFFF" opacity="0.45" />
            </Pop>
            <Pop a={0.6} x={106} y={127}>
              <rect width="54" height="5" rx="2.5" fill="#FFFFFF" opacity="0.3" />
            </Pop>
          </g>

          <rect x="98" y="60" width="124" height="80" fill="#FFFFFF" opacity="0">
            <animate
              attributeName="opacity"
              values="0;0;0.55;0;0"
              keyTimes={kt(0, 0.7, 0.725, 0.82, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />
          </rect>
        </g>

        {/* ============ SHIELD DROPS IN ============ */}
        <g transform="translate(160 100)">
          <g opacity="0">
            <g>
              <path
                d="M0 -36 L28 -26 V2 C28 20 14 32 0 38 C-14 32 -28 20 -28 2 V-26 Z"
                fill="#0B172A"
                opacity="0.35"
                transform="translate(0 4)"
              />
              <path
                d="M0 -36 L28 -26 V2 C28 20 14 32 0 38 C-14 32 -28 20 -28 2 V-26 Z"
                fill={`url(#${id('shield')})`}
                stroke="#FFFFFF"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <path d="M0 -36 L-28 -26 V2 C-28 20 -14 32 0 38 Z" fill="#FFFFFF" opacity="0.14" />
              <path
                d="M-12 2 L-3 11 L14 -9"
                stroke="#FFFFFF"
                strokeWidth="5.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset="1"
              >
                <animate
                  attributeName="stroke-dashoffset"
                  values="1;1;0;0"
                  keyTimes={kt(0, 0.73, 0.81, 1)}
                  dur={`${T}s`}
                  repeatCount="indefinite"
                />
              </path>
              <animateTransform
                attributeName="transform"
                type="scale"
                values="1 1;1 1;1.1 0.9;0.97 1.04;1 1;1 1"
                keyTimes={kt(0, 0.7, 0.73, 0.77, 0.81, 1)}
                dur={`${T}s`}
                repeatCount="indefinite"
              />
            </g>
            <animate
              attributeName="opacity"
              values="0;0;1;1"
              keyTimes={kt(0, 0.6, 0.64, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 -90;0 -90;0 6;0 0;0 0"
              keyTimes={kt(0, 0.6, 0.7, 0.74, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />
          </g>
        </g>

        {[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([sx, sy], i) => (
          <line
            key={i}
            x1={160 + sx * 44}
            y1={100 + sy * 34}
            x2={160 + sx * 58}
            y2={100 + sy * 44}
            stroke={ACCENT}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0"
          >
            <animate
              attributeName="opacity"
              values="0;0;1;0;0"
              keyTimes={kt(0, 0.7, 0.725, 0.82, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />
          </line>
        ))}
      </g>

      {[
        [48, 70, 0],
        [276, 92, 1.1],
        [262, 176, 2.2],
        [58, 160, 3.2],
      ].map(([x, y, d], i) => (
        <path
          key={i}
          d={`M${x - 4} ${y}H${x + 4}M${x} ${y - 4}V${y + 4}`}
          stroke={i % 2 ? ACCENT : PRIMARY}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0.9;0"
            dur={`${3 * SCALE}s`}
            begin={`${d * SCALE}s`}
            repeatCount="indefinite"
          />
        </path>
      ))}

      {/* ============ WORDMARK ============ */}
      <text
        x="160"
        y="212"
        textAnchor="middle"
        fontSize="32"
        fontWeight="800"
        letterSpacing="-0.8"
        fill={ink}
        fontFamily={FONT}
      >
        Lap<tspan fill={PRIMARY}>Shield</tspan>
      </text>

      {/* segmented meter */}
      <g>
        {Array.from({ length: SEGMENTS }, (_, i) => {
          const s = 0.08 + i * 0.06;
          const on = mix(PRIMARY, ACCENT, i / (SEGMENTS - 1));
          return (
            <rect
              key={i}
              x={92 + i * 14}
              y="234"
              width="10"
              height="6"
              rx="3"
              fill={seg}
              fillOpacity="0.14"
            >
              <animate
                attributeName="fill"
                values={`${seg};${seg};${on};${on};${seg}`}
                keyTimes={kt(0, s, s + 0.025, 0.93, 0.985)}
                dur={`${T}s`}
                repeatCount="indefinite"
              />
              <animate
                attributeName="fill-opacity"
                values="0.14;0.14;1;1;0.14"
                keyTimes={kt(0, s, s + 0.025, 0.93, 0.985)}
                dur={`${T}s`}
                repeatCount="indefinite"
              />
            </rect>
          );
        })}
      </g>

      <text
        x="160"
        y="266"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        letterSpacing="3.2"
        fill={sub}
        fontFamily={FONT}
      >
        {label}
        {[0, 0.2, 0.4].map((d) => (
          <tspan key={d}>
            .
            <animate
              attributeName="opacity"
              values="0.2;1;0.2"
              dur={`${1.2 * SCALE}s`}
              begin={`${d * SCALE}s`}
              repeatCount="indefinite"
            />
          </tspan>
        ))}
      </text>
    </svg>
  );
};

export default LapShieldLoaderSVG;
