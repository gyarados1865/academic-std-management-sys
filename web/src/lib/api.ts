import { createApi, shouldRetry } from "@shared/api";
import { QueryClient } from "@tanstack/react-query";

export { ApiError } from "@shared/api";

export const api = createApi({ onSignedOut: () => window.dispatchEvent(new Event("signed-out")) });

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: shouldRetry } } });
