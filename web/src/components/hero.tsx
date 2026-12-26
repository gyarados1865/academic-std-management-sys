import { ArrowDownRight, ArrowUpRight, type LucideIcon } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { Link } from "react-router";

import type { Point } from "@shared/trend";
import { useWidth } from "./charts";
import { BigNumber } from "./stats";

const HEIGHT = 92;

/** A smooth line through the points, flat at each of them, so it never swings above or below what was measured. */
const curve = (spots: [number, number][]) =>
  spots
    .map(([x, y], index) => {
      if (!index) return `M${x} ${y}`;
      const [px, py] = spots[index - 1]!;
      const middle = (px + x) / 2;
      return `C${middle} ${py} ${middle} ${y} ${x} ${y}`;
    })
    .join("");

const Line = ({ points, name, active, onActive }: { points: Point[]; name: string; active: number; onActive: (index: number | null) => void }) => {
  const [ref, width] = useWidth();
  const shade = useId();
  const values = points.map(({ value }) => value);
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  const x = (index: number) => 2 + (index / Math.max(1, points.length - 1)) * (width - 10);
  const y = (value: number) => 10 + (1 - (value - low) / range) * (HEIGHT - 44);
  const line = curve(points.map(({ value }, index) => [x(index), y(value)]));
  const last = points.length - 1;

  return (
    <div
      ref={ref}
      className="touch-pan-y"
      onPointerMove={({ clientX, currentTarget }) => onActive(Math.min(last, Math.max(0, Math.round(((clientX - currentTarget.getBoundingClientRect().left) / width) * last))))}
      onPointerLeave={() => onActive(null)}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label={`${name}, from ${values[0]} to ${values[last]}`} className="block overflow-visible">
          <linearGradient id={shade} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.3} />
            <stop offset="1" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
          <path d={`${line}L${x(last)} ${HEIGHT}L${x(0)} ${HEIGHT}Z`} fill={`url(#${shade})`} className="fade-in" />
          <path key={line} d={line} pathLength={1} className="chart-line" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <circle r={5.5} fill="#fff" className="transition-transform duration-200 ease-out" style={{ transform: `translate(${x(active)}px, ${y(values[active]!)}px)` }} />
        </svg>
      )}
    </div>
  );
};

/** What the number is compared with: a white pill with an arrow. */
export const HeroChange = ({ up, children }: { up: boolean; children: ReactNode }) => {
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[13px] leading-5 font-medium ${up ? "text-[#12733f]" : "text-[#b3261e]"}`}>
      <Arrow size={14} strokeWidth={2} aria-hidden />
      {children}
    </span>
  );
};
export const HeroPill = ({ good, children }: { good: boolean; children: ReactNode }) => (
  <span className={`inline-flex rounded-full bg-white px-2.5 py-0.5 text-[13px] leading-5 font-medium ${good ? "text-[#12733f]" : "text-[#b3261e]"}`}>{children}</span>
);

export type HeroLink = { to: string; label: string; icon: LucideIcon; count?: number };

/** The number a portal is about, how it got there, and the four places people go from here. */
export const Hero = ({
  label,
  period,
  value,
  unit = "",
  compare,
  points,
  pointUnit = "",
  name,
  links,
}: {
  label: string;
  period: string;
  value: number | null;
  unit?: string;
  compare?: ReactNode;
  points: Point[];
  pointUnit?: string;
  name: string;
  links: HeroLink[];
}) => {
  const [active, setActive] = useState<number | null>(null);
  const shown = active === null ? null : points[active];
  return (
    <section className="hero relative overflow-hidden rounded-[28px] p-5.5">
      <div className="flex items-center gap-3 text-sm">
        <h2 className="mr-auto text-sm! font-medium">{label}</h2>
        <span className="hero-control rounded-full px-3 py-1.5 leading-4">{period}</span>
      </div>
      <div className="mt-5 text-center">
        <p className="text-[52px] leading-14 font-semibold tracking-[-0.035em]">
          <BigNumber value={value} unit={unit} quiet="opacity-75" />
        </p>
        <p className="mt-2 flex min-h-6 flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm">
          {shown ? (
            <>
              {shown.title}: {shown.value}
              {pointUnit}
            </>
          ) : (
            compare
          )}
        </p>
      </div>
      <div className="mt-3">
        {points.length > 1 ? <Line points={points} name={name} active={active ?? points.length - 1} onActive={setActive} /> : <div className="h-6" />}
      </div>
      <nav aria-label="Shortcuts" className="mt-3 grid auto-cols-fr grid-flow-col text-center text-[13px]">
        {links.map(({ to, label: text, icon: Icon, count }) => (
          <Link key={to} to={to} className="rounded-2xl py-0.5">
            <span className="hero-control relative mx-auto mb-2 grid size-14 place-items-center rounded-full">
              <Icon size={20} strokeWidth={1.6} aria-hidden />
              {count ? <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[12px] leading-none font-medium text-[#b3261e]">{count}</span> : null}
            </span>
            {text}
          </Link>
        ))}
      </nav>
    </section>
  );
};
