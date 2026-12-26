import { QueryClient } from "@tanstack/react-query";

export class ApiError extends Error {
  status: number;
  code: string;
  /** Field name → message, for showing next to the inputs. */
  fields: Record<string, string>;

  constructor(status: number, body: { code?: string; message?: string; errors?: { field: string; message: string }[] }) {
    super(body.message ?? "Something went wrong. Try again.");
    this.status = status;
    this.code = body.code ?? "UNKNOWN";
    this.fields = Object.fromEntries((body.errors ?? []).map(({ field, message }) => [field, message]));
  }
}

type Query = Record<string, string | number | undefined | null>;

export const api = async <T>(path: string, { method = "GET", body, query }: { method?: string; body?: unknown; query?: Query } = {}): Promise<T> => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }

  let response: Response;
  try {
    response = await fetch(`/api${path}${search.size ? `?${search}` : ""}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { code: "OFFLINE", message: "Can't reach the server. Check your connection and try again." });
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("signed-out"));
    throw new ApiError(response.status, json);
  }
  return json;
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
});
