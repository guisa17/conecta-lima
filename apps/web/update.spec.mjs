import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { test, expect } from "@playwright/test";

const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};
// Serves the build and renames its version, as a new release would.
async function serve() {
  const site = { suffix: "" };
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const file = pathname === "/" ? "/index.html" : pathname;
    try {
      let body = await readFile(new URL("./dist" + file, import.meta.url));
      if (file === "/sw.js")
        body = String(body).replace(/conecta-lima-\w+/, "$&" + site.suffix);
      response.setHeader("Content-Type", types[extname(file)] ?? "text/plain");
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "localhost", done));
  site.url = `http://localhost:${server.address().port}/`;
  site.close = () => {
    server.closeAllConnections();
    server.close();
  };
  return site;
}

test("the next start uses a new version, except while another tab is open", async ({
  context,
}) => {
  const site = await serve();
  try {
    const versions = (page) => page.evaluate(() => caches.keys());
    const started = (page) => expect(page.locator(".picker")).toBeVisible();
    const first = await context.newPage();
    await first.goto(site.url);
    await started(first);
    await first.waitForFunction(() => navigator.serviceWorker.controller);

    site.suffix = "-next";
    const second = await context.newPage();
    await second.goto(site.url);
    await started(second);
    const waiting = () =>
      second.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return !!registration.waiting;
      });
    await expect.poll(waiting, { timeout: 10000 }).toBe(true);
    // Both tabs keep the version they started with.
    await second.reload();
    await started(second);
    await second.waitForTimeout(500);
    expect(await versions(second)).toHaveLength(2);

    await first.close();
    await second.reload();
    await expect
      .poll(() => versions(second).catch(() => []))
      .toEqual([expect.stringMatching(/-next$/)]);
    await started(second);
  } finally {
    site.close();
  }
});
