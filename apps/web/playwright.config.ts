import { defineConfig } from "@playwright/test";
const port = 4188;
export default defineConfig({
  use: { channel: "chrome", baseURL: `http://localhost:${port}` },
  workers: 1,
  webServer: {
    command: `pnpm exec vite preview --port ${port} --strictPort --bypass-lock`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
  timeout: 25000,
});
