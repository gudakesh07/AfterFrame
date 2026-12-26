import Image from "next/image";
import { Companion } from "../mascot-companion";
import { BorderBeam } from "../ui/border-beam";
import { EncryptedText } from "../ui/encrypted-text";
import { Button } from "../ui";
import { HeroSnow, TreeSnow } from "./hero-snow";
import { Navigation } from "./navigation";
import { Showcase } from "./showcase";
import styles from "./hero.module.css";

const HERO_BLUR_DATA_URL =
  "data:image/webp;base64,UklGRhABAABXRUJQVlA4IAQBAADwBQCdASoYAAwAPpE4l0eloyIhMAgAsBIJbACdMoRwN6A4wHiAVC0RFQsvkghaFFcKU3Mf4CBawAD+a7s8Q4xyE9kuvWWSZCJdU14ZtWtfaqZh0IGgXRI8AWMiY+rcCjHiA+tqSrVEqyy9gZY/1LxXcAaddovL8ewPxVI4zisimsM8SbP49EQ6h2eKmwi+1I3gFr+FObgr+ZfIzZoGkngrTm2Qfio9esxxa+H0blmf4ruRuExkjbVr7SDbgWzktloYe4dgsFrZ/peGL+TF9lqPF5lheDMGKsFCDFAwbR9Nr/in2f+P9u3rIM//NlIUQfGSCTz9PrchvKx5n3igvZXx8pgAAA==";

export function Hero() {
  return (
    <section className={`hero ${styles.hero}`} data-enter aria-labelledby="hero-title">
      <div className={styles.stage}>
        <div className={`hero__media ${styles.art}`} data-enter-media>
          <Image
            src="/images/cloudy-meadow.webp"
            alt=""
            fill
            unoptimized
            preload
            fetchPriority="high"
            placeholder="blur"
            blurDataURL={HERO_BLUR_DATA_URL}
            sizes="100vw"
          />
          <TreeSnow />
        </div>
        <HeroSnow />
        <Navigation />
        <div className={`wrap hero-text ${styles.content}`}>
          <h1 id="hero-title" tabIndex={-1}>
            Make the ordinary<br />look extraordinary.
          </h1>
          <p className={`hero__lead ${styles.description}`}>Beautiful screenshots, ready to share in seconds.</p>
          <div className={`btn-row ${styles.actions}`}>
            <BorderBeam
              size="md"
              colorVariant="colorful"
              strength={1}
              brightness={1.65}
              saturation={1.6}
              glowSize={1.35}
              theme="dark"
              borderRadius={9999}
              className={styles.ctaBeam}
              css={`
                [data-beam="{id}"] {
                  --beam-stroke-opacity: 2.4;
                  --beam-bloom-opacity: 1.6;
                }
                [data-beam="{id}"]::after,
                [data-beam="{id}"] [data-beam-bloom] {
                  padding: 3px;
                }
              `}
            >
              <Button className="btn" href="/tools">Open Studio</Button>
            </BorderBeam>
            <p><EncryptedText text="Free forever. No account required." /></p>
          </div>
        </div>
      </div>
      <div className={styles.preview}>
        <Showcase />
      </div>
      <Companion floating draggable={false} />
    </section>
  );
}
