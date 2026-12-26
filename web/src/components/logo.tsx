import { emblem, logo } from "@shared/logo";

const { centre } = logo;
const covers = ["fill-logo-red", "fill-logo-orange", "fill-logo-violet"];

/** The whole logo with its words. */
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox={logo.box} className={className} role="img" aria-label="School Management System">
    <circle cx={centre} cy={centre} r={logo.rings[0]!.r} className="fill-card" />
    <g fill="none" className="stroke-text">
      {logo.rings.map(({ r, width, dash }) => (
        <circle key={r} cx={centre} cy={centre} r={r} strokeWidth={width} strokeDasharray={dash} />
      ))}
    </g>
    <g fillRule="evenodd" className="fill-text">
      <path d={logo.words} />
      <path d={logo.sparks} className="fill-logo-orange" />
      <path d={logo.drawing} />
    </g>
    {logo.covers.map((d, index) => (
      <path key={d} d={d} className={covers[index]} />
    ))}
    <path d={logo.land} className="fill-logo-violet" />
  </svg>
);

/** The logo without words or fine lines, for headers. */
export const Emblem = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox={logo.box} aria-hidden className="shrink-0">
    <circle cx={centre} cy={centre} r={emblem.ring.r} strokeWidth={emblem.ring.width} className="fill-card stroke-text" />
    <g transform={emblem.transform}>
      {emblem.covers.map((d, index) => (
        <path key={d} d={d} className={covers[index]} />
      ))}
      <path d={logo.land} className="fill-logo-violet" />
      <g fill="none" strokeWidth={emblem.line} strokeLinejoin="round" strokeLinecap="round" className="stroke-text">
        <path d={emblem.globe} />
        <path d={emblem.book} className="fill-card" />
        <path d={emblem.lines} />
      </g>
    </g>
  </svg>
);

/** The logo beside the name. */
export const Brand = ({ size = 42 }: { size?: number }) => (
  <span className="flex items-center gap-3 text-lg leading-6 font-medium tracking-[-0.02em]">
    <Emblem size={size} />
    SMS
  </span>
);
