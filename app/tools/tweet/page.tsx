import type { Metadata } from "next";
import { TweetWorkspace } from "./workspace";

export const metadata: Metadata = {
  alternates: { canonical: "/tools/tweet" },
  robots: { index: false, follow: true },
  title: "Tweet Studio · Afterframe",
  description: "Preview share-ready post images in Tweet Studio.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function TweetStudioPage() {
  return <TweetWorkspace />;
}
