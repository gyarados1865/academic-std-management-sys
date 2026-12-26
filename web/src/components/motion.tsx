import { type ReactNode, type RefObject, createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";

const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const wantsCalm = () => calm.matches;

/** Slides a highlight to whichever item inside `box` is chosen: the current page, the checked option, or what is marked with data-chosen. */
export const useGlide = <Box extends HTMLElement>(chosen: unknown) => {
  const box = useRef<Box>(null);
  const mark = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    let frame = 0;
    const place = () => {
      const item = box.current?.querySelector<HTMLElement>('[data-chosen], [aria-current="page"], [aria-checked="true"]');
      const { current: highlight } = mark;
      if (!highlight) return;
      // Inside a menu that hasn't opened yet there is nothing to measure.
      if (item && !item.offsetWidth) return;
      highlight.style.opacity = item ? "1" : "0";
      if (!item) return;
      highlight.style.transform = `translate(${item.offsetLeft}px, ${item.offsetTop}px)`;
      highlight.style.width = `${item.offsetWidth}px`;
      highlight.style.height = `${item.offsetHeight}px`;
      // It appears in place the first time and only slides after that.
      frame ||= requestAnimationFrame(() => highlight.classList.add("glide-ready"));
    };
    place();
    const observer = new ResizeObserver(place);
    if (box.current) observer.observe(box.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [chosen]);

  return { box, mark };
};

const WAY = 700;

/** Counts from the last number to this one. Screen readers only ever get the real one. */
export const CountUp = ({
  value,
  format = String,
  draw = (text) => text,
  decimals = 0,
}: {
  value: number;
  format?: (value: number) => string;
  draw?: (text: string) => ReactNode;
  decimals?: number;
}) => {
  const [shown, setShown] = useState(() => (wantsCalm() ? value : 0));
  const from = useRef(shown);

  useEffect(() => {
    const start = from.current;
    if (wantsCalm() || start === value) {
      from.current = value;
      return setShown(value);
    }
    const factor = 10 ** decimals;
    let frame = 0;
    let began = 0;
    const step = (now: number) => {
      began ||= now;
      const part = Math.min(1, (now - began) / WAY);
      const next = part === 1 ? value : Math.round((start + (value - start) * (1 - (1 - part) ** 4)) * factor) / factor;
      from.current = next;
      setShown(next);
      if (part < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A page in the background gets no frames. It should still end up right.
    const settle = setTimeout(() => {
      from.current = value;
      setShown(value);
    }, WAY + 300);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [value, decimals]);

  return (
    <>
      <span aria-hidden>{draw(format(shown))}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
};

/** Holds the entrances inside it until it is scrolled into view. */
export const Reveal = ({ className = "", children }: { className?: string; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeen(ref);
  return (
    <div ref={ref} className={`reveal ${seen ? "seen" : ""} ${className}`}>
      {children}
    </div>
  );
};

/** Tells the stylesheet where the pointer is, from -1 to 1 each way, so what's inside can lean towards it. */
export const useLean = (ref: RefObject<HTMLElement | SVGElement | null>) => {
  useEffect(() => {
    if (wantsCalm()) return;
    const lean = ({ clientX, clientY }: PointerEvent) => {
      const { current: element } = ref;
      if (!element) return;
      const { left, top, width, height } = element.getBoundingClientRect();
      const limit = (value: number) => Math.max(-1, Math.min(1, value)).toFixed(3);
      element.style.setProperty("--px", limit((clientX - left - width / 2) / (innerWidth / 2)));
      element.style.setProperty("--py", limit((clientY - top - height / 2) / (innerHeight / 2)));
    };
    window.addEventListener("pointermove", lean, { passive: true });
    return () => window.removeEventListener("pointermove", lean);
  }, [ref]);
};

export const useSeen = (ref: RefObject<HTMLElement | null>) => {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref]);
  return seen;
};

const Closing = createContext(false);
export const useClosing = () => useContext(Closing);

/** Keeps a dialog on the page for the moment it takes to close. */
export const Presence = ({ children }: { children: ReactNode }) => {
  const [last, setLast] = useState<ReactNode>(null);
  const open = Boolean(children);
  if (open && last !== children) setLast(children);

  useEffect(() => {
    if (open || !last) return;
    const timer = setTimeout(() => setLast(null), wantsCalm() ? 0 : 150);
    return () => clearTimeout(timer);
  }, [open, last]);

  return <Closing value={!open}>{open ? children : last}</Closing>;
};
