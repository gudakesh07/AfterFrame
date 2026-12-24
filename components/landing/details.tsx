import Image from "next/image";
import Link from "next/link";
import { brand } from "../../lib/brand";
import styles from "./landing.module.css";

const FOOTER_LINKS = [
  { href: "#features", label: "Features", anchor: true },
  { href: "#pricing", label: "Pricing", anchor: true },
  { href: "#support", label: "Support", anchor: true },
] as const;

export function Footer() {
  return (
    <footer className={`${styles.landing} ${styles.footerWrap}`}>
      <div className="wrap">
        <div className={styles.footer}>
          <div className={styles.footerTop}>
            <Link className={styles.footerBrand} href="/" aria-label={brand.name}>
              {brand.wordmark}
            </Link>
            <div className={styles.footerSocials}>
              <a
                className={styles.footerIconLink}
                href={brand.creatorUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Gudakesh on X (opens in a new tab)"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.3 3h3.1l-6.8 7.8L21.6 21h-6.3l-4.9-6.4L4.8 21H1.7L9 12.6 1.3 3h6.5l4.4 5.9L17.3 3Zm-1.1 16.2h1.7L6.9 4.7H5.1l11.1 14.5Z" />
                </svg>
              </a>
              <a
                className={styles.footerIconLink}
                href={brand.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Gudakesh on GitHub (opens in a new tab)"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.19-3.37-1.19-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.35 1.09 2.92.83.09-.65.35-1.09.64-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.84c.85 0 1.71.11 2.51.34 1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
                </svg>
              </a>
            </div>
          </div>

          <nav className={styles.footerNav} aria-label="Footer navigation">
            {FOOTER_LINKS.map((item) => (
              <a key={item.href} href={item.href} data-landing-anchor={item.anchor || undefined}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className={styles.footerBottom}>
            <p>© 2026 {brand.name}. Images stay on your device.</p>
            <p className={styles.footerCredit}>
              <span>Built with</span>
              <svg className={styles.footerHeart} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 14.2s-5.4-3.35-6.6-6.9C.65 5.05 2.05 2.75 4.45 2.5c1.45-.15 2.75.6 3.55 1.7.8-1.1 2.1-1.85 3.55-1.7 2.4.25 3.8 2.55 3.05 4.8C13.4 10.85 8 14.2 8 14.2Z" />
              </svg>
              <span>by</span>
              <a
                className={styles.footerCreatorLink}
                href={brand.creatorUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Image
                  src="/images/creator-avatar.webp"
                  width={22}
                  height={22}
                  sizes="22px"
                  loading="lazy"
                  alt=""
                  className={styles.footerAvatar}
                />
                <span className={styles.footerCreatorName}>ʙᴀʙᴀʏᴀɢᴀ</span>
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
