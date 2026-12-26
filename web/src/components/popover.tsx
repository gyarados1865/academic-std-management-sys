import { type ReactNode, type RefObject, useCallback, useEffect, useId, useRef, useState } from "react";
import { useLocation } from "react-router";

import { useClosing } from "./motion";

/** Whether a panel under a button is open. Going to another page closes it. */
export const usePopover = <Button extends HTMLElement>() => {
  const [open, setOpen] = useState(false);
  const button = useRef<Button>(null);
  const id = useId();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const close = useCallback(() => setOpen(false), []);
  return { open, toggle: () => setOpen(!open), close, button, id };
};

/** The panel itself. Escape or a press anywhere else closes it. */
export const Panel = ({
  id,
  label,
  button,
  onClose,
  className = "",
  children,
}: {
  id: string;
  label: string;
  button: RefObject<HTMLElement | null>;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const closing = useClosing();

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !button.current?.contains(target)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      const { current } = button;
      (current?.matches("button") ? current : current?.querySelector("button"))?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [button, onClose]);

  return (
    <div ref={ref} id={id} role="dialog" aria-label={label} tabIndex={-1} className={`panel surface z-40 rounded-3xl shadow-float outline-none ${closing ? "closing" : ""} ${className}`}>
      {children}
    </div>
  );
};
