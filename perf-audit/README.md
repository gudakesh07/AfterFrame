# Afterframe Performance Audit & Benchmarks

Executable Playwright + Chrome DevTools Protocol (CDP) benchmarks for verifying landing LCP/Core Web Vitals, Studio bundle deferral, and tool first-open latency on production builds.

## Environment
- Browser: `/usr/bin/chromium` (`158.0.8127.107`)
- Flags: `--no-sandbox --disable-gpu --disable-dev-shm-usage --enable-precise-memory-info`
- Environment: `XDG_CONFIG_HOME=/tmp XDG_CACHE_HOME=/tmp`
- Mobile throttling profile: Slow 4G (`1.6 Mbps` down, `750 kbps` up, `150 ms` RTT) + `4×` CPU slowdown via CDP.

## Reproduce Against Production Build
```bash
# 1. Build and start HEAD production server
node node_modules/next/dist/bin/next build
node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3104 &
SERVER_PID=$!

# 2. Run 5-iteration median benchmark suite
AFTERFRAME_HEAD_URL=http://127.0.0.1:3104 node perf-audit/benchmark.mjs > /tmp/afterframe-benchmark-results.json

# 3. Stop server
kill $SERVER_PID
```

To compare against a separate baseline checkout running on port `3103`, pass `AFTERFRAME_BASELINE_URL=http://127.0.0.1:3103`.
