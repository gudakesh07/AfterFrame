import type { Metadata } from "next";
import Script from "next/script";
import { Footer } from "../components/landing/details";
import { Features } from "../components/landing/features";
import { FinalCta } from "../components/landing/final-cta";
import { FloatingNavigation } from "../components/landing/floating-navigation";
import { Hero } from "../components/landing/hero";
import styles from "../components/landing/landing.module.css";
import { SponsorSection } from "../components/landing/sponsor-section";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  description: "Afterframe is a free screenshot styling project for creators. Preview the planned Studio workflow.",
  other: { "page-type": "software", "site-kind": "software" },
  openGraph: { images: [{ url: "/images/og-horizon.jpg", width: 1200, height: 675, alt: "Original geometric landscape with a blue sky" }] },
};

export default function HomePage() {
  return (
    <>
      <link rel="stylesheet" href="/assets/motion/motion.css" precedence="default" />
      <Script id="landing-motion" type="module">
        {`import "/assets/motion/motion.js"; import "/assets/moments/moments.js";`}
      </Script>
      <FloatingNavigation />
      <main id="top" className={styles.landing}>
        <Hero />
        <Features />
        <FinalCta />
        <SponsorSection />
      </main>
      <Footer />
    </>
  );
}
