import { type OwnRecord, ownCard } from "@shared/card";
import { daysAgo, today } from "@shared/format";
import type { AdminOverview, Analytics, JoinRequest, Options, OwnDepartment, OwnRequest, Page, Portal, Row, StudentHome, TeacherHome } from "@shared/types";
import { keepPreviousData, useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";

import { ApiError, api, queryClient } from "./api";
import { type SessionUser, authClient } from "./auth";
import { portalOf } from "./portal";

export const UserContext = createContext<SessionUser | null>(null);
export const useUser = () => {
  const user = useContext(UserContext)!;
  return { ...user, role: portalOf(user.role) as Portal };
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

/** Where a teacher works, and the request that is still waiting. */
export const useTeacherHome = (enabled = true) =>
  useQuery({ queryKey: ["teacher-home"], queryFn: () => api<{ data: TeacherHome }>("/teacher").then(({ data }) => data), enabled });

/** What a department keeps about the person who is signed in. */
export const useOwnRecords = (): OwnRecord[] | undefined => {
  const { role } = useUser();
  const student = useStudentHome(role === "student").data;
  const teacher = useTeacherHome(role === "teacher" || role === "hod").data;
  return (student ?? teacher)?.records;
};

/** A student's request to be enrolled, waiting or declined. */
export const useOwnRequest = () =>
  useQuery({ queryKey: ["own-request"], queryFn: () => api<{ data: OwnRequest | null }>("/student/request").then(({ data }) => data) });

/** The head's own department, with how much is in it. */
export const useDepartment = (enabled = true) =>
  useQuery({ queryKey: ["department"], queryFn: () => api<{ data: OwnDepartment }>("/department").then(({ data }) => data), enabled });

/** The card of whoever is signed in, with the picture that goes beside their name. */
export const useOwnCard = () => {
  const user = useUser();
  return ownCard(user, useOwnRecords());
};

/** Students and teachers asking to be let into the department. */
export const useRequests = () =>
  useQuery({ queryKey: ["requests"], queryFn: () => api<{ data: JoinRequest[] }>("/department/requests").then(({ data }) => data) });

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

/** The last twelve months of one subject, teacher, course or department, for the screen about it. */
export const useFigures = (about: Query) => useAnalytics({ from: daysAgo(364), to: today(), today: today(), ...about });

export const useAnalytics = (query: Query) =>
  useQuery({
    queryKey: ["analytics", query],
    queryFn: () => api<{ data: Analytics }>("/analytics", { query }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
