import { defineConfig } from "@playwright/test";
declare const process: { env: Record<string, string | undefined> };
// BASE_PATH serves the build below a folder, as GitHub Pages does.
// SITE_URL checks a published copy instead of the local build.
const { BASE_PATH: base = "/", SITE_URL: site } = process.env;
const port = 4188;
const local = `http://localhost:${port}${base}`;
export default defineConfig({
  use: { channel: "chrome", baseURL: site ?? local },
  fullyParallel: true,
  workers: 2,
  webServer: site
    ? undefined
    : {
        command: `pnpm exec vite preview --base ${base} --port ${port} --strictPort --bypass-lock`,
        url: local,
        reuseExistingServer: false,
      },
  timeout: 25000,
});
