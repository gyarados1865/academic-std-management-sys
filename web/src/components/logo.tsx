import { logo } from "@shared/logo";

const Shapes = () => (
  <>
    <path d={logo.cap} className="fill-accent-text" />
    {logo.branches.map((transform) => (
      <path key={transform} d={logo.branch} transform={transform} className="fill-gold" />
    ))}
  </>
);

/** The whole logo with its words. */
export const Logo = ({ className }: { className?: string }) => (
  <svg viewBox={logo.fullBox} className={className} role="img" aria-label="Student Management System">
    <Shapes />
    <path d={logo.words} fillRule="evenodd" className="fill-accent-text" />
  </svg>
);

/** Cap and wreath beside the name, for headers and the sidebar. */
export const Brand = ({ size = 36 }: { size?: number }) => (
  <span className="flex items-center gap-2 text-base font-medium">
    <svg width={size} height={size} viewBox={logo.emblemBox} aria-hidden className="shrink-0">
      <Shapes />
    </svg>
    Academic
  </span>
);
