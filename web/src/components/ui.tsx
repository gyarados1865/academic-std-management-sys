import { ChevronDown, X } from "lucide-react";
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { DrawingName } from "@shared/drawings";
import { Drawing } from "./drawing";
import { Mark } from "./marks";
import { useClosing, useGlide } from "./motion";

const cx = (...names: (string | false | undefined | null)[]) => names.filter(Boolean).join(" ");

// --- Buttons

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "bg-card ring-1 ring-line hover:bg-raised",
  quiet: "text-text-2 hover:bg-raised hover:text-text",
  danger: "bg-card text-danger-text ring-1 ring-line hover:bg-raised",
};

export const buttonClass = (variant: keyof typeof variants = "primary", large = false) =>
  cx(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap",
    "transition-[background-color,color,transform] duration-150 active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-50",
    large ? "h-11.5 px-5 text-[15px]" : "h-9 px-4 text-sm",
    variants[variant]
  );

export const Button = ({
  variant = "primary",
  large,
  busy,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; large?: boolean; busy?: boolean }) => (
  <button type="button" {...props} disabled={props.disabled || busy} aria-busy={busy} className={cx(buttonClass(variant, large), className)}>
    {children}
  </button>
);

export const IconButton = ({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) => (
  <button
    type="button"
    {...props}
    aria-label={label}
    title={label}
    className={cx("grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-raised hover:text-text disabled:opacity-40", className)}
  >
    {children}
  </button>
);

// --- Form fields

export const controlClass =
  "h-10 w-full rounded-[10px] bg-card px-3 text-[15px] ring-1 ring-line transition-shadow duration-150 placeholder:text-muted " +
  "hover:ring-muted/50 focus:outline-2 focus:outline-offset-0 focus:outline-accent aria-invalid:ring-absent disabled:opacity-60 max-md:text-base";

type FieldProps = { label: string; hint?: ReactNode; error?: string; optional?: boolean; hideLabel?: boolean };

const Field = ({ label, hint, error, optional, hideLabel, id, children }: FieldProps & { id: string; children: ReactNode }) => (
  <div className="min-w-0">
    <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1.5 block text-sm text-text-2"}>
      {label}
      {optional && <span className="text-muted"> (optional)</span>}
    </label>
    {children}
    {(error || hint) && (
      <p id={`${id}-note`} className={cx("mt-1.5 text-[13px] leading-5", error ? "text-danger-text" : "text-muted")}>
        {error || hint}
      </p>
    )}
  </div>
);

const noteProps = (id: string, { error, hint }: FieldProps) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error || hint ? `${id}-note` : undefined,
});

export const Input = ({ label, hint, error, optional, hideLabel, className, ...props }: FieldProps & InputHTMLAttributes<HTMLInputElement>) => {
  const id = useId();
  const field = { label, hint, error, optional, hideLabel };
  return (
    <Field {...field} id={id}>
      <input {...props} {...noteProps(id, field)} className={cx(controlClass, className)} />
    </Field>
  );
};

export const Textarea = ({ label, hint, error, optional, hideLabel, ...props }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) => {
  const id = useId();
  const field = { label, hint, error, optional, hideLabel };
  return (
    <Field {...field} id={id}>
      <textarea rows={3} {...props} {...noteProps(id, field)} className={cx(controlClass, "h-auto py-2")} />
    </Field>
  );
};

export const Select = ({ label, hint, error, optional, hideLabel, className, children, ...props }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) => {
  const id = useId();
  const field = { label, hint, error, optional, hideLabel };
  return (
    <Field {...field} id={id}>
      <span className="relative block">
        <select {...props} {...noteProps(id, field)} className={cx(controlClass, "appearance-none truncate pr-9", className)}>
          {children}
        </select>
        <ChevronDown size={16} strokeWidth={1.5} className="pointer-events-none absolute top-3 right-3 text-muted" aria-hidden />
      </span>
    </Field>
  );
};

export const Checkbox = ({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) => (
  <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-[15px]">
    <input type="checkbox" {...props} className="size-4 accent-accent" />
    {label}
  </label>
);

export const switchClass = "relative inline-flex h-9 items-center gap-0.5 rounded-[10px] bg-raised p-0.5";
export const switchMarkClass = "glide rounded-lg bg-card shadow-sm ring-1 ring-line";
export const switchItemClass = (chosen: boolean) =>
  cx("relative flex h-8 items-center rounded-lg px-3 text-sm transition-colors duration-150", chosen ? "text-text" : "text-text-2 hover:text-text");

export const Segmented = <T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void }) => {
  const { box, mark } = useGlide<HTMLDivElement>(value);
  return (
    <div ref={box} role="radiogroup" aria-label={label} className={switchClass}>
      <span ref={mark} className={switchMarkClass} aria-hidden />
      {options.map(([key, text]) => (
        <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(key)} className={switchItemClass(value === key)}>
          {text}
        </button>
      ))}
    </div>
  );
};

// --- Surfaces

export const useTitle = (title: string) =>
  useEffect(() => {
    document.title = `${title} - Academic`;
  }, [title]);

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <section className={cx("min-w-0 rounded-2xl bg-card p-5 ring-1 ring-line", className)}>{children}</section>
);

export const PageHeader = ({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) => {
  useTitle(title);
  return (
    <header className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="mr-auto min-w-0">
        <h1 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">{title}</h1>
        {note && <p className="mt-1 text-text-2">{note}</p>}
      </div>
      {children}
    </header>
  );
};

export const Notice = ({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) => (
  <p
    role={tone === "error" ? "alert" : "status"}
    className={cx("rounded-[10px] px-3 py-2.5 text-sm ring-1", tone === "error" ? "bg-absent/8 text-danger-text ring-absent/25" : "bg-accent/8 text-text ring-accent/20")}
  >
    {children}
  </p>
);

export const Empty = ({ title, children, action, drawing }: { title: string; children?: ReactNode; action?: ReactNode; drawing?: DrawingName }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    {drawing && <Drawing name={drawing} className="mb-6 w-52" />}
    <p className="font-medium">{title}</p>
    {children && <p className="mt-1 max-w-96 text-sm text-text-2">{children}</p>}
    {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
  </div>
);

/** Grey ruled lines where rows will be. It does not pulse. */
export const Loading = ({ rows = 6 }: { rows?: number }) => (
  <div role="status" aria-label="Loading" className="py-2">
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="flex h-12 items-center gap-6 border-t border-line first:border-0">
        <span className="h-3 rounded bg-raised" style={{ width: `${32 - (index % 3) * 6}%` }} />
        <span className="h-3 w-1/5 rounded bg-raised" />
      </div>
    ))}
  </div>
);

export const Failed = ({ error, retry }: { error: Error; retry: () => void }) => (
  <Empty
    drawing="plane"
    title="This didn't load"
    action={
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    }
  >
    {error.message}
  </Empty>
);

export type Tone = "green" | "red" | "amber" | "grey";

export const StatusDot = ({ tone, children }: { tone: Tone; children: ReactNode }) => {
  const tones = { green: "bg-present", red: "bg-absent", amber: "bg-late", grey: "bg-muted" };
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <i className={cx("size-1.5 rounded-full", tones[tone])} />
      {children}
    </span>
  );
};

// --- Dialogs

export const Dialog = ({ title, note, onClose, wide, children }: { title: string; note?: ReactNode; onClose: () => void; wide?: boolean; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const closing = useClosing();

  // Before the page is drawn, and undone before the dialog leaves it, so focus goes back where it was.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Start on the first field, or on Cancel when there is nothing to fill in.
    dialog?.querySelector<HTMLElement>("input:not([type=checkbox]), select, textarea, footer button")?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => !ref.current?.open && onClose()}
      onMouseDown={(event) => event.target === ref.current && onClose()}
      className={cx("w-[calc(100vw-32px)] rounded-[20px] bg-card p-0 shadow-float ring-1 ring-line", wide ? "max-w-[640px]" : "max-w-[460px]", closing && "closing")}
    >
      <div className="flex max-h-[calc(100dvh-48px)] flex-col">
        <header className="flex items-start gap-4 px-6 pt-5 pb-4">
          <div className="mr-auto min-w-0">
            <h2 id={titleId} className="text-lg leading-7 font-medium">
              {title}
            </h2>
            {note && <p className="mt-0.5 text-sm text-text-2">{note}</p>}
          </div>
          <IconButton label="Close" onClick={onClose} className="-mt-1 -mr-2">
            <X size={18} strokeWidth={1.5} />
          </IconButton>
        </header>
        {children}
      </div>
    </dialog>
  );
};

export const DialogBody = ({ children }: { children: ReactNode }) => <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-5">{children}</div>;
export const DialogActions = ({ children }: { children: ReactNode }) => <footer className="flex justify-end gap-3 border-t border-line px-6 py-4">{children}</footer>;

export const Confirm = ({
  title,
  body,
  action,
  onConfirm,
  onClose,
}: {
  title: string;
  body: ReactNode;
  action: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <Dialog title={title} onClose={onClose}>
      <DialogBody>
        <div className="space-y-4 text-text-2">
          <p>{body}</p>
          {error && <Notice>{error}</Notice>}
        </div>
      </DialogBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          busy={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              await onConfirm();
              onClose();
            } catch (reason) {
              setError((reason as Error).message);
              setBusy(false);
            }
          }}
        >
          {action}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// --- Short messages at the bottom of the screen

type ShowToast = (message: string, options?: { saved?: boolean }) => void;
const ToastContext = createContext<ShowToast>(() => {});
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toast, setToast] = useState<{ id: number; message: string; saved?: boolean } | null>(null);
  const show = useCallback<ShowToast>((message, options) => setToast({ id: Date.now(), message, ...options }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 max-md:bottom-22">
        {toast && (
          <p key={toast.id} className="rise flex items-center gap-2.5 rounded-xl bg-text px-4 py-2.5 text-sm text-page shadow-float [&_svg]:stroke-page!">
            {toast.saved && (
              <span aria-hidden>
                <Mark status="PRESENT" size={20} drawn delay={180} />
              </span>
            )}
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
};
