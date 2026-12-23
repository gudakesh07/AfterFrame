const ALLOWED_POST_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "twitter.com",
  "www.twitter.com",
  "mobile.twitter.com",
]);

const STATUS_PATH_RE = /^\/(?:[A-Za-z0-9_]{1,15}|i)\/status(?:es)?\/([0-9]{1,25})(?:\/.*)?$/;

export type ParsedTweetUrl =
  | { ok: true; postId: string; normalizedUrl: string }
  | { ok: false; reason: string };

export function parseTweetPostUrl(raw: string): ParsedTweetUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: "Paste a public X or Twitter post URL." };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Enter a valid URL starting with https://." };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, reason: "Only http(s) X or Twitter post URLs are supported." };
  }

  const host = url.hostname.toLowerCase();
  if (!ALLOWED_POST_HOSTS.has(host)) {
    return { ok: false, reason: "Only public x.com and twitter.com post URLs are supported." };
  }

  const match = STATUS_PATH_RE.exec(url.pathname);
  if (!match) {
    return { ok: false, reason: "URL must point to a specific post (/username/status/id)." };
  }

  const postId = match[1];
  if (!/^[0-9]{1,25}$/.test(postId) || /^0+$/.test(postId)) {
    return { ok: false, reason: "Post ID is missing or invalid." };
  }

  return {
    ok: true,
    postId,
    normalizedUrl: `https://x.com/i/status/${postId}`,
  };
}
