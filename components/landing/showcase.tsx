import Image from "next/image";
import { brand } from "../../lib/brand";
import styles from "./landing.module.css";

export function SampleScreenshot() {
  return (
    <Image
      src="/images/studio-sample.webp"
      width={640}
      height={350}
      sizes="(max-width: 64rem) 92vw, 640px"
      alt="Fictional terminal showing a completed field notes build"
    />
  );
}

export function StyledScreenshot() {
  return (
    <div className={styles.composition}>
      <div className={styles.sampleWindow}>
        <div className={styles.sampleTitle}>field-notes</div>
        <SampleScreenshot />
      </div>
    </div>
  );
}

export function Showcase() {
  return (
    <figure className={`ui app ${styles.showcase}`} aria-label="Afterframe Studio editor preview">
      <svg
        className={styles.snowCap}
        viewBox="0 0 1000 18"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="showcase-snow-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="65%" stopColor="#eef5fd" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#d7e6f6" stopOpacity="0.92" />
          </linearGradient>
        </defs>
        <path
          d="M 4 14 Q 18 7 38 9 Q 62 11 86 6 Q 112 2 140 7 Q 168 11 196 6 Q 226 1 258 6 Q 290 10 322 5 Q 354 1 388 6 Q 422 10 454 5 Q 486 1 518 6 Q 550 10 584 5 Q 618 1 650 6 Q 684 11 716 6 Q 748 2 782 7 Q 814 11 846 6 Q 878 2 910 7 Q 942 11 968 8 Q 986 6 996 14 L 996 16 L 4 16 Z"
          fill="url(#showcase-snow-grad)"
        />
      </svg>
      <div className={styles.editor} role="img" aria-label="Terminal screenshot with a macOS-style frame and slate background, next to Studio settings">
        <div className={styles.editorBar}>
          <span className={styles.windowDots} aria-hidden="true"><i /><i /><i /></span>
          <span>{brand.studio}</span>
          <span className={styles.previewLabel}>Studio preview</span>
        </div>
        <div className={styles.editorBody}>
          <div className={styles.viewport}>
            <StyledScreenshot />
          </div>
          <dl className={styles.inspector} aria-label="Example editor settings">
            <div><dt>Platform</dt><dd>Original / Auto</dd></div>
            <div><dt>Frame</dt><dd>macOS window</dd></div>
            <div><dt>Background</dt><dd><span className={styles.swatch} aria-hidden="true" /> Slate</dd></div>
            <div><dt>Spacing</dt><dd>32 px</dd></div>
          </dl>
        </div>
      </div>
    </figure>
  );
}
