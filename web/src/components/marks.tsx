import type { CSSProperties } from "react";

import { statusLabel } from "@shared/format";
import { strokes } from "@shared/marks";
import type { AttendanceStatus } from "@shared/types";

const inks: Record<AttendanceStatus, string> = { PRESENT: "stroke-present", ABSENT: "stroke-absent", LATE: "stroke-late" };

/** One pen mark: a tick, a cross, or an L. With `drawn` it appears stroke by stroke. */
export const Mark = ({ status, drawn, delay = 0, size = 22 }: { status: AttendanceStatus; drawn?: boolean; delay?: number; size?: number }) => (
  <svg
    viewBox="0 0 22 22"
    width={size}
    height={size}
    className={`${inks[status]} ${drawn ? "ink-drawn" : ""}`}
    style={{ "--delay": `${delay}ms` } as CSSProperties}
    fill="none"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    role="img"
    aria-label={statusLabel[status]}
  >
    {strokes[status].map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

const bars: Record<AttendanceStatus, string> = { PRESENT: "bg-present h-4", ABSENT: "bg-absent h-4", LATE: "bg-late h-2.5" };

/** The last twelve classes at a glance, oldest first. */
export const Strip = ({ recent }: { recent: AttendanceStatus[] }) => {
  const count = (status: AttendanceStatus) => recent.filter((entry) => entry === status).length;
  return (
    <span
      className="flex h-4 items-end gap-[3px]"
      role="img"
      aria-label={`Last ${recent.length} classes: ${count("PRESENT")} present, ${count("LATE")} late, ${count("ABSENT")} absent`}
    >
      {[...recent].reverse().map((status, index) => (
        <i key={index} className={`w-1 rounded-sm ${bars[status]}`} />
      ))}
    </span>
  );
};

export const Brand = ({ size = 22 }: { size?: number }) => (
  <span className="flex items-center gap-2 text-base font-medium">
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 2v18" className="stroke-absent" strokeWidth={1.5} />
      <path d="M10 12l3.5 4L20 6" className="stroke-present" strokeWidth={2.2} />
    </svg>
    Academic
  </span>
);
