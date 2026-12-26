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

export type Query = Record<string, string | number | undefined | null>;
type Request = { method?: string; body?: unknown; query?: Query };
type Config = { baseUrl?: string; headers?: () => Record<string, string> | Promise<Record<string, string>>; credentials?: "omit"; onSignedOut: () => void };

/** The website and the mobile app talk to the API the same way, from a different address. */
export const createApi =
  ({ baseUrl = "", headers = () => ({}), credentials, onSignedOut }: Config) =>
  async <T>(path: string, { method = "GET", body, query }: Request = {}): Promise<T> => {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
    }
    const suffix = search.toString();

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api${path}${suffix && `?${suffix}`}`, {
        method,
        ...(credentials && { credentials }),
        headers: { ...(await headers()), ...(body !== undefined && { "Content-Type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, { code: "OFFLINE", message: "Can't reach the server. Check your connection and try again." });
    }

    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Signed out, or no longer approved: the session has to be looked at again.
      if (response.status === 401 || json.code === "NOT_APPROVED") onSignedOut();
      throw new ApiError(response.status, json);
    }
    return json;
  };

/** Try again when the connection or the server failed, not when the request was refused. */
export const shouldRetry = (count: number, error: Error) => count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500);
