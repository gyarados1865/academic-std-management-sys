import { ArrowRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

const tones = { violet: "tile-violet", peach: "tile-peach", lime: "tile-lime" };

/** A pastel square that leads somewhere. */
export const Tile = ({ to, tone, icon: Icon, title, children }: { to: string; tone: keyof typeof tones; icon: LucideIcon; title: string; children?: ReactNode }) => (
  <Link to={to} className={`tile group flex min-h-36 flex-col rounded-[22px] p-4 ${tones[tone]}`}>
    <span className="mb-auto grid size-11 place-items-center rounded-full bg-black/8 transition-colors duration-150 group-hover:bg-black/15">
      <Icon size={20} strokeWidth={1.6} aria-hidden />
    </span>
    <span className="mt-4 text-[17px] leading-6 font-medium tracking-[-0.015em]">{title}</span>
    <span className="text-[13px] leading-5">{children}</span>
  </Link>
);

/** The same, as one wide row for the thing to do next. */
export const WideTile = ({ to, tone, icon: Icon, title, children }: { to?: string; tone: keyof typeof tones; icon: LucideIcon; title: string; children?: ReactNode }) => {
  const inside = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-black/8">
        <Icon size={20} strokeWidth={1.6} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-[13px] leading-5">{children}</span>
      </span>
      {to && <ArrowRight size={18} strokeWidth={1.75} aria-hidden className="shrink-0 transition-transform duration-150 group-hover:translate-x-1" />}
    </>
  );
  const className = `tile group flex items-center gap-3 rounded-[22px] p-3.5 ${tones[tone]}`;
  return to ? (
    <Link to={to} className={className}>
      {inside}
    </Link>
  ) : (
    <div className={className}>{inside}</div>
  );
};
