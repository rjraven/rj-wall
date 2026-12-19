// Hand-made watercolor + pencil art, drawn with SVG (no image files).
// Same style as RJ's Tic-Tac-Toe.
import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";

/** SVG filters used by the washes and pencil lines. Render once per page. */
export function WatercolorDefs() {
  const region = { filterUnits: "userSpaceOnUse" as const, x: -80, y: -80, width: 2200, height: 600 };
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute", width: 0, height: 0 }} focusable="false">
      <defs>
        <filter id="wc-soft" {...region}>
          <feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="3" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="16" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feGaussianBlur in="d" stdDeviation="0.8" />
        </filter>
        <filter id="wc-grain" {...region}>
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.8 1.15" result="ga" />
          <feComposite in="d" in2="ga" operator="in" result="grain" />
          <feGaussianBlur in="grain" stdDeviation="0.4" />
        </filter>
        <filter id="pencil" {...region}>
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="5" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="9" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.5" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

const BLOBS = [
  "M100 18 C 150 14, 188 52, 184 100 C 180 150, 140 186, 96 182 C 50 178, 14 146, 18 98 C 22 52, 56 22, 100 18 Z",
  "M96 24 C 140 10, 192 44, 180 96 C 170 146, 150 180, 100 178 C 48 176, 20 150, 22 102 C 24 58, 56 36, 96 24 Z",
  "M16 30 C 60 14, 150 20, 186 26 C 192 80, 190 140, 184 176 C 130 186, 60 184, 18 176 C 10 120, 12 70, 16 30 Z",
];

/** A loose watercolor wash, for backgrounds and behind text. shape 2 is a rough rectangle. */
export function Wash({
  color,
  opacity = 0.35,
  className,
  style,
  shape = 0,
  grain = false,
}: {
  color: string;
  opacity?: number;
  className?: string;
  style?: CSSProperties;
  shape?: 0 | 1 | 2;
  grain?: boolean;
}) {
  const other = shape === 2 ? 2 : ((1 - shape) as 0 | 1);
  return (
    <svg
      viewBox="0 0 200 200"
      preserveAspectRatio="none"
      className={cn("pointer-events-none", className)}
      style={style}
      aria-hidden
    >
      <g filter={grain ? "url(#wc-grain)" : "url(#wc-soft)"} style={{ mixBlendMode: "multiply" }}>
        <path d={BLOBS[shape]} fill={color} fillOpacity={opacity} />
        <path d={BLOBS[shape]} fill="none" stroke={color} strokeWidth="5" strokeOpacity={opacity * 0.9} />
        <path d={BLOBS[other]} fill={color} fillOpacity={opacity * 0.4} transform="translate(18 14) scale(0.8)" />
      </g>
    </svg>
  );
}

/** A thin hand-drawn pencil line (dividers, underlines). */
export function PencilLine({ className, variant = 0 }: { className?: string; variant?: number }) {
  const d = [
    "M2 5 C 120 2, 300 8, 498 4",
    "M2 4 C 160 7, 330 2, 498 6",
    "M2 6 C 100 3, 260 7, 498 3",
  ][variant % 3];
  return (
    <svg viewBox="0 0 500 10" preserveAspectRatio="none" className={cn("pointer-events-none h-2.5 w-full", className)} aria-hidden>
      <path d={d} fill="none" stroke="#5b544b" strokeWidth="1.2" strokeOpacity="0.55" strokeLinecap="round" filter="url(#pencil)" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const PIGMENTS = ["#3b5998", "#f39a1f", "#3f9fb0", "#ef6a3a", "#7db36a", "#8a5434", "#b05da8"];

/** Pick a stable pigment for a name, so each author keeps the same colour. */
export function pigmentFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return PIGMENTS[h % PIGMENTS.length];
}

/** Round painted avatar with an initial. */
export function PaintAvatar({ name, className }: { name: string; className?: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "G";
  return (
    <span aria-hidden className={cn("relative inline-flex shrink-0 items-center justify-center", className)}>
      <Wash color={pigmentFor(name)} opacity={0.55} shape={(name.length % 2) as 0 | 1} grain className="absolute inset-0 size-full" />
      <span className="relative font-hand text-[22px] font-bold leading-none text-ink">{initial}</span>
    </span>
  );
}
