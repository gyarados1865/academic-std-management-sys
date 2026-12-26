import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

import { number } from "@shared/format";
import type { Page } from "@shared/types";
import { useDebounced, type useUrlState } from "../lib/hooks";
import { IconButton, controlClass } from "./ui";

export type Column<T> = {
  label: string;
  sort?: string;
  numeric?: boolean;
  /** Left out on phones, or with "xl" on every screen but a wide one. */
  wide?: boolean | "xl";
  render: (row: T) => ReactNode;
};

type UrlState = ReturnType<typeof useUrlState>;

export const SearchBox = ({ url, placeholder }: { url: UrlState; placeholder: string }) => {
  const [text, setText] = useState(url.get("search"));
  const settled = useDebounced(text);
  useEffect(() => {
    if (settled.trim() !== url.get("search")) url.set({ search: settled.trim() });
    // Only a change to the typed text should start a search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);

  return (
    <label className="relative block min-w-0 flex-1 basis-64">
      <span className="sr-only">Search</span>
      <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute top-3.5 left-4 text-muted" aria-hidden />
      <input type="search" value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} className={`${controlClass} pl-11`} />
    </label>
  );
};

const hides = (wide?: boolean | "xl") => (wide === "xl" ? "max-xl:hidden" : wide ? "max-md:hidden" : "");

/** A sortable table with ruled rows. Columns marked `wide` drop out on phones. */
export const DataTable = <T extends { id: string }>({
  columns,
  rows,
  url,
  sort,
  order,
  actions,
  stale,
}: {
  columns: Column<T>[];
  rows: T[];
  url?: UrlState;
  sort?: string;
  order?: string;
  actions?: (row: T) => ReactNode;
  stale?: boolean;
}) => (
  <div className={`transition-opacity duration-150 ${stale ? "opacity-60" : ""}`}>
    <table className="w-full table-auto border-collapse">
      <thead>
        <tr className="border-b border-line text-left text-[13px] text-muted">
          {columns.map(({ label, sort: key, numeric, wide }) => {
            const active = key !== undefined && key === sort;
            return (
              <th
                key={label}
                scope="col"
                aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}
                className={`h-10 px-3 font-normal whitespace-nowrap first:pl-5.5 last:pr-5.5 ${numeric ? "text-right" : ""} ${hides(wide)}`}
              >
                {key && url ? (
                  <button
                    type="button"
                    onClick={() => url.set({ sort: key, order: active && order === "asc" ? "desc" : "asc" })}
                    className={`inline-flex items-center gap-1 rounded hover:text-text ${active ? "text-text" : ""}`}
                  >
                    {label}
                    {active && (order === "asc" ? <ArrowUp size={14} strokeWidth={1.5} aria-hidden /> : <ArrowDown size={14} strokeWidth={1.5} aria-hidden />)}
                  </button>
                ) : (
                  label
                )}
              </th>
            );
          })}
          {actions && (
            <th className="w-px pr-3">
              <span className="sr-only">Actions</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id} className="border-b border-line transition-colors duration-150 last:border-0 hover:bg-raised/60">
            {columns.map(({ label, render, numeric, wide }) => (
              <td key={label} className={`h-15 px-3 py-2 first:pl-5.5 last:pr-5.5 ${numeric ? "tnum text-right whitespace-nowrap" : ""} ${hides(wide)}`}>
                {render(row)}
              </td>
            ))}
            {actions && (
              <td className="py-2 pr-3 pl-0">
                <div className="flex justify-end">{actions(row)}</div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Pages = ({ pagination, url }: { pagination: Page<unknown>["pagination"]; url: UrlState }) => {
  const { page, limit, total, totalPages } = pagination;
  const from = (page - 1) * limit + 1;
  return (
    <div className="flex h-14 items-center gap-1 border-t border-line pr-3 pl-5.5 text-[13px] text-muted">
      <p className="tnum mr-auto">{totalPages > 1 ? `${number(from)} to ${number(Math.min(total, page * limit))} of ${number(total)}` : `${number(total)} in total`}</p>
      {totalPages > 1 && (
        <>
          <IconButton label="Previous page" disabled={page <= 1} onClick={() => url.set({ page: String(page - 1) })}>
            <ChevronLeft size={18} strokeWidth={1.5} />
          </IconButton>
          <IconButton label="Next page" disabled={page >= totalPages} onClick={() => url.set({ page: String(page + 1) })}>
            <ChevronRight size={18} strokeWidth={1.5} />
          </IconButton>
        </>
      )}
    </div>
  );
};
