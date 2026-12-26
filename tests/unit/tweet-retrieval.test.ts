import { afterEach, describe, expect, it, vi } from "vitest";
import { parseTweetPostUrl } from "../../app/tools/tweet/url-parser";
import {
  createFxEmbedProvider,
  normalizeFxEmbedResponse,
} from "../../app/tools/tweet/fxembed-provider";
import {
  TweetRetrievalError,
  createBoundedPostCache,
  isTweetRetrievalEnabled,
  retrieveTweetPost,
  type TweetRetrievalProvider,
} from "../../app/tools/tweet/retrieval-provider";
import { isAllowedMediaUrl } from "../../app/tools/tweet/media";
import type { TweetPost } from "../../app/tools/tweet/post-data";

function buildValidFxPayload(overrides: Record<string, unknown> = {}) {
  return {
    code: 200,
    status: {
      id: "1890000000000000123",
      url: "https://x.com/afterframe/status/1890000000000000123",
      text: "Fallback text",
      raw_text: {
        text: "First line 🚀\n\nSecond paragraph with café & 100%",
      },
      created_timestamp: 1739600000,
      replies: 0,
      reposts: 12,
      likes: 0,
      views: 4200,
      author: {
        name: "Afterframe",
        screen_name: "afterframe",
        avatar_url: "https://pbs.twimg.com/profile_images/123/avatar_normal.jpg",
        verification: { verified: true, type: "blue" },
      },
      media: {
        photos: [
          {
            url: "https://pbs.twimg.com/media/sample-photo.jpg",
            width: 1200,
            height: 800,
            altText: "Sample screenshot",
          },
        ],
      },
      ...overrides,
    },
  };
}

describe("parseTweetPostUrl", () => {
  it("accepts supported x.com and twitter.com post URLs with query and fragment", () => {
    const cases = [
      "https://x.com/afterframe/status/1890000000000000123",
      "https://www.x.com/afterframe/status/1890000000000000123?s=20#top",
      "https://twitter.com/jack/status/20",
      "https://www.twitter.com/i/status/12345678901234567890",
      "https://mobile.twitter.com/user_name/statuses/987654321098765432",
    ];

    for (const url of cases) {
      const result = parseTweetPostUrl(url);
      expect(result.ok).toBe(true);
    }

    const longId = parseTweetPostUrl(
      "https://www.twitter.com/i/status/12345678901234567890?s=46"
    );
    expect(longId).toEqual({
      ok: true,
      postId: "12345678901234567890",
      normalizedUrl: "https://x.com/i/status/12345678901234567890",
    });
  });

  it("preserves all 25 digits of a post ID and rejects a 26th digit", () => {
    const postId = "1234567890123456789012345";
    const url = `https://twitter.com/afterframe/status/${postId}`;

    expect(parseTweetPostUrl(url)).toEqual({
      ok: true,
      postId,
      normalizedUrl: `https://x.com/i/status/${postId}`,
    });
    expect(parseTweetPostUrl(`${url}6`).ok).toBe(false);
  });

  it("rejects invalid URLs, lookalikes, non-http schemes, profile URLs, search URLs, and malformed IDs", () => {
    const rejected = [
      "",
      "not a url",
      "javascript:alert(1)",
      "ftp://x.com/user/status/123",
      "https://x.com.evil.com/user/status/123",
      "https://fxtwitter.com/user/status/123",
      "https://x.com/afterframe",
      "https://x.com/search?q=afterframe",
      "https://x.com/afterframe/status/abc123",
      "https://x.com/afterframe/status/0",
    ];

    for (const url of rejected) {
      expect(parseTweetPostUrl(url).ok).toBe(false);
    }
  });
});

describe("normalizeFxEmbedResponse", () => {
  it("normalizes complete response, preserves genuine zero metrics, Unicode, and multiline breaks", () => {
    const post = normalizeFxEmbedResponse(
      buildValidFxPayload(),
      "1890000000000000123"
    );

    expect(post.id).toBe("1890000000000000123");
    expect(post.author.displayName).toBe("Afterframe");
    expect(post.author.username).toBe("afterframe");
    expect(post.author.verification).toEqual({ verified: true, type: "blue" });
    expect(post.text).toBe("First line 🚀\n\nSecond paragraph with café & 100%");
    expect(post.metrics).toEqual({
      replies: 0,
      reposts: 12,
      likes: 0,
      views: 4200,
    });
    expect(post.media).toEqual([
      {
        src: "https://pbs.twimg.com/media/sample-photo.jpg",
        alt: "Sample screenshot",
      },
    ]);
    expect(post.source).toEqual({ kind: "retrieved", provider: "fxembed" });
  });

  it("represents missing optional fields as null and strips non-https URLs", () => {
    const post = normalizeFxEmbedResponse(
      buildValidFxPayload({
        created_timestamp: undefined,
        replies: undefined,
        reposts: undefined,
        likes: undefined,
        views: undefined,
        media: undefined,
        author: {
          name: "Anon",
          screen_name: "anon",
          avatar_url: "http://insecure.example/avatar.jpg",
        },
      }),
      "1890000000000000123"
    );

    expect(post.createdAt).toBeNull();
    expect(post.author.verification).toBeNull();
    expect(post.author.avatarSrc).toBeNull();
    expect(post.metrics).toEqual({
      replies: null,
      reposts: null,
      likes: null,
      views: null,
    });
    expect(post.media).toBeNull();
  });

  it("rejects unsupported video, poll, and quote posts", () => {
    expect(() =>
      normalizeFxEmbedResponse(
        buildValidFxPayload({ media: { videos: [{ url: "https://video.twimg.com/1.mp4" }] } }),
        "1890000000000000123"
      )
    ).toThrowError(TweetRetrievalError);

    expect(() =>
      normalizeFxEmbedResponse(
        buildValidFxPayload({ poll: { choices: [] } }),
        "1890000000000000123"
      )
    ).toThrowError(/polls/i);

    expect(() =>
      normalizeFxEmbedResponse(
        buildValidFxPayload({ quote: { id: "999" } }),
        "1890000000000000123"
      )
    ).toThrowError(/Quoted/);
  });

  it("maps invalid or missing payloads to structured errors", () => {
    expect(() => normalizeFxEmbedResponse(null, "123")).toThrowError(
      TweetRetrievalError
    );
    expect(() =>
      normalizeFxEmbedResponse({ code: 404, message: "Not found" }, "123")
    ).toThrowError(/not found/i);
    expect(() =>
      normalizeFxEmbedResponse({ code: 401, message: "Private" }, "123")
    ).toThrowError(/protected/);
  });
});

describe("retrieveTweetPost and createBoundedPostCache", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const samplePost: TweetPost = {
    id: "20",
    url: "https://x.com/jack/status/20",
    author: { displayName: "jack", username: "jack", avatarSrc: null, verification: null },
    text: "just setting up my twttr",
    createdAt: "2006-03-21T20:50:14.000Z",
    metrics: { replies: 1, reposts: 2, likes: 3, views: null },
    media: null,
    source: { kind: "retrieved", provider: "fxembed" },
  };

  it("gates retrieval by default when disabled", async () => {
    const fetchPost = vi.fn();
    const provider: TweetRetrievalProvider = { id: "mock", fetchPost };

    await expect(
      retrieveTweetPost("https://x.com/jack/status/20", {
        provider,
        signal: new AbortController().signal,
        enabled: false,
      })
    ).rejects.toMatchObject({ code: "disabled" });
    expect(fetchPost).not.toHaveBeenCalled();
  });

  it("reads isTweetRetrievalEnabled based on env", () => {
    const originalEnv = process.env.NODE_ENV;
    const originalFlag = process.env.NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL;
    try {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL", "");
      expect(isTweetRetrievalEnabled()).toBe(false);

      vi.stubEnv("NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL", "true");
      expect(isTweetRetrievalEnabled()).toBe(true);
    } finally {
      vi.stubEnv("NODE_ENV", originalEnv ?? "test");
      vi.stubEnv("NEXT_PUBLIC_ENABLE_EXPERIMENTAL_TWEET_RETRIEVAL", originalFlag ?? "");
    }
  });

  it("caches retrieved posts with bounded eviction and TTL", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000);
    const cache = createBoundedPostCache(2, 5_000);
    const fetchPost = vi.fn(async (id: string) => ({ ...samplePost, id }));
    const provider: TweetRetrievalProvider = { id: "mock", fetchPost };
    const signal = new AbortController().signal;

    const first = await retrieveTweetPost("https://x.com/jack/status/20", {
      provider,
      signal,
      cache,
      enabled: true,
    });
    expect(first.fromCache).toBe(false);

    const second = await retrieveTweetPost("https://x.com/jack/status/20", {
      provider,
      signal,
      cache,
      enabled: true,
    });
    expect(second.fromCache).toBe(true);
    expect(fetchPost).toHaveBeenCalledTimes(1);

    await retrieveTweetPost("https://x.com/jack/status/21", {
      provider,
      signal,
      cache,
      enabled: true,
    });
    await retrieveTweetPost("https://x.com/jack/status/22", {
      provider,
      signal,
      cache,
      enabled: true,
    });
    expect(cache.size).toBe(2);
    expect(cache.get("20")).toBeNull();

    vi.advanceTimersByTime(6_000);
    expect(cache.get("21")).toBeNull();
  });

  it("propagates cancellation and converts timeouts to timeout error", async () => {
    const controller = new AbortController();
    const provider: TweetRetrievalProvider = {
      id: "mock",
      fetchPost: (_id, signal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(signal.reason));
        }),
    };

    const abortedPromise = retrieveTweetPost("https://x.com/jack/status/20", {
      provider,
      signal: controller.signal,
      enabled: true,
    });
    controller.abort(new DOMException("Aborted", "AbortError"));
    await expect(abortedPromise).rejects.toMatchObject({ name: "AbortError" });

    await expect(
      retrieveTweetPost("https://x.com/jack/status/20", {
        provider,
        signal: new AbortController().signal,
        timeoutMs: 10,
        enabled: true,
      })
    ).rejects.toMatchObject({ code: "timeout", retryable: true });
  });

  it("maps 429 rate-limit responses from FxEmbed to rate_limited error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 429 }))
    );
    const provider = createFxEmbedProvider();
    await expect(
      provider.fetchPost("20", new AbortController().signal)
    ).rejects.toMatchObject({ code: "rate_limited", retryable: true });
  });

  it("restricts external media URLs to HTTPS on allowed X/Twitter hosts", () => {
    expect(
      isAllowedMediaUrl("https://pbs.twimg.com/media/test.png", "http://localhost:3000")
    ).toEqual({
      allowed: true,
      external: true,
      href: "https://pbs.twimg.com/media/test.png",
    });

    expect(
      isAllowedMediaUrl("http://pbs.twimg.com/media/test.png", "http://localhost:3000").allowed
    ).toBe(false);
    expect(
      isAllowedMediaUrl("https://evil.example/test.png", "http://localhost:3000").allowed
    ).toBe(false);
    expect(
      isAllowedMediaUrl("/images/sample.png", "http://localhost:3000")
    ).toEqual({
      allowed: true,
      external: false,
      href: "http://localhost:3000/images/sample.png",
    });
  });
});
