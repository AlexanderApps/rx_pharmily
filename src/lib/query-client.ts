import { QueryClient } from "@tanstack/react-query";
import { toAppError } from "@/lib/app-error";

const MINUTE = 60_000;

/** Trying again only helps when the connection or the server had a bad moment. */
export function shouldRetry(failures: number, error: unknown): boolean {
  const { kind } = toAppError(error);
  return failures < 2 && (kind === "offline" || kind === "other");
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Going back to a list within a minute shows it at once, without a new request.
      staleTime: MINUTE,
      gcTime: 30 * MINUTE,
      retry: shouldRetry,
    },
    // Never sent twice by itself: a repeated "send quote" could be a second quote.
    mutations: { retry: false },
  },
});
