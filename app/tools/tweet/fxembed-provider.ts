import type { PostMedia, TweetPost } from "./post-data";
import { TweetRetrievalError, type TweetRetrievalProvider } from "./retrieval-provider";

const FXEMBED_ORIGIN = "https://api.fxtwitter.com";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asMetric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function asHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function parseTimestamp(tweet: Record<string, unknown>): string | null {
  if (typeof tweet.created_timestamp === "number" && Number.isFinite(tweet.created_timestamp)) {
    const date = new Date(tweet.created_timestamp * 1000);
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  if (typeof tweet.created_at === "string" && tweet.created_at) {
    const date = new Date(tweet.created_at);
    if (Number.isFinite(date.getTime())) return date.toISOString();
  }
  return null;
}

export function normalizeFxEmbedResponse(payload: unknown, requestedId: string): TweetPost {
  if (!isRecord(payload)) {
    throw new TweetRetrievalError("invalid_response", "Provider returned an unexpected response.");
  }

  const code = typeof payload.code === "number" ? payload.code : 200;
  if (code === 404) {
    throw new TweetRetrievalError("not_found", "Post was not found or may no longer be available.");
  }
  if (code === 401 || code === 403) {
    throw new TweetRetrievalError("protected", "This post is protected or restricted and cannot be retrieved.");
  }
  const rawTweet = isRecord(payload.status) ? payload.status : isRecord(payload.tweet) ? payload.tweet : null;
  if (code !== 200 || !rawTweet) {
    throw new TweetRetrievalError("invalid_response", "Provider response did not include valid post data.");
  }

  const tweet = rawTweet;
  if (!isRecord(tweet.author)) {
    throw new TweetRetrievalError("invalid_response", "Provider response is missing author information.");
  }

  const mediaObj = isRecord(tweet.media) ? tweet.media : null;
  if (mediaObj && Array.isArray(mediaObj.videos) && mediaObj.videos.length > 0) {
    throw new TweetRetrievalError(
      "unsupported_post",
      "Posts with videos or GIFs are not supported yet. Only text and image posts can be framed.",
    );
  }
  if (isRecord(tweet.poll)) {
    throw new TweetRetrievalError(
      "unsupported_post",
      "Posts with polls are not supported yet. Only text and image posts can be framed.",
    );
  }
  if (isRecord(tweet.quote)) {
    throw new TweetRetrievalError(
      "unsupported_post",
      "Quoted posts are not supported yet. Only standalone text and image posts can be framed.",
    );
  }

  const id = asString(tweet.id) ?? requestedId;
  const username = asString(tweet.author.screen_name) ?? "unknown";
  const displayName = asString(tweet.author.name) ?? username;
  const avatarSrc = asHttpsUrl(tweet.author.avatar_url);

  const rawTextObj = isRecord(tweet.raw_text) ? tweet.raw_text : null;
  const text =
    (rawTextObj && typeof rawTextObj.text === "string" ? rawTextObj.text : null) ??
    (typeof tweet.text === "string" ? tweet.text : null);
  if (text === null) {
    throw new TweetRetrievalError("invalid_response", "Provider response is missing post text.");
  }

  let verification: TweetPost["author"]["verification"] = null;
  if (isRecord(tweet.author.verification)) {
    verification = {
      verified: Boolean(tweet.author.verification.verified),
      type: asString(tweet.author.verification.type),
    };
  }

  const photos: PostMedia[] = [];
  if (mediaObj && Array.isArray(mediaObj.photos)) {
    for (const item of mediaObj.photos) {
      if (!isRecord(item)) continue;
      const src = asHttpsUrl(item.url);
      if (!src) continue;
      photos.push({
        src,
        alt: typeof item.altText === "string" ? item.altText : "",
      });
    }
  }

  return {
    id,
    url: asHttpsUrl(tweet.url) ?? `https://x.com/${username}/status/${id}`,
    author: {
      displayName,
      username,
      avatarSrc,
      verification,
    },
    text,
    createdAt: parseTimestamp(tweet),
    metrics: {
      replies: asMetric(tweet.replies),
      reposts: asMetric(tweet.reposts ?? tweet.retweets),
      likes: asMetric(tweet.likes),
      views: asMetric(tweet.views),
    },
    media: photos.length > 0 ? photos : null,
    source: { kind: "retrieved", provider: "fxembed" },
  };
}

export function createFxEmbedProvider(): TweetRetrievalProvider {
  return {
    id: "fxembed",
    async fetchPost(postId: string, signal: AbortSignal): Promise<TweetPost> {
      const endpoint = `${FXEMBED_ORIGIN}/2/status/${encodeURIComponent(postId)}`;
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal,
      });

      if (response.status === 429) {
        throw new TweetRetrievalError(
          "rate_limited",
          "Provider rate limit reached. Wait a moment before trying again.",
          true,
        );
      }
      if (response.status === 404) {
        throw new TweetRetrievalError("not_found", "Post was not found or may no longer be available.");
      }
      if (response.status === 401 || response.status === 403) {
        throw new TweetRetrievalError("protected", "This post is protected or restricted.");
      }
      if (response.status >= 500) {
        throw new TweetRetrievalError(
          "unavailable",
          "The post retrieval provider is temporarily unavailable. Try again.",
          true,
        );
      }
      if (!response.ok) {
        throw new TweetRetrievalError(
          "unavailable",
          `Provider returned HTTP ${response.status}.`,
          true,
        );
      }

      let json: unknown;
      try {
        json = await response.json();
      } catch {
        throw new TweetRetrievalError("invalid_response", "Provider returned unreadable JSON.");
      }

      return normalizeFxEmbedResponse(json, postId);
    },
  };
}
