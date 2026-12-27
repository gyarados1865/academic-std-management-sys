import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";

import type { OwnRecord } from "@shared/card";
import { daysAgo, today } from "@shared/format";
import type { Analytics, JoinRequest, Options, OwnDepartment, OwnRequest, Page, Portal, Row, StudentHome, TeacherHome } from "@shared/types";
import { ApiError, api } from "./api";
import type { SessionUser } from "./auth";

export const useUser = () => {
  const user = useOutletContext<SessionUser>();
  return { ...user, role: user.role as Portal };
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

/** Where a teacher works, and the request that is still waiting. */
export const useTeacherHome = (enabled = true) =>
  useQuery({ queryKey: ["teacher-home"], queryFn: () => api<{ data: TeacherHome }>("/teacher").then(({ data }) => data), enabled });

/** What a department keeps about the person who is signed in. */
export const useOwnRecords = (role: Portal): OwnRecord[] | undefined => {
  const student = useStudentHome(role === "student").data;
  const teacher = useTeacherHome(role === "teacher" || role === "hod").data;
  return (student ?? teacher)?.records;
};

/** A student's request to be enrolled, waiting or declined. */
export const useOwnRequest = () => useQuery({ queryKey: ["own-request"], queryFn: () => api<{ data: OwnRequest | null }>("/student/request").then(({ data }) => data) });

/** The head's own department, with how much is in it. */
export const useDepartment = (enabled = true) =>
  useQuery({ queryKey: ["department"], queryFn: () => api<{ data: OwnDepartment }>("/department").then(({ data }) => data), enabled });

/** Students and teachers asking to be let into the department. */
export const useRequests = () => useQuery({ queryKey: ["requests"], queryFn: () => api<{ data: JoinRequest[] }>("/department/requests").then(({ data }) => data) });

type Query = Record<string, string | number | undefined>;

export const useList = <T = Row>(path: string, query: Query) =>
  useQuery({
    queryKey: ["list", path, query],
    queryFn: () => api<Page<T>>(`/${path}`, { query }),
    placeholderData: keepPreviousData,
  });

/** The last twelve months of one subject, teacher, course or department, for the page about it. */
export const useFigures = (about: Query) => useAnalytics({ from: daysAgo(364), to: today(), today: today(), ...about });

export const useAnalytics = (query: Query) =>
  useQuery({
    queryKey: ["analytics", query],
    queryFn: () => api<{ data: Analytics }>("/analytics", { query }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
