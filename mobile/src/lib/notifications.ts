import type { Notifications } from "@shared/types";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { useToast } from "@/components/toast";
import { api, queryClient } from "./api";

const KEY = ["notifications"];

/** Asked for again every minute, and whenever the app comes back to the front. */
export const useNotifications = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<{ data: Notifications }>("/notifications").then(({ data }) => data),
    refetchInterval: 60_000,
    refetchOnWindowFocus: "always",
  });

export const markRead = async (ids?: string[]) => {
  queryClient.setQueryData<Notifications>(KEY, (now) => {
    if (!now) return now;
    const items = now.items.map((item) => (!item.readAt && (!ids || ids.includes(item.id)) ? { ...item, readAt: new Date().toISOString() } : item));
    return { items, unread: ids ? Math.max(0, now.unread - ids.length) : 0 };
  });
  await api("/notifications/read", { method: "PUT", body: { ids } });
};

export const clearNotifications = async () => {
  await api("/notifications", { method: "DELETE" });
  queryClient.setQueryData<Notifications>(KEY, { items: [], unread: 0 });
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
