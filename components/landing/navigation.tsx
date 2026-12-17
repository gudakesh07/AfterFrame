import Link from "next/link";
import styles from "./hero.module.css";
import { brand } from "../../lib/brand";
import { BrandMark } from "../brand-mark";

export function Navigation() {
  return (
    <header id="hero-navigation" className={`nav nav-centre ${styles.navBar}`}>
      <nav className={`wrap ${styles.nav}`} aria-label="Main navigation">
        <a className={`skip-link ${styles.skip}`} href="#hero-title">Skip to content</a>
        <Link className={styles.wordmark} href="/" aria-label={brand.name}>
          <BrandMark />
          {brand.wordmark}
        </Link>

        <div className={styles.navLinks}>
          <a data-landing-anchor href="#features">Features</a>
          <a data-landing-anchor href="#pricing">Pricing</a>
        </div>

        <a
          className={styles.social}
          href={brand.creatorUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Creator on X (opens in a new tab)"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M17.3 3h3.1l-6.8 7.8L21.6 21h-6.3l-4.9-6.4L4.8 21H1.7L9 12.6 1.3 3h6.5l4.4 5.9L17.3 3Zm-1.1 16.2h1.7L6.9 4.7H5.1l11.1 14.5Z" />
          </svg>
        </a>
      </nav>
    </header>
  );
}
