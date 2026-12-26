import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";

import type { Analytics, JoinRequest, Options, Page, Portal, Row, StudentHome } from "@shared/types";
import { ApiError, api } from "./api";
import type { SessionUser } from "./auth";

export const useUser = () => {
  const user = useOutletContext<SessionUser>();
  return { ...user, role: user.role as Portal, minimumAttendance: user.minimumAttendance ?? 75 };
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

/** Filters live in the address, so a filtered page can be reloaded, bookmarked and gone back to. */
export const useUrlState = () => {
  const [params, setParams] = useSearchParams();
  const get = (key: string) => params.get(key) ?? "";
  const set = (changes: Record<string, string | undefined>) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete("page");
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      // A filter keeps your place. Turning to another page starts at its top.
      { replace: true, preventScrollReset: !changes.page }
    );
  return { get, set };
};

export const useDebounced = <T>(value: T, milliseconds = 250) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), milliseconds);
    return () => clearTimeout(timer);
  }, [value, milliseconds]);
  return settled;
};

export const useOptions = () => useQuery({ queryKey: ["options"], queryFn: () => api<{ data: Options }>("/options").then(({ data }) => data) });

/** Everything a student can see, in one request. Their pages only show it differently. */
export const useStudentHome = (enabled = true) =>
  useQuery({ queryKey: ["student-home"], queryFn: () => api<{ data: StudentHome }>("/student").then(({ data }) => data), enabled });

/** Students asking to join one of the teacher's classes. */
export const useRequests = (enabled = true) =>
  useQuery({ queryKey: ["requests"], queryFn: () => api<{ data: JoinRequest[] }>("/requests").then(({ data }) => data), enabled });

type Query = Record<string, string | number | undefined>;

export const useList = <T = Row>(path: string, query: Query) =>
  useQuery({
    queryKey: ["list", path, query],
    queryFn: () => api<Page<T>>(`/${path}`, { query }),
    placeholderData: keepPreviousData,
  });

export const useAnalytics = (query: Query) =>
  useQuery({
    queryKey: ["analytics", query],
    queryFn: () => api<{ data: Analytics }>("/analytics", { query }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
