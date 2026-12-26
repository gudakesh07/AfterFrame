"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { Companion } from "../../components/mascot-companion";
import { BrandMark } from "../../components/brand-mark";
import { Button, IconButton } from "../../components/ui";
import { brand } from "../../lib/brand";
import { getStudioTheme, studioThemeRoot } from "../../lib/theme";
import { ThemeToggle } from "../studio/theme-toggle";
import studioStyles from "../studio/workspace.module.css";
import styles from "./tools.module.css";

const tools = [
  {
    id: "screenshot",
    title: "Screenshot Studio",
    description: "Transform ordinary screenshots into beautifully framed, share-ready visuals.",
    keywords: "image editor background frame crop",
    href: "/studio",
    action: "Open Screenshot Studio",
    image: "/images/screenshot-studio-preview.webp",
    alt: "Illustration of a framed terminal sample over a cloudy meadow",
    width: 832,
    height: 578,
    featured: true,
  },
  {
    id: "tweet",
    title: "Tweet Studio",
    description: "Turn an X post into a beautiful, share-ready image.",
    keywords: "twitter post social media",
    href: null,
    action: "Coming soon",
    image: "/images/tweet-studio-preview.webp",
    alt: "Sample Afterframe post card on a soft sage gradient",
    width: 832,
    height: 420,
    featured: false,
  },
] as const;

function initializeTheme(node: HTMLDivElement | null) {
  if (node) node.dataset.theme = getStudioTheme();
}

export function ToolDiscovery() {
  const [query, setQuery] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  function clearSearch() {
    setQuery("");
    searchInput.current?.focus();
  }
  const search = query.trim().toLowerCase();
  const matches = tools.filter((tool) =>
    `${tool.title} ${tool.description} ${tool.keywords}`.toLowerCase().includes(search)
  );

  return (
    <div
      id={studioThemeRoot}
      className={`${studioStyles.workspace} ${styles.root}`}
      ref={initializeTheme}
      suppressHydrationWarning
    >
      <a className={studioStyles.skipLink} href="#tools-content">Skip to tools</a>
      <header className={styles.header}>
        <nav className={`${studioStyles.toolbar} ${styles.navigation}`} aria-label="Image Studio navigation">
          <div className={studioStyles.identity}>
            <Link href="/" className={studioStyles.wordmark} aria-label="Back to Afterframe" prefetch={false}>
              <BrandMark />
              <span>{brand.wordmark}</span>
            </Link>
            <span className={studioStyles.identityDivider} aria-hidden="true">/</span>
            <span className={studioStyles.identityLabel}>Image Studio</span>
          </div>
          <ThemeToggle />
        </nav>
      </header>

      <main id="tools-content" className={styles.content} tabIndex={-1}>
        <div className={styles.intro}>
          <h1>What are we creating today?</h1>
          <p>A collection of creative tools to make your visuals worth sharing.</p>
          <div className={styles.search} role="search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" />
            </svg>
            <input
              ref={searchInput}
              type="search"
              aria-label="Find a creative tool"
              placeholder="Find a creative tool..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <IconButton label="Clear search" className={styles.clear} onClick={clearSearch}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </IconButton>
            )}
          </div>
        </div>

        <p className="sr-only" role="status">{matches.length} {matches.length === 1 ? "tool" : "tools"} found.</p>
        <section className={styles.grid} aria-label="Creative tools">
          {matches.map((tool) => (
            <article key={tool.id} className={styles.card} data-featured={tool.featured}>
              <div className={styles.info}>
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
                {tool.href ? (
                  <Button href={tool.href} prefetch={false} className={styles.action}>
                    {tool.action}
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6" /></svg>
                  </Button>
                ) : (
                  <Button disabled className={styles.action}>{tool.action}</Button>
                )}
              </div>
              <div className={styles.artwork}>
                <Image src={tool.image} alt={tool.alt} width={tool.width} height={tool.height} unoptimized loading={tool.featured ? "eager" : "lazy"} />
              </div>
            </article>
          ))}
          {matches.length === 0 && (
            <div className={styles.empty}>
              <h2>No tools found</h2>
              <p>Try searching for a different name or keyword.</p>
              <Button className={styles.action} onClick={clearSearch}>Show all tools</Button>
            </div>
          )}
        </section>
      </main>
      <Companion floating />
    </div>
  );
}
