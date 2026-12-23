import { chromium } from "../node_modules/@playwright/test/index.mjs";

const CHROMIUM = process.env.AFTERFRAME_CHROMIUM_PATH || "/usr/bin/chromium";
const BASELINE_URL = process.env.AFTERFRAME_BASELINE_URL || "";
const HEAD_URL = process.env.AFTERFRAME_HEAD_URL || "http://127.0.0.1:3104";

function median(arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round(((s[m - 1] + s[m]) / 2) * 100) / 100;
}

function summarizeRuns(runs) {
  const keys = Object.keys(runs[0]);
  const out = {};
  for (const k of keys) {
    const vals = runs.map((r) => r[k]).filter((v) => typeof v === "number");
    if (vals.length) {
      out[k] = { median: median(vals), min: Math.min(...vals), max: Math.max(...vals) };
    } else {
      out[k] = runs[0][k];
    }
  }
  return out;
}

async function launchBrowser() {
  return chromium.launch({
    executablePath: CHROMIUM,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--enable-precise-memory-info"],
    env: { ...process.env, XDG_CONFIG_HOME: "/tmp", XDG_CACHE_HOME: "/tmp" },
  });
}

async function measureLandingRun(browser, baseUrl, { width, height, throttle = false }) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (throttle) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
      latency: 150,
    });
  }

  await page.addInitScript(() => {
    window.__perf = { lcp: 0, lcpTag: "", lcpUrl: "", cls: 0, longTasks: [] };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__perf.lcp = e.startTime;
          window.__perf.lcpTag = e.element?.tagName || "";
          window.__perf.lcpUrl = e.url || "";
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__perf.cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__perf.longTasks.push({ start: e.startTime, dur: e.duration });
      }).observe({ type: "longtask", buffered: true });
    } catch {}
  });

  const stats = { reqs: 0, jsBytes: 0, cssBytes: 0, imgBytes: 0, fontBytes: 0, totalBytes: 0 };
  page.on("response", async (res) => {
    const url = res.url();
    if (url.includes("_vercel/insights")) return;
    stats.reqs++;
    try {
      const headers = res.headers();
      const ct = headers["content-type"] || "";
      const cl = Number(headers["content-length"] || 0);
      const len = cl || (await res.body().catch(() => Buffer.alloc(0))).length;
      stats.totalBytes += len;
      if (ct.includes("javascript") || url.endsWith(".js")) stats.jsBytes += len;
      else if (ct.includes("css") || url.endsWith(".css")) stats.cssBytes += len;
      else if (ct.startsWith("image/") || url.includes("/_next/image")) stats.imgBytes += len;
      else if (ct.includes("font") || url.endsWith(".woff2")) stats.fontBytes += len;
    } catch {}
  });

  await page.goto(baseUrl + "/", { waitUntil: "load" });
  await page.waitForTimeout(800);

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcpEntry = performance.getEntriesByName("first-contentful-paint")[0];
    const fcp = fcpEntry ? fcpEntry.startTime : 0;
    const tbt = (window.__perf.longTasks || [])
      .filter((t) => t.start >= fcp)
      .reduce((acc, t) => acc + Math.max(0, t.dur - 50), 0);
    const lcpRes = window.__perf.lcpUrl
      ? performance.getEntriesByName(window.__perf.lcpUrl).find((r) => r.entryType === "resource")
      : null;
    return {
      ttfbMs: Math.round((nav.responseStart - nav.requestStart) * 10) / 10,
      fcpMs: Math.round(fcp * 10) / 10,
      lcpMs: Math.round(window.__perf.lcp * 10) / 10,
      lcpTag: window.__perf.lcpTag,
      lcpUrl: window.__perf.lcpUrl.replace(location.origin, ""),
      lcpResourceDurationMs: lcpRes ? Math.round(lcpRes.duration * 10) / 10 : 0,
      cls: Math.round(window.__perf.cls * 10000) / 10000,
      tbtMs: Math.round(tbt * 10) / 10,
      loadMs: Math.round(nav.loadEventEnd * 10) / 10,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    };
  });

  await context.close();
  return { ...metrics, ...stats };
}

async function measureStudioFlow(browser, baseUrl, { width, height }) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

  const phases = { initial: [], sample: [], crop: [], exportDlg: [] };
  let phase = "initial";
  page.on("response", async (res) => {
    const url = res.url();
    if (url.includes("_vercel/insights")) return;
    const ct = res.headers()["content-type"] || "";
    const cl = Number(res.headers()["content-length"] || 0);
    const len = cl || (await res.body().catch(() => Buffer.alloc(0))).length;
    phases[phase].push({ url: url.replace(baseUrl, ""), ct, len });
  });

  const t0 = performance.now();
  await page.goto(baseUrl + "/studio", { waitUntil: "networkidle" });
  const emptyLoadMs = Math.round(performance.now() - t0);

  phase = "sample";
  const tSample = performance.now();
  await page.getByRole("button", { name: "Try a sample" }).click();
  await page.getByTestId("studio-render-canvas").waitFor({ state: "visible" });
  const sampleToPreviewMs = Math.round(performance.now() - tSample);
  // Allow idle preloading window after first preview renders
  await page.waitForTimeout(450);

  // First-open Crop
  phase = "crop";
  const cropBtn = page.getByRole("button", { name: "Crop image" });
  if (!(await cropBtn.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "More", exact: true }).click();
  }
  const tCrop1 = performance.now();
  await page.getByRole("button", { name: "Crop image" }).click();
  await page.locator(".ReactCrop").waitFor({ state: "visible" });
  const firstCropOpenMs = Math.round(performance.now() - tCrop1);

  await page.getByRole("button", { name: "Cancel" }).click();

  // Subsequent-open Crop
  if (!(await cropBtn.isVisible().catch(() => false))) {
    await page.getByRole("button", { name: "More", exact: true }).click();
  }
  const tCrop2 = performance.now();
  await page.getByRole("button", { name: "Crop image" }).click();
  await page.locator(".ReactCrop").waitFor({ state: "visible" });
  const secondCropOpenMs = Math.round(performance.now() - tCrop2);
  await page.getByRole("button", { name: "Cancel" }).click();

  // First-open Export
  phase = "exportDlg";
  const tExp1 = performance.now();
  await page.getByRole("button", { name: /Export/ }).click();
  await page.getByRole("heading", { name: "Export image" }).waitFor({ state: "visible" });
  const firstExportOpenMs = Math.round(performance.now() - tExp1);
  await page.getByRole("button", { name: "Close export dialog" }).click();

  // Subsequent-open Export
  const tExp2 = performance.now();
  await page.getByRole("button", { name: /Export/ }).click();
  await page.getByRole("heading", { name: "Export image" }).waitFor({ state: "visible" });
  const secondExportOpenMs = Math.round(performance.now() - tExp2);

  const sumJs = (arr) => arr.filter((r) => r.ct.includes("javascript") || r.url.endsWith(".js")).reduce((a, b) => a + b.len, 0);

  await context.close();
  return {
    emptyLoadMs,
    sampleToPreviewMs,
    firstCropOpenMs,
    secondCropOpenMs,
    firstExportOpenMs,
    secondExportOpenMs,
    initialJsBytes: sumJs(phases.initial),
    sampleJsBytes: sumJs(phases.sample),
    cropJsBytesOnClick: sumJs(phases.crop),
    exportJsBytesOnClick: sumJs(phases.exportDlg),
  };
}

const browser = await launchBrowser();
const targets = [["head", HEAD_URL]];
if (BASELINE_URL) targets.unshift(["baseline", BASELINE_URL]);

const output = { chromium: browser.version(), measuredAt: new Date().toISOString(), targets: {} };

for (const [label, url] of targets) {
  const landing = {};
  for (const prof of [
    { name: "desktop_1440x900_cold", width: 1440, height: 900, throttle: false, n: 5 },
    { name: "mobile_390x844_throttled", width: 390, height: 844, throttle: true, n: 5 },
  ]) {
    const runs = [];
    for (let i = 0; i < prof.n; i++) runs.push(await measureLandingRun(browser, url, prof));
    landing[prof.name] = summarizeRuns(runs);
  }

  const studio = {};
  for (const vp of [
    { name: "desktop_1440x900", width: 1440, height: 900 },
    { name: "mobile_390x844", width: 390, height: 844 },
  ]) {
    const runs = [];
    for (let i = 0; i < 5; i++) runs.push(await measureStudioFlow(browser, url, vp));
    studio[vp.name] = summarizeRuns(runs);
  }

  output.targets[label] = { landing, studio };
}

await browser.close();
console.log(JSON.stringify(output, null, 2));
