import { type ReactNode, useEffect, useId, useRef, useState } from "react";

import { Card, Segmented } from "./ui";

const useWidth = () => {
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
        {rows.length > 0 && <Segmented label={`Show ${title} as`} value={view} onChange={setView} options={[["chart", "Chart"], ["table", "Table"]]} />}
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
    className="pointer-events-none absolute top-0 z-10 rounded-lg bg-card px-3 py-2 text-[13px] leading-5 whitespace-nowrap shadow-float ring-1 ring-line"
    style={x > width / 2 ? { right: width - x + 12 } : { left: x + 12 }}
  >
    {children}
  </div>
);

export type Point = { label: string; title: string; value: number; detail?: string };

const HEIGHT = 280;
const PAD = { top: 16, right: 48, bottom: 28, left: 44 };

/** One measure over time, with an optional line it should stay above. */
export const LineChart = ({ points, reference, unit = "", zero, name }: { points: Point[]; reference?: { value: number; label: string }; unit?: string; zero?: boolean; name: string }) => {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const descriptionId = useId();

  const values = points.map((point) => point.value);
  const highest = Math.max(...values, reference?.value ?? 0);
  const lowest = Math.min(...values, reference?.value ?? Infinity);
  const isPercent = unit === "%";
  const step = isPercent ? (lowest < 50 ? 25 : 10) : Math.max(1, niceStep(highest / 4));
  const top = isPercent ? 100 : Math.max(step, Math.ceil(highest / step) * step);
  const bottom = zero ? 0 : Math.max(0, Math.floor((lowest - 1) / step) * step);
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, index) => bottom + index * step);

  const inner = Math.max(0, width - PAD.left - PAD.right);
  const x = (index: number) => PAD.left + (points.length === 1 ? inner / 2 : (index / (points.length - 1)) * inner);
  const y = (value: number) => PAD.top + (1 - (value - bottom) / (top - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join("");

  // The reference label goes on whichever side the line leaves more room, and away from it.
  const nearest = (side: Point[]) => {
    const gaps = side.map(({ value }) => value - (reference?.value ?? 0));
    const crosses = gaps.some((gap) => gap > 0) && gaps.some((gap) => gap < 0);
    return crosses ? 0 : gaps.reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best));
  };
  const edge = Math.max(2, Math.ceil(points.length / 5));
  const [left, right] = [nearest(points.slice(0, edge)), nearest(points.slice(-edge))];
  const labelRight = Math.abs(right) > Math.abs(left);
  const labelBelow = (labelRight ? right : left) > 0;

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
          <g className="fill-muted font-mono text-[12px]">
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
          {points.length > 1 && <path d={`${line}L${x(last)} ${y(bottom)}L${x(0)} ${y(bottom)}Z`} className="fill-accent/10" />}
          {reference && (
            <>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(reference.value)} y2={y(reference.value)} className="stroke-text-2" strokeWidth={1.5} strokeDasharray="6 4" />
              <text
                x={labelRight ? width - PAD.right - 6 : PAD.left + 6}
                y={y(reference.value) + (labelBelow ? 17 : -8)}
                textAnchor={labelRight ? "end" : "start"}
                className="fill-text-2 text-[12px]"
              >
                {reference.label}
              </text>
            </>
          )}
          <path key={line} d={line} pathLength={1} className="chart-line stroke-accent" fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(bottom)} className="stroke-muted" />}
          <circle cx={x(active ?? last)} cy={y(points[active ?? last]!.value)} r={5} className="fill-accent stroke-card" strokeWidth={2} />
          {active === null && (
            <text x={x(last) + 10} y={y(points[last]!.value) + 4} className="fill-text font-mono text-[12px]">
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

function niceStep(rough: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  return ([1, 2, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
}

/** Counts per category, such as how many students got each grade. */
export const ColumnChart = ({ bars, name }: { bars: { label: string; value: number }[]; name: string }) => {
  const total = bars.reduce((sum, bar) => sum + bar.value, 0);
  const highest = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <div role="img" aria-label={`${name}: ${bars.map((bar) => `${bar.label} ${bar.value}`).join(", ")}`} className="flex h-60 items-end gap-1">
      {bars.map(({ label, value }) => (
        <div key={label} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${label}: ${value} (${total ? Math.round((value / total) * 100) : 0}%)`}>
          <span className={`tnum font-mono text-[12px] leading-4 ${value ? "text-text" : "text-muted"}`}>{value}</span>
          <span
            className="w-full max-w-6 rounded-t bg-accent transition-colors duration-150 group-hover:bg-accent-hover"
            style={{ height: value ? `${Math.max(2, (value / highest) * 76)}%` : 0 }}
          />
          <span className="w-full border-t border-line pt-1.5 text-center font-mono text-[12px] leading-4 text-muted">{label}</span>
        </div>
      ))}
    </div>
  );
};

/** A ranked list with a thin bar for each percentage. `minimum` marks the ones that fall short. */
export const BarList = ({ items, minimum }: { items: { id: string; code: string; name: string; value: number; detail: string }[]; minimum?: number }) => (
  <ul className="max-h-80 space-y-4 overflow-y-auto pr-1">
    {items.map(({ id, code, name, value, detail }) => {
      const short = minimum !== undefined && value < minimum;
      return (
        <li key={id} title={detail}>
          <div className="flex items-baseline gap-3 text-sm">
            <span className="mr-auto min-w-0 truncate">
              <span className="mr-2 font-mono text-[12px] text-muted">{code}</span>
              {name}
            </span>
            {short && <span className="text-[13px] whitespace-nowrap text-danger-text">Below minimum</span>}
            <span className="tnum font-mono text-[13px]">{value}%</span>
          </div>
          <div className="relative mt-1.5 h-1.5 rounded-full bg-raised">
            <div className={`bar-grow h-full rounded-full ${short ? "bg-absent" : "bg-accent"}`} style={{ width: `${value}%` }} />
          </div>
        </li>
      );
    })}
  </ul>
);
