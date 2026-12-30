import { ReactNode, SVGProps, useId } from 'react';

/**
 * LapShield WEBSITE loader (e-commerce): a shopping cart rolls along while a laptop guard
 * drops into it, the cart bumps, and an "Added" badge pops up. Loops forever.
 *
 *  - Cart rolls (spinning wheels, moving road, speed lines, little sway)
 *  - Laptop guard (with shield badge) drops in with a squash + bounce
 *  - Green "Added" pill pops, then everything resets smoothly
 *  - "LapShield" wordmark + "LOADING..." dots
 *
 * Simple, light, friendly. Transparent background, pure SVG + SMIL, no client JS, no images.
 * Works in Next.js server and client components.
 *
 *   <LapShieldWebsiteLoaderSVG className="mx-auto h-48 w-auto" />                    // light site
 *   <LapShieldWebsiteLoaderSVG theme="dark" label="PREPARING YOUR CART" />           // dark site
 */

type Props = SVGProps<SVGSVGElement> & { theme?: 'light' | 'dark'; label?: string };

const FONT = 'Inter, ui-sans-serif, system-ui, sans-serif';
const INDIGO = '#6366F1';
const DEEP = '#4338CA';
const CYAN = '#22D3EE';
const GREEN = '#10B981';
const T = 3.4; // seconds per loop

const clamp = (v: number) => Math.min(1, Math.max(0, +v.toFixed(3)));
const kt = (...v: number[]) => v.map(clamp).join(';');

function Wheel({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="9" fill="#1E1B4B" />
      <circle cx={cx} cy={cy} r="3.4" fill="#A5B4FC" />
      <line
        x1={cx - 6}
        y1={cy}
        x2={cx + 6}
        y2={cy}
        stroke="#A5B4FC"
        strokeWidth="1.6"
        strokeLinecap="round"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from={`0 ${cx} ${cy}`}
          to={`-360 ${cx} ${cy}`}
          dur="0.7s"
          repeatCount="indefinite"
        />
      </line>
    </g>
  );
}

function Pop({ children, a, b }: { children: ReactNode; a: number; b: number }) {
  return (
    <g opacity="0">
      <g>
        {children}
        <animateTransform
          attributeName="transform"
          type="scale"
          values="0.3;0.3;1.12;1;1;0.9"
          keyTimes={kt(0, a, a + 0.05, a + 0.08, b, b + 0.06)}
          dur={`${T}s`}
          repeatCount="indefinite"
        />
      </g>
      <animate
        attributeName="opacity"
        values="0;0;1;1;0;0"
        keyTimes={kt(0, a, a + 0.04, b, b + 0.06, 1)}
        dur={`${T}s`}
        repeatCount="indefinite"
      />
    </g>
  );
}

export const LapShieldWebsiteLoaderSVG = ({
  theme = 'light',
  label = 'LOADING',
  ...props
}: Props) => {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const dark = theme === 'dark';
  const ink = dark ? '#FFFFFF' : '#1E1B4B';
  const sub = dark ? '#94A3B8' : '#64748B';
  const road = dark ? '#FFFFFF' : '#4338CA';

  return (
    <svg
      viewBox="0 0 320 290"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="LapShield is loading"
      {...props}
    >
      <defs>
        <linearGradient id={id('item')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CYAN} />
          <stop offset="1" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id={id('cart')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6366F1" />
          <stop offset="1" stopColor={DEEP} />
        </linearGradient>
        <filter id={id('blur')} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
      </defs>

      {/* soft backdrop glow */}
      <rect
        x="60"
        y="48"
        width="200"
        height="110"
        rx="55"
        fill={INDIGO}
        opacity="0.2"
        filter={`url(#${id('blur')})`}
      >
        <animate
          attributeName="opacity"
          values="0.14;0.3;0.14"
          dur="2.4s"
          repeatCount="indefinite"
        />
      </rect>

      {/* road (moves left so the cart looks like it rolls forward) */}
      <line
        x1="40"
        y1="167"
        x2="280"
        y2="167"
        stroke={road}
        strokeOpacity="0.25"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="12 12"
      >
        <animate
          attributeName="stroke-dashoffset"
          values="0;-24"
          dur="0.7s"
          repeatCount="indefinite"
        />
      </line>

      {/* speed lines */}
      {[
        { y: 98, x: 58, w: 22, d: 0 },
        { y: 112, x: 48, w: 30, d: 0.2 },
        { y: 126, x: 62, w: 18, d: 0.4 },
      ].map((l) => (
        <line
          key={l.y}
          x1={l.x}
          y1={l.y}
          x2={l.x + l.w}
          y2={l.y}
          stroke={CYAN}
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0.9;0"
            dur="0.9s"
            begin={`${l.d}s`}
            repeatCount="indefinite"
          />
          <animateTransform
            attributeName="transform"
            type="translate"
            values="10 0;-8 0"
            dur="0.9s"
            begin={`${l.d}s`}
            repeatCount="indefinite"
          />
        </line>
      ))}

      {/* ============ CART ============ */}
      <g transform="translate(160 120)">
        {/* sway */}
        <g>
          <animateTransform
            attributeName="transform"
            type="rotate"
            values="-1.4 0 46;1.4 0 46;-1.4 0 46"
            keyTimes="0;0.5;1"
            dur="1.2s"
            repeatCount="indefinite"
            calcMode="spline"
            keySplines="0.45 0 0.55 1;0.45 0 0.55 1"
          />
          {/* bump when the item lands */}
          <g>
            <animateTransform
              attributeName="transform"
              type="translate"
              values="0 0;0 0;0 4;0 -2;0 0;0 0"
              keyTimes={kt(0, 0.34, 0.37, 0.41, 0.45, 1)}
              dur={`${T}s`}
              repeatCount="indefinite"
            />

            {/* handle */}
            <path
              d="M-76 -52 H-60 L-36 20"
              stroke="#312E81"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* basket back */}
            <path d="M-46 -30 H62 L50 22 H-34 Z" fill="#3730A3" />

            {/* ---- laptop guard dropping in ---- */}
            <g transform="translate(8 -24)">
              <g>
                <g>
                  <g>
                    <rect
                      x="-27"
                      y="-19"
                      width="54"
                      height="38"
                      rx="8"
                      fill={`url(#${id('item')})`}
                    />
                    <path d="M-27 -3 H27" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="2" />
                    <rect
                      x="-5"
                      y="-8"
                      width="10"
                      height="5"
                      rx="2.5"
                      fill="#FFFFFF"
                      opacity="0.85"
                    />
                    <path
                      d="M0 -14 L8 -11 V-5 C8 -1 4 2 0 4 C-4 2 -8 -1 -8 -5 V-11 Z"
                      transform="translate(12 12) scale(0.9)"
                      fill="#FFFFFF"
                      opacity="0.95"
                    />
                    <animateTransform
                      attributeName="transform"
                      type="scale"
                      values="1 1;1 1;1.1 0.9;0.97 1.04;1 1;1 1"
                      keyTimes={kt(0, 0.34, 0.37, 0.41, 0.45, 1)}
                      dur={`${T}s`}
                      repeatCount="indefinite"
                    />
                  </g>
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    values="0 -130;0 -130;0 6;0 -3;0 0;0 0"
                    keyTimes={kt(0, 0.07, 0.34, 0.39, 0.43, 1)}
                    dur={`${T}s`}
                    repeatCount="indefinite"
                    calcMode="spline"
                    keySplines="0 0 1 1;0.55 0 0.9 0.6;0.3 0 0.5 1;0.3 0 0.5 1;0 0 1 1"
                  />
                </g>
                <animate
                  attributeName="opacity"
                  values="0;0;1;1;0;0"
                  keyTimes={kt(0, 0.07, 0.1, 0.88, 0.94, 1)}
                  dur={`${T}s`}
                  repeatCount="indefinite"
                />
              </g>
            </g>

            {/* basket front (hides the lower half of the item) */}
            <path d="M-43.2 -18 H59.2 L50 22 H-34 Z" fill={`url(#${id('cart')})`} />
            <g stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.6">
              <line x1="-18" y1="-18" x2="-14" y2="22" />
              <line x1="8" y1="-18" x2="10" y2="22" />
              <line x1="34" y1="-18" x2="32" y2="22" />
              <line x1="-39" y1="-4" x2="56" y2="-4" />
              <line x1="-36" y1="10" x2="53" y2="10" />
            </g>
            {/* rim */}
            <line
              x1="-47"
              y1="-30"
              x2="63"
              y2="-30"
              stroke="#A5B4FC"
              strokeWidth="5"
              strokeLinecap="round"
            />

            {/* chassis + wheels */}
            <path d="M-30 30 H46" stroke="#312E81" strokeWidth="4" strokeLinecap="round" />
            <line x1="-14" y1="30" x2="-14" y2="38" stroke="#312E81" strokeWidth="3" />
            <line x1="36" y1="30" x2="36" y2="38" stroke="#312E81" strokeWidth="3" />
            <Wheel cx={-14} cy={38} />
            <Wheel cx={36} cy={38} />

            {/* "Added" badge */}
            <g transform="translate(8 -76)">
              <Pop a={0.44} b={0.86}>
                <rect x="-40" y="-13" width="80" height="26" rx="13" fill={GREEN} />
                <path
                  d="M-28 0 L-24 4 L-17 -4"
                  stroke="#FFFFFF"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x="6"
                  y="4.2"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="800"
                  fill="#FFFFFF"
                  fontFamily={FONT}
                >
                  Added
                </text>
              </Pop>
            </g>

            {/* landing sparks */}
            {[
              [-1, -1],
              [1, -1],
            ].map(([sx, sy], i) => (
              <line
                key={i}
                x1={8 + sx * 44}
                y1={-34 + sy * 4}
                x2={8 + sx * 56}
                y2={-34 + sy * 12}
                stroke={CYAN}
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0"
              >
                <animate
                  attributeName="opacity"
                  values="0;0;1;0;0"
                  keyTimes={kt(0, 0.34, 0.37, 0.5, 1)}
                  dur={`${T}s`}
                  repeatCount="indefinite"
                />
              </line>
            ))}
          </g>
        </g>
      </g>

      {/* twinkles */}
      {[
        [56, 60, 0],
        [270, 78, 1.1],
        [262, 140, 2.2],
      ].map(([x, y, d], i) => (
        <path
          key={i}
          d={`M${x - 4} ${y}H${x + 4}M${x} ${y - 4}V${y + 4}`}
          stroke={i % 2 ? CYAN : INDIGO}
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0"
        >
          <animate
            attributeName="opacity"
            values="0;0.9;0"
            dur="3s"
            begin={`${d}s`}
            repeatCount="indefinite"
          />
        </path>
      ))}

      {/* ============ WORDMARK ============ */}
      <text
        x="160"
        y="222"
        textAnchor="middle"
        fontSize="32"
        fontWeight="800"
        letterSpacing="-0.8"
        fill={ink}
        fontFamily={FONT}
      >
        Lap<tspan fill={INDIGO}>Shield</tspan>
      </text>
      <text
        x="160"
        y="250"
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
              dur="1.2s"
              begin={`${d}s`}
              repeatCount="indefinite"
            />
          </tspan>
        ))}
      </text>
    </svg>
  );
};

export default LapShieldWebsiteLoaderSVG;
