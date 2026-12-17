import { defineConfig } from "@playwright/test";

const port = 3100;
const existingURL = process.env.AFTERFRAME_TEST_URL;
const baseURL = existingURL ?? `http://127.0.0.1:${port}`;
const executablePath = process.env.AFTERFRAME_CHROMIUM_PATH;

export default defineConfig({
  testDir: "tests/browser",
  use: {
    baseURL,
    colorScheme: "dark",
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: existingURL ? undefined : {
    command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    timeout: 60_000,
  },
});
