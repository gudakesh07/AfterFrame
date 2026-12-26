"use client";

import { Companion, reactMascot } from "../../../components/mascot-companion";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "../../../components/brand-mark";
import { Button } from "../../../components/ui";
import { brand } from "../../../lib/brand";
import { getStudioTheme, studioThemeRoot } from "../../../lib/theme";
import { ThemeToggle } from "../../studio/theme-toggle";
import studioStyles from "../../studio/workspace.module.css";
import { createTweetEditorState } from "./editor-state";
import { getPreviewScale, type Dimensions } from "./card-layout";
import { createLocalImageCache, decodeTweetAssets } from "./media";
import { postAttribution, postMetadata } from "./post-data";
import { loadTweetFonts, renderTweetComposition } from "./renderer";
import styles from "./workspace.module.css";
import { CustomizationDock, SecondarySettingsMenu } from "./customization-dock";
import type { TweetExportSnapshot } from "./export-utils";
import { createFxEmbedProvider } from "./fxembed-provider";
import {
  createBoundedPostCache,
  isTweetRetrievalEnabled,
  retrieveTweetPost,
  TweetRetrievalError,
} from "./retrieval-provider";
import { LOCAL_SAMPLES } from "./sample-posts";
import { parseTweetPostUrl } from "./url-parser";

const loadTweetExportDialog = () => import("./export-dialog").then((m) => m.TweetExportDialog);
let tweetExportPreload: Promise<unknown> | null = null;
function preloadTweetExport() {
  if (!tweetExportPreload) tweetExportPreload = loadTweetExportDialog().catch(() => { tweetExportPreload = null; });
}

const TweetExportDialog = dynamic(loadTweetExportDialog, { ssr: false });

const downloadPath = "M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4";

function initializeTheme(node: HTMLDivElement | null) {
  if (node) node.dataset.theme = getStudioTheme();
}

export function TweetWorkspace() {
  const [editor, setEditor] = useState(createTweetEditorState);
  const { post, composition, urlInput } = editor;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const previewAreaRef = useRef<HTMLDivElement>(null);
  const dimensionsRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState<Dimensions | null>(null);
  const [available, setAvailable] = useState<Dimensions>({ width: 864, height: 480 });
  const [renderError, setRenderError] = useState("");
  const cacheRef = useRef<ReturnType<typeof createLocalImageCache> | null>(null);
  const [renderedBackground, setRenderedBackground] = useState("");
  const [renderScale, setRenderScale] = useState(1);
  const [deviceScale, setDeviceScale] = useState(1);
  const [exportSnapshot, setExportSnapshot] = useState<TweetExportSnapshot | null>(null);
  const resolvedArtworkRef = useRef<{ url: string; image: HTMLImageElement } | null>(null);

  const retrievalEnabled = isTweetRetrievalEnabled();
  const [retrievalState, setRetrievalState] = useState<
    "idle" | "validating" | "loading" | "decoding" | "ready" | "error"
  >("idle");
  const [retrievalError, setRetrievalError] = useState("");
  const [retrievalRetryable, setRetrievalRetryable] = useState(false);
  const retrievalAbortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const postCacheRef = useRef<ReturnType<typeof createBoundedPostCache> | null>(null);
  const providerRef = useRef<ReturnType<typeof createFxEmbedProvider> | null>(null);

  useEffect(() => {
    let resolution: MediaQueryList;
    const update = () => {
      const ratio = window.devicePixelRatio || 1;
      setDeviceScale(Math.max(1, ratio));
      if (resolution?.matches) return;
      resolution?.removeEventListener("change", update);
      resolution = window.matchMedia(`(resolution: ${ratio}dppx)`);
      resolution.addEventListener("change", update);
    };
    update();
    window.addEventListener("resize", update);
    return () => {
      resolution.removeEventListener("change", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const cache = createLocalImageCache();
    cacheRef.current = cache;
    postCacheRef.current = createBoundedPostCache();
    providerRef.current = createFxEmbedProvider();
    const canvas = canvasRef.current;
    return () => {
      retrievalAbortRef.current?.abort();
      postCacheRef.current?.clear();
      cache.dispose();
      cacheRef.current = null;
      if (canvas) { canvas.width = 0; canvas.height = 0; }
    };
  }, []);

  async function handleRetrievePost(rawUrl = urlInput) {
    if (!retrievalEnabled) return;
    retrievalAbortRef.current?.abort();
    const controller = new AbortController();
    retrievalAbortRef.current = controller;
    const seq = ++requestSeqRef.current;

    setRetrievalState("validating");
    setRetrievalError("");
    setRetrievalRetryable(false);

    const parsed = parseTweetPostUrl(rawUrl);
    if (!parsed.ok) {
      setRetrievalState("error");
      setRetrievalError(parsed.reason);
      return;
    }

    try {
      setRetrievalState("loading");
      const provider = providerRef.current ?? createFxEmbedProvider();
      const { post: nextPost } = await retrieveTweetPost(rawUrl, {
        provider,
        signal: controller.signal,
        cache: postCacheRef.current ?? undefined,
        enabled: retrievalEnabled,
      });
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      setRetrievalState("decoding");
      const cache = cacheRef.current!;
      const [assets] = await Promise.all([
        decodeTweetAssets(nextPost, controller.signal, cache.load),
        loadTweetFonts(),
      ]);
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;

      preparedPostRef.current = nextPost;
      setPrepared({ post: nextPost, assets });
      reactMascot("excited", { message: "Yayyy! Post ready!" });
      setEditor(previous => ({ ...previous, post: nextPost }));
      setRetrievalState("ready");
    } catch (error) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      if (error instanceof TweetRetrievalError) {
        setRetrievalState("error");
        setRetrievalError(error.message);
        setRetrievalRetryable(error.retryable);
      } else {
        setRetrievalState("error");
        setRetrievalError("Could not load this post. Try again.");
        setRetrievalRetryable(true);
      }
    }
  }

  const [prepared, setPrepared] = useState<{
    post: typeof post;
    assets: Awaited<ReturnType<typeof decodeTweetAssets>>;
  } | null>(null);
  const preparedPostRef = useRef<typeof post | null>(null);
  useEffect(() => {
    if (preparedPostRef.current === post) return;
    const controller = new AbortController();
    const cache = cacheRef.current!;
    void Promise.all([decodeTweetAssets(post, controller.signal, cache.load), loadTweetFonts()])
      .then(([assets]) => {
        if (!controller.signal.aborted) {
          preparedPostRef.current = post;
          setPrepared({ post, assets });
        }
      })
      .catch(() => { if (!controller.signal.aborted) setRenderError("The sample preview could not be rendered. Reload to try again."); });
    return () => controller.abort();
  }, [post]);

  useEffect(() => {
    const stage = stageRef.current;
    const area = previewAreaRef.current;
    const caption = dimensionsRef.current;
    if (!stage || !area || !caption) return;
    const observer = new ResizeObserver(() => {
      const padding = getComputedStyle(stage);
      const gap = Number.parseFloat(getComputedStyle(area).rowGap);
      setAvailable({
        width: Math.max(1, area.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight)),
        height: Math.max(1, area.clientHeight - caption.offsetHeight - gap - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom)),
      });
    });
    observer.observe(area);
    observer.observe(caption);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const cache = cacheRef.current;
    if (!canvas || !cache || prepared?.post !== post) return;
    let cancelled = false;
    let frame = 0;
    const prepare = async () => {
      try {
        const image = composition.background.type === "artwork"
          ? await cache.load(composition.background.imageUrl) : null;
        if (cancelled) return;
        resolvedArtworkRef.current = image ? { url: composition.background.imageUrl, image } : null;
        frame = requestAnimationFrame(() => {
          try {
            const result = renderTweetComposition(canvas, post, {
              ...composition, background: { ...composition.background, image },
            }, prepared.assets, { scale: deviceScale, maxSide: Math.min(3600, 1800 * deviceScale) });
            setDimensions({ width: result.width, height: result.height });
            setRenderedBackground(composition.background.type);
            setRenderScale(result.rasterScale);
            setRenderError(
              prepared.assets.failed && composition.showMedia
                ? post.source.kind === "retrieved"
                  ? "Some post media could not be loaded."
                  : "Some sample media could not be loaded."
                : "",
            );
          } catch {
            setRenderError("The sample preview could not be rendered. Reload to try again.");
          }
        });
      } catch {
        if (!cancelled) setRenderError("The selected background could not be loaded.");
      }
    };
    void prepare();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [post, composition, prepared, deviceScale]);

  const scale = dimensions ? getPreviewScale(dimensions, available, composition.ratio === "auto" && dimensions.height >= dimensions.width * 0.8) : 0;
  const smallText = composition.ratio !== "auto" && scale * 25 < 12;
  return (
    <div id={studioThemeRoot} className={`${studioStyles.workspace} ${styles.root}`} ref={initializeTheme} suppressHydrationWarning>
      <a href="#tweet-canvas" className={studioStyles.skipLink}>Skip to preview</a>
      <header className={`${studioStyles.toolbar} ${styles.toolbar}`}>
        <nav className={styles.identity} aria-label="Tweet Studio navigation">
          <Link href="/" prefetch={false} className={studioStyles.wordmark} aria-label="Back to Afterframe">
            <BrandMark /><span>{brand.wordmark}</span>
          </Link>
          <span className={studioStyles.identityDivider} aria-hidden="true">/</span>
          <Link href="/tools" prefetch={false} className={studioStyles.toolsLink} aria-label="Back to Image Studio">Tools</Link>
          <span className={studioStyles.identityDivider} aria-hidden="true">/</span>
          <h1>Tweet Studio</h1>
        </nav>
        <div className={`${studioStyles.actions} ${styles.actions}`}>
          <ThemeToggle />
          <SecondarySettingsMenu
            settings={composition}
            postId={post.id}
            onChange={(next) => {
              reactMascot("working", { thought: next.ratio !== composition.ratio ? "output" : "text" });
              setEditor((previous) => ({ ...previous, composition: next }));
            }}
            onSelectSample={(sampleId) => {
              const sample = LOCAL_SAMPLES.find((item) => item.post.id === sampleId);
              if (sample) {
                reactMascot("working", { thought: "quotes" });
                setEditor((previous) => ({ ...previous, post: sample.post }));
              }
            }}
          />
          <Button
            className={studioStyles.export}
            disabled={!dimensions || prepared?.post !== post}
            aria-haspopup="dialog"
            title={dimensions ? "Export image" : "Preparing preview…"}
            onPointerEnter={preloadTweetExport}
            onFocus={preloadTweetExport}
            onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
              if (!dimensions || !prepared || prepared.post !== post) return;
              event.currentTarget.focus();
              const cachedArtwork =
                composition.background.type === "artwork" &&
                resolvedArtworkRef.current?.url === composition.background.imageUrl
                  ? resolvedArtworkRef.current.image
                  : null;
              reactMascot("happy");
              setExportSnapshot({
                post,
                settings: {
                  ...composition,
                  background: { ...composition.background, image: cachedArtwork },
                },
                assets: prepared.assets,
                logicalDimensions: dimensions,
              });
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={downloadPath} />
            </svg>
            Export
          </Button>
        </div>
      </header>
      <main className={styles.main}>
        <div className={styles.inputArea}>
          <form
            className={styles.urlGroup}
            onSubmit={(event) => {
              event.preventDefault();
              void handleRetrievePost();
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2" /></svg>
            <input
              type="url"
              aria-label="X post URL"
              aria-describedby="retrieval-status"
              placeholder="Paste a link to an X post..."
              value={urlInput}
              onChange={(event) => {
                const next = event.target.value;
                setEditor(previous => ({ ...previous, urlInput: next }));
                if (retrievalState === "error") {
                  setRetrievalState("idle");
                  setRetrievalError("");
                }
              }}
            />
            <Button
              type="submit"
              className={styles.load}
              disabled={
                !retrievalEnabled ||
                !urlInput.trim() ||
                retrievalState === "validating" ||
                retrievalState === "loading" ||
                retrievalState === "decoding"
              }
              aria-describedby="retrieval-status"
            >
              {retrievalState === "loading"
                ? "Loading…"
                : retrievalState === "decoding"
                  ? "Preparing…"
                  : "Load post"}
            </Button>
          </form>
          {retrievalError ? (
            <p id="retrieval-status" role="alert" className={styles.error}>
              {retrievalError}{" "}
              {retrievalRetryable && (
                <button
                  type="button"
                  className={styles.inlineAction}
                  onClick={() => void handleRetrievePost()}
                >
                  Retry
                </button>
              )}
            </p>
          ) : (
            <p id="retrieval-status" role="status" className={styles.status}>
              {retrievalState === "loading"
                ? "Retrieving post from FxEmbed…"
                : retrievalState === "decoding"
                  ? "Decoding post media…"
                  : retrievalEnabled
                    ? "Experimental local retrieval active (sends post ID to api.fxtwitter.com)."
                    : "Showing a local sample. Loading X posts is currently unavailable."}
            </p>
          )}
        </div>
        <div ref={previewAreaRef} className={styles.previewArea}>
          <div id="tweet-canvas" ref={stageRef} className={styles.stage} tabIndex={0} aria-label="Composition preview">
            <figure className={styles.preview} style={dimensions && scale ? { width: dimensions.width * scale } : undefined}>
              <canvas style={dimensions ? { aspectRatio: `${dimensions.width} / ${dimensions.height}` } : undefined} className={renderedBackground === "transparent" ? styles.checker : undefined} ref={canvasRef} data-testid="tweet-render-canvas" aria-hidden="true" hidden={!dimensions} />
              {!dimensions && !renderError && <p role="status" className={styles.status}>Preparing sample preview…</p>}
              {renderError && (
                <p role="alert" className={styles.error}>
                  {renderError}{" "}
                  {prepared?.assets.failed && composition.showMedia && (
                    <button
                      type="button"
                      className={styles.inlineAction}
                      onClick={() =>
                        setEditor((previous) => ({
                          ...previous,
                          composition: { ...previous.composition, showMedia: false },
                        }))
                      }
                    >
                      Continue without media
                    </button>
                  )}
                </p>
              )}
              <article className="sr-only" aria-label={`${postAttribution(post)} content`}>
                <h2>{post.author.displayName}</h2>
                <p>@{post.author.username} · {postAttribution(post)}</p>
                <p>{post.text}</p>
                {composition.showMedia && post.media?.map((image, index) => <p key={index}>{image.alt}</p>)}
                {postMetadata(post, composition).length > 0 && <p>{postMetadata(post, composition).join(" · ")}</p>}
              </article>
            </figure>
          </div>
          <div ref={dimensionsRef} data-testid="tweet-composition-dimensions" className={styles.dimensions}>
            {dimensions && <>{dimensions.width} × {dimensions.height} px{renderScale < 0.999 && " · scaled preview"}{smallText && <p>Text may appear small at this ratio. Choose Auto for a larger preview.</p>}{!composition.showMedia && !!post.media?.length && <p>Media hidden · partial representation of the post.</p>}</>}
          </div>
        </div>
        <div className={styles.controls}>
          <CustomizationDock settings={composition} onChange={next => {
            reactMascot("working", { thought: next.background !== composition.background ? "background" : "tweet" });
            setEditor(previous => ({ ...previous, composition: next }));
          }} />
        </div>
      </main>
      <Companion />
      {exportSnapshot && (
        <TweetExportDialog
          snapshot={exportSnapshot}
          loadArtwork={(src) => cacheRef.current!.load(src)}
          onClose={() => setExportSnapshot(null)}
        />
      )}
    </div>
  );
}
