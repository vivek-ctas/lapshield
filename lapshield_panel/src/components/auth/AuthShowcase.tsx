import { BrandLogo } from '@/components/ui';

/**
 * Modular left-side visual showcase for the Auth split layout.
 * Replace the center SVG block whenever a custom brand SVG is supplied.
 */
export function AuthShowcase() {
  return (
    <div className="relative flex flex-col justify-between p-8 lg:p-10 bg-gradient-to-br from-[#0B172A] via-[#0F1D36] to-[#16284A] border-b lg:border-b-0 lg:border-r border-slate-800/40 overflow-hidden">
      {/* Subtle blueprint grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(96,165,250,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(96,165,250,0.22) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl"
      />

      {/* Top brand bar */}
      <div className="relative z-10 flex items-center gap-3">
        <BrandLogo inverted size="md" />
        <span className="rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-blue-300">
          Admin Console
        </span>
      </div>

      {/* Center Lapshield SVG Diagram (placeholder ready for future custom SVG) */}
      <div className="relative z-10 my-8 flex flex-col items-center justify-center">
        <div className="relative w-full max-w-[360px] aspect-square flex items-center justify-center">
          <svg
            viewBox="0 0 360 360"
            className="w-full h-full drop-shadow-[0_0_40px_rgba(37,99,235,0.25)]"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="ls-core-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#0B172A" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="ls-shield-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2D4DE0" />
                <stop offset="100%" stopColor="#4C2CE8" />
              </linearGradient>
            </defs>

            <circle cx="180" cy="180" r="145" fill="url(#ls-core-glow)" />

            {/* Outer dashed orbital ring */}
            <circle
              cx="180"
              cy="180"
              r="128"
              fill="none"
              stroke="rgba(96,165,250,0.28)"
              strokeWidth="1.25"
              strokeDasharray="5 6"
            />
            <circle
              cx="180"
              cy="180"
              r="86"
              fill="none"
              stroke="rgba(59,130,246,0.22)"
              strokeWidth="1"
            />

            {/* Connector lines */}
            <line
              x1="180"
              y1="52"
              x2="180"
              y2="128"
              stroke="rgba(96,165,250,0.35)"
              strokeWidth="1.2"
            />
            <line
              x1="292"
              y1="120"
              x2="224"
              y2="160"
              stroke="rgba(96,165,250,0.35)"
              strokeWidth="1.2"
            />
            <line
              x1="292"
              y1="240"
              x2="224"
              y2="200"
              stroke="rgba(96,165,250,0.35)"
              strokeWidth="1.2"
            />
            <line
              x1="68"
              y1="120"
              x2="136"
              y2="160"
              stroke="rgba(96,165,250,0.35)"
              strokeWidth="1.2"
            />
            <line
              x1="68"
              y1="240"
              x2="136"
              y2="200"
              stroke="rgba(96,165,250,0.35)"
              strokeWidth="1.2"
            />

            {/* Center Shield Emblem */}
            <path
              d="M180 120 L230 142 V184 C230 216 208 242 180 252 C152 242 130 216 130 184 V142 Z"
              fill="url(#ls-shield-grad)"
              stroke="#93C5FD"
              strokeWidth="1.8"
            />
            <path
              d="M163 183 L175 195 L199 169"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Orbital Nodes */}
            {[
              { cx: 180, cy: 52, label: '0.34mm Cut' },
              { cx: 292, cy: 120, label: 'Privacy 9H+' },
              { cx: 292, cy: 240, label: 'UPI Verify' },
              { cx: 68, cy: 120, label: 'Anti-Glare' },
              { cx: 68, cy: 240, label: 'Pan-India' },
            ].map((node) => (
              <g key={node.label}>
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r="18"
                  fill="#0E1B32"
                  stroke="#3B82F6"
                  strokeWidth="1.5"
                />
                <circle cx={node.cx} cy={node.cy} r="5" fill="#60A5FA" />
                <text
                  x={node.cx}
                  y={node.cy + 32}
                  textAnchor="middle"
                  fill="#CBD5E1"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                >
                  {node.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1 text-[11px] font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          LIVE CATALOG · ORDERS · UPI VERIFICATION
        </div>
      </div>

      {/* Bottom tagline */}
      <div className="relative z-10 space-y-3">
        <span className="inline-block rounded-md border border-blue-400/30 bg-blue-500/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-blue-300">
          Factory-Direct · 11&quot; to 18&quot; Displays
        </span>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
          Precision protection. <span className="text-blue-400">Managed in real time.</span>
        </h2>
        <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-md">
          Manage millimeter-exact screen guards, verify manual UPI orders, publish blog guides, and
          track Pan-India dispatches from one unified control panel.
        </p>
        <p className="pt-2 text-[11px] text-slate-400">
          Lapshield · Laptop Screen Guard Manufacturer &amp; Storefront Control
        </p>
      </div>
    </div>
  );
}
