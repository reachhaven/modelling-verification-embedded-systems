import { defineConfig } from "@playwright/test";

const origin = "http://127.0.0.1:4352/modelling-verification-embedded-systems/";

export default defineConfig({
  testDir: "./test/browser",
  use: { baseURL: origin, browserName: "chromium" },
  webServer: {
    command: "npm exec -- astro preview --host 127.0.0.1 --port 4352",
    url: origin,
    timeout: 120_000,
  },
});
