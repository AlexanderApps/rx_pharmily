import { toAppError } from "@/lib/app-error";

interface Result<T> {
  data: T | null;
  error: { message: string; code?: string } | null;
  status?: number;
}

/**
 * Runs a Supabase request and returns its data, or throws an AppError. Every request
 * goes through here, so a failure can't pass for an empty result.
 */
export async function run<T>(label: string, request: PromiseLike<Result<T>>): Promise<T> {
  try {
    const { data, error, status } = await request;
    if (error) throw toAppError({ message: error.message, code: error.code, status });
    return data as T;
  } catch (error) {
    const failure = toAppError(error);
    // A request dropped because its screen closed is not a failure.
    if (!/abort/i.test(failure.detail)) console.warn(`[data] ${label}: ${failure.detail}`);
    throw failure;
  }
}

/** The same for a request that only counts. */
export async function runCount(label: string, request: PromiseLike<Result<unknown> & { count: number | null }>): Promise<number> {
  let count = 0;
  const counted = Promise.resolve(request).then((result) => {
    count = result.count ?? 0;
    return result;
  });
  await run(label, counted);
  return count;
}
