import { type CSSProperties, type ReactNode, useRef } from "react";

import { type PhotoName, photos } from "../photos";
import { useLean } from "./motion";

type PhotoProps = {
  name: PhotoName;
  alt: string;
  /** How wide it is shown, so the browser can pick the smaller file. */
  sizes: string;
  /** For the one at the top of a page, which shouldn't wait. */
  first?: boolean;
  className?: string;
  position?: string;
  /** Things that sit on the picture and move with it. */
  children?: ReactNode;
};

/** A photograph that leans a little towards the pointer inside its frame. */
export const Photo = ({ name, alt, sizes, first, className = "", position, children }: PhotoProps) => {
  const ref = useRef<HTMLDivElement>(null);
  useLean(ref);
  return (
    <div ref={ref} className={`relative overflow-hidden bg-raised ${className}`}>
      <div className="drift absolute -inset-2.5" style={{ "--depth": 9 } as CSSProperties}>
        <img
          {...photos[name]}
          alt={alt}
          sizes={sizes}
          loading={first ? "eager" : "lazy"}
          fetchPriority={first ? "high" : undefined}
          decoding="async"
          className="photo settle size-full object-cover"
          style={{ objectPosition: position }}
        />
        {children}
      </div>
    </div>
  );
};
