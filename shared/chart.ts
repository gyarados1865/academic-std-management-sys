import type { Point } from "./trend";

export type Reference = { value: number; label: string };

const niceStep = (rough: number) => {
  const power = 10 ** Math.floor(Math.log10(Math.max(rough, 1)));
  return ([1, 2, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
};

/** The vertical axis of a line chart: round steps that hold every point and the reference line. */
export const lineScale = (points: Point[], { reference, unit = "", zero }: { reference?: Reference; unit?: string; zero?: boolean }) => {
  const values = points.map((point) => point.value);
  const highest = Math.max(...values, reference?.value ?? 0);
  const lowest = Math.min(...values, reference?.value ?? Infinity);
  const isPercent = unit === "%";
  const step = isPercent ? (lowest < 50 ? 25 : 10) : Math.max(1, niceStep(highest / 4));
  const top = isPercent ? 100 : Math.max(step, Math.ceil(highest / step) * step);
  const bottom = zero ? 0 : Math.max(0, Math.floor((lowest - 1) / step) * step);
  const ticks = Array.from({ length: Math.round((top - bottom) / step) + 1 }, (_, index) => bottom + index * step);
  return { top, bottom, ticks };
};

/** The reference label goes on whichever end the line leaves more room, and on the side away from it. */
export const referenceLabel = (points: Point[], reference?: Reference) => {
  const nearest = (side: Point[]) => {
    const gaps = side.map(({ value }) => value - (reference?.value ?? 0));
    const crosses = gaps.some((gap) => gap > 0) && gaps.some((gap) => gap < 0);
    return crosses ? 0 : gaps.reduce((best, gap) => (Math.abs(gap) < Math.abs(best) ? gap : best));
  };
  const edge = Math.max(2, Math.ceil(points.length / 5));
  const [left, right] = [nearest(points.slice(0, edge)), nearest(points.slice(-edge))];
  const atRight = Math.abs(right) > Math.abs(left);
  return { atRight, below: (atRight ? right : left) > 0 };
};

/** A smooth line through the points, flat at each of them, so it never swings above or below what was measured. */
export const curve = (spots: [number, number][]) =>
  spots
    .map(([x, y], index) => {
      if (!index) return `M${x} ${y}`;
      const [px, py] = spots[index - 1]!;
      const middle = (px + x) / 2;
      return `C${middle} ${py} ${middle} ${y} ${x} ${y}`;
    })
    .join("");
