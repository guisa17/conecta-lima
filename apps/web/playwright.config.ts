import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: { channel: "chrome" },
  workers: 1,
  webServer: {
    command: "pnpm exec vite preview --port 4173 --strictPort",
    url: "http://localhost:4173",
    reuseExistingServer: true,
  },
  timeout: 25000,
});
