import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { StudioWorkspace } from "./workspace";

const description = "Frame, style, and export your screenshots on your device.";

export const metadata: Metadata = {
  alternates: { canonical: "/studio" },
  title: brand.studio,
  description,
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: {
    title: brand.studio,
    description,
    images: [{ url: "/images/hero-sunset.webp", width: 1536, height: 860, alt: "Afterframe’s sunset backdrop" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
