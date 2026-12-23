import { SAMPLE_POST, type TweetPost } from "./post-data";

export const LONG_POST: TweetPost = {
  ...SAMPLE_POST,
  id: "sample-long-post",
  author: { ...SAMPLE_POST.author, displayName: "Afterframe — Notes from the creative workspace" },
  text: [
    "A little progress every day adds up. ✨",
    "",
    "Start with the idea. Write it down, test it, and give it room to grow. Share what you learn with the people around you. 👩🏽‍💻",
    "",
    "Good tools should get out of your way. Every detail matters, from the frame around a screenshot to the way words flow across a page.",
    "",
    "Long links should wrap gracefully too: https://example.com/creative-workspace/an-extraordinarily-long-unbroken-path/for-a-post",
    "",
    "Keep making things worth sharing. #Creativity @afterframe",
  ].join("\n"),
  createdAt: "2026-01-01T00:00:00.000Z",
  metrics: { replies: 0, likes: 1, views: null },
};

export const MEDIA_POST: TweetPost = {
  ...SAMPLE_POST,
  id: "sample-local-media",
  text: "A few colors from the world around us.\n\nSample images from Afterframe's local artwork collection.",
  media: [
    { src: "/images/horizon-preview.webp", alt: "Geometric horizon landscape" },
    { src: "/images/forest-preview.webp", alt: "Warm geometric woodland landscape" },
  ],
};

export const LOCAL_SAMPLES = [
  { label: "Original sample", post: SAMPLE_POST },
  { label: "Long post", post: LONG_POST },
  { label: "With media", post: MEDIA_POST },
] as const;
