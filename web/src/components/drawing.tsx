import { type CSSProperties, useEffect, useRef, useState } from "react";

import { type DrawingName, type Layer, drawings } from "@shared/drawings";
import { wantsCalm } from "./motion";

const inks = { text: "stroke-text", accent: "stroke-accent", present: "stroke-present", late: "stroke-late", absent: "stroke-absent" };
const fills = { soft: "fill-soft", paper: "fill-card", accent: "fill-[color-mix(in_srgb,var(--accent)_42%,var(--card))]" };

/** A line drawing that leans towards the pointer. Pressing it draws its pen marks again. */
export const Drawing = ({ name, className = "", delay = 200 }: { name: DrawingName; className?: string; delay?: number }) => {
  const ref = useRef<SVGSVGElement>(null);
  const [round, setRound] = useState(0);
  const layers: Layer[] = drawings[name];

  useEffect(() => {
    if (wantsCalm()) return;
    const lean = ({ clientX, clientY }: PointerEvent) => {
      const { current: svg } = ref;
      if (!svg) return;
      const { left, top, width, height } = svg.getBoundingClientRect();
      const limit = (value: number) => Math.max(-1, Math.min(1, value)).toFixed(3);
      svg.style.setProperty("--px", limit((clientX - left - width / 2) / (innerWidth / 2)));
      svg.style.setProperty("--py", limit((clientY - top - height / 2) / (innerHeight / 2)));
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => window.removeEventListener("pointermove", lean);
  }, []);

  let penStrokes = 0;
  return (
    <svg
      ref={ref}
      viewBox="0 0 240 180"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`overflow-visible select-none ${className}`}
      onClick={() => setRound(round + 1)}
    >
      {layers.map(({ depth, strokes }, layer) => (
        <g key={layer} className="drift" style={{ "--depth": depth } as CSSProperties}>
          {strokes.map(({ d, ink = "text", fill, width = 2, pen }, index) => (
            <path
              key={pen ? `${index} ${round}` : index}
              d={d}
              strokeWidth={width}
              className={`${inks[ink]} ${fill ? fills[fill] : ""} ${pen ? "pen" : ""}`}
              style={pen ? ({ "--length": 160, "--delay": `${(round ? 0 : delay) + penStrokes++ * 70}ms` } as CSSProperties) : undefined}
            />
          ))}
        </g>
      ))}
    </svg>
  );
};
