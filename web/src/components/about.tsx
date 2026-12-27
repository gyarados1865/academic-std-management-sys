import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { useUser } from "../lib/hooks";
import { canOpen } from "../lib/portal";
import { Card } from "./ui";

const linkClass = "rounded underline decoration-muted/50 underline-offset-4 transition-colors duration-150 hover:decoration-text";

/** A link for whoever can open the page, and plain text for everyone else. */
export const To = ({ to, className = linkClass, children }: { to: string; className?: string; children: ReactNode }) =>
  canOpen(useUser().role, to.split("?")[0]!) ? (
    <Link to={to} className={className}>
      {children}
    </Link>
  ) : (
    <>{children}</>
  );

/** The page about a department: an admin has one for each, and its own people have theirs. */
export const useDepartmentPage = (id: string) => (useUser().role === "admin" ? `/admin/departments/${id}` : "/department");

export const Back = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="mt-3 mb-4 inline-flex items-center gap-2 rounded text-sm text-text-2 transition-colors duration-150 hover:text-text">
    <ArrowLeft size={16} strokeWidth={1.5} aria-hidden />
    {children}
  </Link>
);

export type Fact = [label: string, value: ReactNode, note?: ReactNode];

/** Where someone or something belongs, side by side at the top of the page. */
export const Place = ({ facts }: { facts: Fact[] }) => (
  <Card className="mb-3.5 py-4.5! max-sm:py-4!">
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4">
      {facts.map(([label, value, note]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[13px] leading-5 text-muted">{label}</dt>
          <dd className="font-medium wrap-break-word">{value || <span className="font-normal text-muted">None yet</span>}</dd>
          {note && <dd className="text-[13px] leading-5 text-text-2">{note}</dd>}
        </div>
      ))}
    </dl>
  </Card>
);

/** Everything else there is to know, one line each. */
export const Details = ({ title = "Details", facts }: { title?: string; facts: Fact[] }) => (
  <Card>
    <h2 className="mb-3 font-medium">{title}</h2>
    <dl>
      {facts.map(([label, value]) =>
        value ? (
          <div key={label} className="flex gap-4 py-1.5 text-sm">
            <dt className="w-24 shrink-0 text-muted">{label}</dt>
            <dd className="min-w-0 wrap-break-word">{value}</dd>
          </div>
        ) : null
      )}
    </dl>
  </Card>
);
