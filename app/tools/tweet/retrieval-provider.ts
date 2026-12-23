import type { TweetPost } from "./post-data";
import { parseTweetPostUrl } from "./url-parser";

export type TweetRetrievalErrorCode =
  | "disabled"
  | "invalid_url"
  | "not_found"
  | "deleted"
  | "protected"
  | "rate_limited"
  | "unavailable"
  | "network"
  | "timeout"
  | "invalid_response"
  | "unsupported_post";

export class TweetRetrievalError extends Error {
  readonly code: TweetRetrievalErrorCode;
  readonly retryable: boolean;

  constructor(code: TweetRetrievalErrorCode, message: string, retryable = false) {
    super(message);
    this.name = "TweetRetrievalError";
    this.code = code;
    this.retryable = retryable;
  }
}

export interface TweetRetrievalProvider {
  readonly id: string;
  fetchPost(postId: string, signal: AbortSignal): Promise<TweetPost>;
}

export function isTweetRetrievalEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL === "true"
  );
}

export function createBoundedPostCache(maxEntries = 12, ttlMs = 10 * 60 * 1000) {
  const entries = new Map<string, { post: TweetPost; expiresAt: number }>();

  return {
    get(postId: string): TweetPost | null {
      const hit = entries.get(postId);
      if (!hit) return null;
      if (Date.now() > hit.expiresAt) {
        entries.delete(postId);
        return null;
      }
      entries.delete(postId);
      entries.set(postId, hit);
      return hit.post;
    },
    set(postId: string, post: TweetPost): void {
      if (entries.has(postId)) entries.delete(postId);
      else if (entries.size >= maxEntries) {
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(postId, { post, expiresAt: Date.now() + ttlMs });
    },
    clear(): void {
      entries.clear();
    },
    get size(): number {
      return entries.size;
    },
  };
}

export const DEFAULT_RETRIEVAL_TIMEOUT_MS = 10_000;

export async function retrieveTweetPost(
  rawUrl: string,
  {
    provider,
    signal,
    cache,
    timeoutMs = DEFAULT_RETRIEVAL_TIMEOUT_MS,
    enabled = isTweetRetrievalEnabled(),
  }: {
    provider: TweetRetrievalProvider;
    signal: AbortSignal;
    cache?: ReturnType<typeof createBoundedPostCache>;
    timeoutMs?: number;
    enabled?: boolean;
  },
): Promise<{ post: TweetPost; fromCache: boolean }> {
  if (!enabled) {
    throw new TweetRetrievalError(
      "disabled",
      "Experimental X post retrieval is disabled in production builds.",
    );
  }

  const parsed = parseTweetPostUrl(rawUrl);
  if (!parsed.ok) {
    throw new TweetRetrievalError("invalid_url", parsed.reason);
  }

  const cached = cache?.get(parsed.postId);
  if (cached) {
    return { post: cached, fromCache: true };
  }

  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason);
  if (signal?.aborted) controller.abort(signal.reason);
  else signal?.addEventListener("abort", onAbort, { once: true });

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Timed out", "TimeoutError"));
  }, timeoutMs);

  try {
    const post = await provider.fetchPost(parsed.postId, controller.signal);
    cache?.set(parsed.postId, post);
    return { post, fromCache: false };
  } catch (error) {
    if (timedOut) {
      throw new TweetRetrievalError(
        "timeout",
        "The post request timed out. Try again.",
        true,
      );
    }
    if (error instanceof TweetRetrievalError) throw error;
    if (signal?.aborted) throw error;
    throw new TweetRetrievalError(
      "network",
      "Could not reach the post retrieval provider. Check your connection and try again.",
      true,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
