export interface PostMedia {
  src: string;
  alt: string;
}

export interface TweetPost {
  id: string;
  url?: string | null;
  author: {
    displayName: string;
    username: string;
    avatarSrc?: string | null;
    verification?: { verified: boolean; type?: string | null } | null;
  };
  text: string;
  createdAt?: string | null;
  metrics?: {
    replies?: number | null;
    reposts?: number | null;
    likes?: number | null;
    views?: number | null;
  };
  media?: readonly PostMedia[] | null;
  source: { kind: "sample" | "manual" | "retrieved"; provider?: string };
}

export const SAMPLE_POST: TweetPost = {
  id: "afterframe-sample",
  author: {
    displayName: "Afterframe",
    username: "afterframe",
    avatarSrc: "/images/tweet-sample-avatar.svg",
  },
  text: "Good ideas deserve better frames.\n\nTurn your favorite posts into beautiful, share-ready images with Afterframe.",
  source: { kind: "sample" },
};

export function postAttribution(post: TweetPost): string {
  if (post.source.kind === "sample") return "Sample post";
  if (post.source.kind === "manual") return "Manual post";
  return "X post";
}

export function postMetadata(post: TweetPost, { showTimestamp = true, showMetrics = true } = {}): string[] {
  const date = showTimestamp && post.createdAt ? new Date(post.createdAt) : null;
  const timestamp = date && Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date)
    : null;
  const metrics = [
    ["Reply", "Replies", post.metrics?.replies],
    ["Repost", "Reposts", post.metrics?.reposts],
    ["Like", "Likes", post.metrics?.likes],
    ["View", "Views", post.metrics?.views],
  ] as const;
  const labels = (showMetrics ? metrics : []).flatMap(([singular, plural, value]) =>
    value == null ? [] : [`${new Intl.NumberFormat("en-US").format(value)} ${value === 1 ? singular : plural}`]
  );
  return timestamp ? [timestamp, ...labels] : labels;
}
