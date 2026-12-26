import { useQuery } from "@tanstack/react-query";
import { Bell, CalendarX, ClipboardCheck, type LucideIcon, NotebookPen, PartyPopper, TriangleAlert, UserPlus, UserX, Users } from "lucide-react";
import { type RefObject, useEffect, useRef } from "react";
import { Link } from "react-router";

import { ago } from "@shared/format";
import type { Notification, Notifications } from "@shared/types";
import { api, queryClient } from "../lib/api";
import { useSubmit } from "../lib/hooks";
import { Drawing } from "./drawing";
import { Presence } from "./motion";
import { Panel, usePopover } from "./popover";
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
        className="flex gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-150 hover:bg-raised"
      >
        <span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-full ${item.kind === "warning" ? "bg-absent/12 text-danger-text" : "bg-raised"}`}>
          <Icon size={17} strokeWidth={1.5} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block leading-5 ${item.readAt ? "text-text-2" : "font-medium"}`}>{item.title}</span>
          {item.body && <span className="mt-0.5 block text-[13px] leading-5 break-words text-text-2">{item.body}</span>}
          <span className="mt-0.5 block text-[13px] leading-5 text-muted">{ago(item.createdAt)}</span>
        </span>
        {!item.readAt && <i className="mt-2 size-2 shrink-0 rounded-full bg-hot" role="img" aria-label="Unread" />}
      </Link>
    </li>
  );
};

const News = ({ id, data, button, onClose }: { id: string; data?: Notifications; button: RefObject<HTMLSpanElement | null>; onClose: () => void }) => {
  const clear = useSubmit(async () => {
    await api("/notifications", { method: "DELETE" });
    queryClient.setQueryData<Notifications>(KEY, { items: [], unread: 0 });
  });

  return (
    <Panel
      id={id}
      label="Notifications"
      button={button}
      onClose={onClose}
      className="absolute top-full right-0 mt-3 flex max-h-[min(600px,calc(100dvh-120px))] w-96 flex-col max-lg:fixed max-lg:inset-x-3 max-lg:top-16 max-lg:mt-0 max-lg:w-auto sm:max-lg:left-auto sm:max-lg:w-96"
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
    </Panel>
  );
};

export const NotificationBell = ({ className = "" }: { className?: string }) => {
  const { data } = useNotifications();
  const { open, toggle, close, button, id } = usePopover<HTMLSpanElement>();
  const unread = data?.unread ?? 0;

  return (
    <div className="relative max-lg:static">
      <span ref={button} className="relative block">
        <IconButton label={unread ? `Notifications, ${unread} unread` : "Notifications"} aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle} className={className}>
          <Bell size={19} strokeWidth={1.6} aria-hidden />
        </IconButton>
        {unread > 0 && (
          <span
            key={unread}
            aria-hidden
            className="rise tnum pointer-events-none absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-hot px-1 text-[11px] leading-none font-medium text-white ring-2 ring-canvas lg:ring-card"
          >
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </span>
      <Presence>{open && <News id={id} data={data} button={button} onClose={close} />}</Presence>
    </div>
  );
};
