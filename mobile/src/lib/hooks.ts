import { ownCard } from "@shared/card";
import type { AdminOverview, Analytics, JoinRequest, Options, Page, Row, StudentHome } from "@shared/types";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";

import { ApiError, api, queryClient } from "./api";
import { type SessionUser, authClient } from "./auth";
import { portalOf } from "./portal";

export const UserContext = createContext<SessionUser | null>(null);
export const useUser = () => {
  const user = useContext(UserContext)!;
  return { ...user, minimumAttendance: user.minimumAttendance ?? 75 };
};

export const signOut = async () => {
  await authClient.signOut();
  queryClient.clear();
};

/** Runs an action and keeps track of whether it is busy and what went wrong. */
export const useSubmit = <Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const submit = async (...args: Args) => {
    setBusy(true);
    setError(null);
    try {
      await action(...args);
      return true;
    } catch (reason) {
      setError(reason as Error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const fields = error instanceof ApiError ? error.fields : {};
  return { busy, submit, fields, message: error?.message ?? "" };
};

export const useDebounced = <T>(value: T, milliseconds = 300) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), milliseconds);
    return () => clearTimeout(timer);
  }, [value, milliseconds]);
  return settled;
};

export const useOptions = () =>
  useQuery({ queryKey: ["options"], queryFn: () => api<{ data: Options }>("/options").then(({ data }) => data) });

/** Everything a student can see, in one answer. */
export const useStudentHome = (enabled = true) =>
  useQuery({ queryKey: ["student-home"], queryFn: () => api<{ data: StudentHome }>("/student").then(({ data }) => data), enabled });

/** The card of whoever is signed in, with the picture that goes beside their name. */
export const useOwnCard = () => {
  const user = useUser();
  const { data } = useStudentHome(portalOf(user.role) === "student");
  return ownCard(user, data?.records);
};

/** Students asking to join one of the teacher's classes. */
export const useRequests = () =>
  useQuery({ queryKey: ["requests"], queryFn: () => api<{ data: JoinRequest[] }>("/requests").then(({ data }) => data) });

export const useAdminOverview = () =>
  useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<{ data: AdminOverview }>("/admin/overview").then(({ data }) => data) });

type Query = Record<string, string | number | undefined>;

/** A list that loads its next page when you scroll to the end. */
export const useList = <T = Row>(path: string, query: Query) => {
  const result = useInfiniteQuery({
    queryKey: ["list", path, query],
    queryFn: ({ pageParam }) => api<Page<T>>(`/${path}`, { query: { limit: 30, ...query, page: pageParam } }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => (pagination.page < pagination.totalPages ? pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  return {
    ...result,
    rows: result.data?.pages.flatMap(({ data }) => data) ?? [],
    total: result.data?.pages[0]?.pagination.total ?? 0,
  };
};

export const useAnalytics = (query: Query) =>
  useQuery({
    queryKey: ["analytics", query],
    queryFn: () => api<{ data: Analytics }>("/analytics", { query }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
