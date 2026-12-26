import type { CSSProperties } from "react";

export const tones = { accent: "bg-accent", present: "bg-present", late: "bg-late", absent: "bg-absent" };

/** A thin bar for a percentage, with a notch where the minimum is. */
export const Meter = ({
  value,
  tone = "accent",
  minimum,
  delay = 0,
  className = "",
}: {
  value: number;
  tone?: keyof typeof tones;
  minimum?: number;
  delay?: number;
  className?: string;
}) => (
  <span aria-hidden className={`relative block h-1.5 ${className}`}>
    <span className="block h-full overflow-hidden rounded-full bg-bar">
      <span
        className={`bar-grow block h-full rounded-full ${tones[tone]}`}
        style={{ transform: `translateX(${Math.min(100, value) - 100}%)`, "--delay": `${delay}ms` } as CSSProperties}
      />
    </span>
    {minimum !== undefined && <span className="absolute -inset-y-0.5 w-0.5 rounded-full bg-text ring-2 ring-card" style={{ left: `calc(${minimum}% - 1px)` }} />}
  </span>
);
