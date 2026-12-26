import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarX, ClipboardCheck, type LucideIcon, NotebookPen, PartyPopper, TriangleAlert, UserPlus, UserX, Users } from "lucide-react";
import { type RefObject, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";

import { ago } from "@shared/format";
import type { Notification, Notifications } from "@shared/types";
import { api, queryClient } from "../lib/api";
import { useSubmit } from "../lib/hooks";
import { Drawing } from "./drawing";
import { Presence, useClosing } from "./motion";
import { Button, IconButton, Loading, useToast } from "./ui";

const KEY = ["notifications"];

const icons: Record<string, LucideIcon> = {
  account: UserPlus,
  attendance: CalendarX,
  class: ClipboardCheck,
  declined: UserX,
  request: Users,
  result: NotebookPen,
  warning: TriangleAlert,
  welcome: PartyPopper,
};

/** Asked for again every minute, and whenever the window comes back to the front. */
export const useNotifications = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<{ data: Notifications }>("/notifications").then(({ data }) => data),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

const markRead = async (ids?: string[]) => {
  queryClient.setQueryData<Notifications>(KEY, (now) => {
    if (!now) return now;
    const items = now.items.map((item) => (!item.readAt && (!ids || ids.includes(item.id)) ? { ...item, readAt: new Date().toISOString() } : item));
    return { items, unread: ids ? Math.max(0, now.unread - ids.length) : 0 };
  });
  await api("/notifications/read", { method: "PUT", body: { ids } });
};

/** News that arrives while someone is working is said once at the bottom of the screen. */
export const useNews = () => {
  const { data } = useNotifications();
  const toast = useToast();
  const newest = useRef<string | null>(null);
  useEffect(() => {
    if (!data) return;
    const latest = data.items[0]?.createdAt ?? "";
    const known = newest.current;
    newest.current = latest;
    if (known === null) return;
    const fresh = data.items.filter(({ createdAt, readAt }) => !readAt && createdAt > known);
    if (fresh.length) {
      toast(fresh.length === 1 ? fresh[0]!.title : `${fresh.length} new notifications`);
      // Whatever it is about has changed as well.
      void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== KEY[0] });
    }
  }, [data, toast]);
};

const Item = ({ item, onOpen }: { item: Notification; onOpen: () => void }) => {
  const Icon = icons[item.kind] ?? Bell;
  return (
    <li>
      <Link
        to={item.link}
        onClick={() => {
          onOpen();
          if (!item.readAt) void markRead([item.id]);
        }}
        className="flex gap-3 rounded-xl px-3 py-2.5 transition-colors duration-150 hover:bg-raised"
      >
        <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${item.kind === "warning" ? "bg-absent/10 text-danger-text" : "bg-soft text-accent-text"}`}>
          <Icon size={17} strokeWidth={1.5} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block leading-5 ${item.readAt ? "text-text-2" : "font-medium"}`}>{item.title}</span>
          {item.body && <span className="mt-0.5 block text-[13px] leading-5 break-words text-text-2">{item.body}</span>}
          <span className="mt-0.5 block text-[13px] leading-5 text-muted">{ago(item.createdAt)}</span>
        </span>
        {!item.readAt && <i className="mt-2 size-2 shrink-0 rounded-full bg-accent" role="img" aria-label="Unread" />}
      </Link>
    </li>
  );
};

const Panel = ({ id, data, button, onClose }: { id: string; data?: Notifications; button: RefObject<HTMLSpanElement | null>; onClose: () => void }) => {
  const ref = useRef<HTMLDivElement>(null);
  const closing = useClosing();
  const clear = useSubmit(async () => {
    await api("/notifications", { method: "DELETE" });
    queryClient.setQueryData<Notifications>(KEY, { items: [], unread: 0 });
  });

  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!ref.current?.contains(target) && !button.current?.contains(target)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onClose();
      button.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [button, onClose]);

  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-label="Notifications"
      tabIndex={-1}
      className={`panel fixed top-15 right-3 z-40 flex max-h-[calc(100dvh-140px)] w-[min(384px,calc(100vw-24px))] flex-col rounded-2xl bg-card shadow-float ring-1 ring-line outline-none lg:top-6 lg:right-auto lg:left-67 lg:max-h-[min(600px,calc(100dvh-48px))] ${closing ? "closing" : ""}`}
    >
      <div className="flex min-h-14 items-center gap-2 border-b border-line pr-2 pl-5">
        <h2 className="mr-auto font-medium">Notifications</h2>
        {data && data.unread > 0 && (
          <Button variant="quiet" className="px-3!" onClick={() => void markRead()}>
            Mark all as read
          </Button>
        )}
      </div>
      {!data ? (
        <div className="px-5">
          <Loading rows={3} />
        </div>
      ) : data.items.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-10 text-center text-sm text-muted">
          <Drawing name="plane" className="mb-4 w-36" />
          Nothing new
        </div>
      ) : (
        <>
          <ul className="min-h-0 flex-1 overflow-y-auto p-2">
            {data.items.map((item) => (
              <Item key={item.id} item={item} onOpen={onClose} />
            ))}
          </ul>
          <div className="border-t border-line p-2">
            <Button variant="quiet" className="w-full" busy={clear.busy} onClick={() => clear.submit()}>
              Clear all
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

export const NotificationBell = ({ className = "" }: { className?: string }) => {
  const { data } = useNotifications();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLSpanElement>(null);
  const id = useId();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const unread = data?.unread ?? 0;

  return (
    <div>
      <span ref={button} className="relative block">
        <IconButton
          label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
          className={className}
        >
          <Bell size={19} strokeWidth={1.5} aria-hidden />
        </IconButton>
        {unread > 0 && (
          <span key={unread} aria-hidden className="rise pointer-events-none absolute top-0.5 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent px-1 text-[11px] leading-none font-medium text-on-accent ring-2 ring-page">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      <Presence>{open && <Panel id={id} data={data} button={button} onClose={() => setOpen(false)} />}</Presence>
    </div>
  );
};
