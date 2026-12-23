import type { Metadata } from "next";
import { ToolDiscovery } from "./tool-discovery";

export const metadata: Metadata = {
  alternates: { canonical: "/tools" },
  robots: { index: false, follow: true },
  title: "Image Studio · Afterframe",
  description: "Discover Afterframe’s creative tools for making share-ready images.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function ToolsPage() {
  return <ToolDiscovery />;
}
