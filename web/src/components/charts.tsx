import { type CSSProperties, type ReactNode, useEffect, useId, useRef, useState } from "react";

import { type Reference, lineScale, referenceLabel } from "@shared/chart";
import { number } from "@shared/format";
import type { Point } from "@shared/trend";
import { Meter, tones } from "./meter";
import { Card, Segmented } from "./ui";

/** How wide a chart may be drawn. */
export const useWidth = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
};

type Column = { label: string; numeric?: boolean };

/** Every chart can be read as a table instead. */
export const ChartCard = ({
  title,
  note,
  columns,
  rows,
  empty,
  className,
  children,
}: {
  title: string;
  note?: ReactNode;
  columns: Column[];
  rows: (string | number)[][];
  empty: string;
  className?: string;
  children: ReactNode;
}) => {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <Card className={className}>
      <div className="mb-4 flex min-h-9 items-center gap-4">
        <div className="mr-auto min-w-0">
          <h2 className="font-medium">{title}</h2>
          {note && <p className="text-[13px] text-muted">{note}</p>}
        </div>
        {rows.length > 0 && (
          <Segmented
            label={`Show ${title} as`}
            value={view}
            onChange={setView}
            options={[
              ["chart", "Chart"],
              ["table", "Table"],
            ]}
          />
        )}
      </div>
      {rows.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted">{empty}</p>
      ) : view === "chart" ? (
        children
      ) : (
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                {columns.map(({ label, numeric }) => (
                  <th key={label} className={`sticky top-0 bg-card pb-2 font-normal ${numeric ? "text-right" : ""}`}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className="border-t border-line">
                  {row.map((cell, column) => (
                    <td key={column} className={`py-2 ${columns[column]?.numeric ? "tnum text-right" : ""}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

const Tooltip = ({ x, width, children }: { x: number; width: number; children: ReactNode }) => (
  <div
    className="pointer-events-none absolute top-0 left-0 z-10 rounded-2xl bg-card px-3.5 py-2.5 text-[13px] leading-5 whitespace-nowrap shadow-float transition-transform duration-200 ease-out"
    style={{ transform: `translateX(${x}px) translateX(${x > width / 2 ? "-100%" : "0%"}) translateX(${x > width / 2 ? -12 : 12}px)` }}
  >
    {children}
  </div>
);

const HEIGHT = 240;
const PAD = { top: 16, right: 48, bottom: 28, left: 44 };

/** One measure over time, with an optional line it should stay above. */
export const LineChart = ({ points, reference, unit = "", zero, name }: { points: Point[]; reference?: Reference; unit?: string; zero?: boolean; name: string }) => {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const descriptionId = useId();

  const { top, bottom, ticks } = lineScale(points, { reference, unit, zero });

  const inner = Math.max(0, width - PAD.left - PAD.right);
  const x = (index: number) => PAD.left + (points.length === 1 ? inner / 2 : (index / (points.length - 1)) * inner);
  const y = (value: number) => PAD.top + (1 - (value - bottom) / (top - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join("");

  const label = referenceLabel(points, reference);

  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(inner / 72))));
  const last = points.length - 1;
  const shown = active === null ? null : points[active];

  const move = (clientX: number, left: number) => {
    const position = points.length === 1 ? 0 : Math.round(((clientX - left - PAD.left) / inner) * last);
    setActive(Math.min(last, Math.max(0, position)));
  };

  return (
    <div ref={ref} className="relative" style={{ height: HEIGHT }}>
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          tabIndex={0}
          aria-label={`${name}. Use the arrow keys to read each point.`}
          aria-describedby={descriptionId}
          className="block touch-pan-y rounded-lg"
          onPointerMove={(event) => move(event.clientX, event.currentTarget.getBoundingClientRect().left)}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            const change = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!change) return;
            event.preventDefault();
            setActive(Math.min(last, Math.max(0, (active ?? (change > 0 ? -1 : last + 1)) + change)));
          }}
        >
          <g className="fill-muted text-[12px]">
            {ticks.map((tick) => (
              <g key={tick}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-line" />
                <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end">
                  {tick}
                  {unit}
                </text>
              </g>
            ))}
            {points.map((point, index) =>
              (last - index) % every === 0 ? (
                <text key={index} x={x(index)} y={HEIGHT - 6} textAnchor="middle">
                  {point.label}
                </text>
              ) : null
            )}
          </g>
          {points.length > 1 && <path d={`${line}L${x(last)} ${y(bottom)}L${x(0)} ${y(bottom)}Z`} className="fill-hot/10" />}
          {reference && (
            <>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(reference.value)} y2={y(reference.value)} className="stroke-text-2" strokeWidth={1.5} strokeDasharray="6 4" />
              <text
                x={label.atRight ? width - PAD.right - 6 : PAD.left + 6}
                y={y(reference.value) + (label.below ? 17 : -8)}
                textAnchor={label.atRight ? "end" : "start"}
                className="fill-text-2 text-[12px]"
              >
                {reference.label}
              </text>
            </>
          )}
          <path key={line} d={line} pathLength={1} className="chart-line stroke-hot" fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(bottom)} className="stroke-muted" />}
          <circle
            r={5}
            className="fill-hot stroke-card transition-transform duration-200 ease-out"
            strokeWidth={2}
            style={{ transform: `translate(${x(active ?? last)}px, ${y(points[active ?? last]!.value)}px)` }}
          />
          {active === null && (
            <text x={x(last) + 10} y={y(points[last]!.value) + 4} className="fill-text text-[12px]">
              {points[last]!.value}
              {unit}
            </text>
          )}
        </svg>
      )}
      {shown && active !== null && (
        <Tooltip x={x(active)} width={width}>
          <p className="text-muted">{shown.title}</p>
          <p className="font-medium">
            {shown.value}
            {unit}
          </p>
          {shown.detail && <p className="text-text-2">{shown.detail}</p>}
        </Tooltip>
      )}
      <p id={descriptionId} className="sr-only" aria-live="polite">
        {shown ? `${shown.title}: ${shown.value}${unit}${shown.detail ? `, ${shown.detail}` : ""}` : ""}
      </p>
    </div>
  );
};

const FLAG_ROOM = 34;

/**
 * One column for each week or day. Pressing one, or moving with the arrow keys, selects it.
 * The dashed line is the minimum the columns should reach.
 */
export const Columns = ({ points, selected, onSelect, minimum, name }: { points: Point[]; selected: number; onSelect: (index: number) => void; minimum?: number | null; name: string }) => {
  const [ref, width] = useWidth();
  const group = useRef<HTMLDivElement>(null);
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(width / 58))));
  const last = points.length - 1;
  const chosen = points[selected]!;
  const centre = ((selected + 0.5) / points.length) * width;

  const move = (to: number) => {
    const index = Math.min(last, Math.max(0, to));
    onSelect(index);
    group.current?.querySelectorAll<HTMLElement>("[role=radio]")[index]?.focus();
  };

  return (
    <div className="flex gap-3">
      <div aria-hidden className="relative w-9 shrink-0 text-right text-[12px] leading-4 text-muted" style={{ height: HEIGHT, marginTop: FLAG_ROOM }}>
        {[100, 50, 0].map((tick) => (
          <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - tick}%` }}>
            {tick}%
          </span>
        ))}
      </div>
      <div ref={ref} className="relative min-w-0 flex-1" style={{ paddingTop: FLAG_ROOM }}>
        <div
          ref={group}
          role="radiogroup"
          aria-label={name}
          className="relative flex"
          style={{ height: HEIGHT }}
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            move(selected + step);
          }}
        >
          {points.map(({ title, value, detail }, index) => (
            <button
              key={title}
              type="button"
              role="radio"
              aria-checked={index === selected}
              aria-label={`${title}: ${value}%${detail ? `, ${detail}` : ""}`}
              tabIndex={index === selected ? 0 : -1}
              onClick={() => onSelect(index)}
              className="group relative h-full min-w-0 flex-1 rounded-lg focus-visible:-outline-offset-2"
            >
              <span className="mx-auto block h-full w-4/5 max-w-14 overflow-hidden rounded-b-lg">
                <span
                  className={`column-grow block h-full rounded-t-xl ${index === selected ? "hot-fill" : "bg-raised group-hover:bg-bar"}`}
                  style={{ transform: `translateY(${100 - value}%)`, "--delay": `${index * 35}ms` } as CSSProperties}
                />
              </span>
            </button>
          ))}
          {minimum != null && <span aria-hidden className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-text/60" style={{ top: `${100 - minimum}%` }} />}
        </div>
        {width > 0 && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 transition-transform duration-300 ease-out"
            style={{ transform: `translate(${centre}px, ${((100 - chosen.value) / 100) * HEIGHT + 4}px)` }}
          >
            <span className="tnum block -translate-x-1/2 text-[13px] leading-6 font-medium">{chosen.value}%</span>
          </span>
        )}
        <div aria-hidden className="flex pt-2 text-[12px] leading-4 text-muted">
          {points.map(({ title, label }, index) => (
            <span key={title} className={`flex min-w-0 flex-1 justify-center whitespace-nowrap transition-colors duration-150 ${index === selected ? "text-text" : ""}`}>
              {(last - index) % every === 0 ? label : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

/** What a whole is made of. Every part has a ruler, filled as far as its share of the whole. */
export const Shares = ({ parts, name }: { parts: { label: string; value: number; tone: "accent" | "present" | "late" | "absent" }[]; name: string }) => {
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const share = (value: number) => (total ? Math.round((value / total) * 1000) / 10 : 0);
  const inks = { accent: "text-accent", present: "text-present", late: "text-late", absent: "text-absent" };
  return (
    <dl aria-label={name} className="grid auto-cols-fr grid-flow-col gap-3 rounded-[20px] p-4 ring-1 ring-line max-sm:gap-2.5 max-sm:p-3.5">
      {parts.map(({ label, value, tone }, index) => (
        <div key={label} className="min-w-0">
          <dt className="truncate text-[13px] leading-5 text-muted">{label}</dt>
          <dd className="tnum">
            <span className="block text-lg leading-7 font-medium">{number(value)}</span>
            <span aria-hidden className={`relative mt-2 block h-8 ${inks[tone]}`}>
              <span className="ticks absolute inset-0 opacity-30" />
              <span className="ticks absolute inset-0" style={{ clipPath: `inset(0 ${100 - Math.max(value ? 3 : 0, share(value))}% 0 0)` }} />
            </span>
            <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-raised">
              <span
                className={`bar-grow block h-full rounded-full ${tones[tone]}`}
                style={{ transform: `translateX(${Math.max(value ? 6 : 0, share(value)) - 100}%)`, "--delay": `${index * 90}ms` } as CSSProperties}
              />
            </span>
            <span className="mt-1.5 block text-[13px] leading-5 text-text-2">{share(value)}%</span>
          </dd>
        </div>
      ))}
    </dl>
  );
};

/** Counts per category, such as how many students got each grade. */
export const ColumnChart = ({ bars, name }: { bars: { label: string; value: number }[]; name: string }) => {
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const highest = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <div role="img" aria-label={`${name}: ${bars.map((bar) => `${bar.label} ${bar.value}`).join(", ")}`} className="flex h-60 gap-1">
      {bars.map(({ label, value }, index) => (
        <div key={label} className="group flex h-full min-w-0 flex-1 flex-col" title={`${label}: ${value} (${total ? Math.round((value / total) * 100) : 0}%)`}>
          <div className="min-h-0 flex-1 overflow-hidden border-b border-line pt-6">
            <div
              className="column-grow relative mx-auto h-full max-w-11"
              style={{ transform: `translateY(${value ? 100 - Math.max(2, (value / highest) * 100) : 100}%)`, "--delay": `${index * 35}ms` } as CSSProperties}
            >
              <span className={`tnum absolute inset-x-0 -top-6 text-center text-[12px] leading-4 ${value ? "text-text" : "text-muted"}`}>{value}</span>
              <span className="block h-full rounded-t-xl bg-accent transition-colors duration-150 group-hover:bg-accent-hover" />
            </div>
          </div>
          <span className="pt-1.5 text-center text-[12px] leading-4 text-muted">{label}</span>
        </div>
      ))}
    </div>
  );
};

/** A ranked list with a thin bar for each percentage. `minimum` marks the ones that fall short. */
export const BarList = ({ items, minimum }: { items: { id: string; code: string; name: string; value: number; detail: string }[]; minimum?: number }) => (
  <ul className="max-h-80 space-y-4 overflow-y-auto pr-1">
    {items.map(({ id, code, name, value, detail }, index) => {
      const short = minimum !== undefined && value < minimum;
      return (
        <li key={id} title={detail}>
          <div className="flex items-baseline gap-3 text-sm">
            <span className="mr-auto min-w-0 truncate">
              <span className="mr-2 text-muted">{code}</span>
              {name}
            </span>
            {short && <span className="text-[13px] whitespace-nowrap text-danger-text">Below minimum</span>}
            <span className="tnum font-medium">{value}%</span>
          </div>
          <Meter value={value} tone={short ? "absent" : "accent"} delay={index * 40} className="mt-1.5" />
        </li>
      );
    })}
  </ul>
);
