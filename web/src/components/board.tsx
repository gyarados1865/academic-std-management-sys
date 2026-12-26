import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

/**
 * The front page of a portal: the bright card first, then what to do, then the details. On wide screens
 * they stand side by side with the details in the middle. With `middleFirst` the middle is what to do.
 */
export const Board = ({ lead, under, side, middleFirst, children }: { lead: ReactNode; under: ReactNode; side: ReactNode; middleFirst?: boolean; children: ReactNode }) => (
  <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,390px)_minmax(0,1fr)_minmax(0,370px)]">
    <div className="grid grid-cols-1 gap-3.5 max-lg:contents">
      {lead}
      <div className="min-w-0 empty:hidden max-lg:order-2">{under}</div>
    </div>
    <div className={`grid grid-cols-1 items-start gap-3.5 md:max-xl:grid-cols-2 lg:order-last lg:max-xl:col-span-2 ${middleFirst ? "max-lg:order-1" : ""}`}>{side}</div>
    <div className="grid grid-cols-1 gap-3.5">{children}</div>
  </div>
);

export const CardHead = ({ title, note, to, link, children }: { title: string; note?: ReactNode; to?: string; link?: string; children?: ReactNode }) => (
  <div className="mb-3 flex min-h-8 items-center gap-3">
    <div className="mr-auto min-w-0">
      <h2 className="font-medium">{title}</h2>
      {note && <p className="text-[13px] leading-5 text-muted">{note}</p>}
    </div>
    {to && (
      <Link to={to} className={moreClass}>
        {link ?? "See all"}
      </Link>
    )}
    {children}
  </div>
);
export const moreClass = "rounded text-sm font-medium whitespace-nowrap text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline";

/** One line of a list: a round picture or icon, two lines of text, and a figure with its note on the right. */
export const Line = ({
  to,
  lead,
  icon: Icon,
  title,
  note,
  value,
  valueNote,
  bad,
}: {
  to?: string;
  lead?: ReactNode;
  icon?: LucideIcon;
  title: ReactNode;
  note?: ReactNode;
  value?: ReactNode;
  valueNote?: ReactNode;
  bad?: boolean;
}) => {
  const inside = (
    <>
      {Icon ? (
        <span className="grid size-10.5 shrink-0 place-items-center rounded-full bg-raised transition-colors duration-150 group-hover:bg-bar">
          <Icon size={18} strokeWidth={1.6} aria-hidden />
        </span>
      ) : (
        lead
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{title}</span>
        {note && <span className="block truncate text-[13px] leading-5 text-muted">{note}</span>}
      </span>
      {(value !== undefined || valueNote) && (
        <span className="tnum shrink-0 text-right">
          <span className={`block font-medium ${bad ? "text-danger-text" : ""}`}>{value}</span>
          {valueNote && <span className="block text-[13px] leading-5 text-muted">{valueNote}</span>}
        </span>
      )}
    </>
  );
  return (
    <li>
      {to ? (
        <Link to={to} className="group -mx-2 flex min-h-15 items-center gap-3 rounded-2xl px-2 py-2 transition-colors duration-150 hover:bg-raised">
          {inside}
        </Link>
      ) : (
        <div className="flex min-h-15 items-center gap-3 py-2">{inside}</div>
      )}
    </li>
  );
};
