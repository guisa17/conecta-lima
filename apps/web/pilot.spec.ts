import { test, expect, type Page } from "@playwright/test";
// Tuesday 10:00 in Lima, inside the fictional validity.
const morning = "2026-12-15T15:00:00Z";
const showAll = (page: Page) =>
  page
    .locator(".more")
    .evaluate((el) => ((el as HTMLDetailsElement).open = true));
const network = async (page: Page) =>
  (await page.request.get("network.json")).json();
// Fills an end of the trip by searching the name of a station.
async function pick(page: Page, end: 0 | 1, id: string) {
  const { stations } = await network(page);
  const { name } = stations.find((s: { id: string }) => s.id === id);
  await page.locator(".pick").nth(end).click();
  await page.getByLabel("Buscar lugar, calle o estación").fill(name);
  await page
    .locator("dialog .row")
    .filter({ has: page.getByText(name, { exact: true }) })
    .first()
    .click();
}
const tripEnd = async (page: Page, end: number) =>
  (await network(page)).pilot
    ? ["matellini", "balta"][end]
    : ["demo-south", "demo-north"][end];
const services = (page: Page) =>
  page.getByRole("button", { name: "Servicios", exact: true });
async function openService(page: Page, name: string) {
  await page.locator(".library, .chips").first().waitFor();
  if (!(await page.locator(".library").count())) await services(page).click();
  await page.getByLabel("Buscar servicio o estación").fill(name);
  await page.locator(".library .row").first().click();
  await expect(page.locator(".destination")).toBeVisible();
}
for (const width of [320, 390, 1366]) {
  test("station explorer at " + width, async ({ browser }) => {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 640 : 844 },
      hasTouch: width < 760,
      reducedMotion: "reduce",
      isMobile: width < 760,
    });
    await page.clock.setFixedTime(morning);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("https://tiles.openfreemap.org/**", (route) =>
      route.abort(),
    );
    await page.goto("./");
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    // Nothing is chosen for the passenger.
    await expect(page.locator("h1")).toHaveText("¿De dónde sales?");
    await expect(page.locator(".destination")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const { pilot, stations } = await network(page);
    await services(page).click();
    await expect(page.locator(".library .row")).toHaveCount(pilot ? 19 : 2);
    if (!pilot) {
      await page.locator(".library .row").first().click();
      await expect(page.locator(".marker")).toHaveCount(3);
      await button("Cambiar sentido").click();
      await expect(page.locator(".marker")).toHaveCount(4);
      await button("Horarios").click();
      await expect(page.locator(".hours")).toBeVisible();
      if (width < 760) await button("Volver al mapa").click();
      await button("Todos los servicios").click();
      await button("Planificar viaje").click();
      await pick(page, 0, "demo-south");
      await pick(page, 1, "demo-north");
      await expect(page.locator(".options .row")).toHaveCount(2);
      await page.locator(".options .row").first().click();
      await expect(page.locator(".stop")).toHaveCount(3);
      expect(errors).toEqual([]);
      await page.close();
      return;
    }
    // Tuesday 10:00, by the published hours.
    const row = (name: string) =>
      page.locator(".library .row").filter({ hasText: name }).first();
    await expect(row("Regular A")).toContainText("Opera ahora");
    await expect(row("Expreso 8")).toContainText("Empieza a las 17:00");
    await expect(row("Lechucero")).not.toContainText("Opera ahora");
    // A station name lists the services that stop there.
    await page.getByLabel("Buscar servicio o estación").fill("Chimpu");
    await expect(page.locator(".library .row")).toHaveCount(2);
    await openService(page, "Expreso 1");
    await expect(page.locator(".marker")).toHaveCount(10);
    await expect(page.locator(".destination strong")).toHaveText("Matellini");
    await button("Cambiar sentido").click();
    await expect(page.locator(".destination strong")).toHaveText("Central");
    await expect(page.locator(".marker")).toHaveCount(9);
    await button("Todos los servicios").click();
    for (const [service, first, second] of [
      ["E8", "17:00 – 20:20", "17:00 – 21:00"],
      ["Expreso 9", "Horario pendiente", "05:30 – 09:00"],
    ]) {
      await openService(page, service);
      // The list opens the direction that runs, so start from the south.
      if (/norte/.test(await page.locator(".origin").innerText()))
        await button("Cambiar sentido").click();
      await button("Horarios").click();
      await expect(page.locator(".hours")).toContainText(first);
      await button("Cambiar sentido").click();
      await button("Horarios").click();
      await expect(page.locator(".hours")).toContainText(second);
      if (width < 760) await button("Volver al mapa").click();
      await button("Todos los servicios").click();
    }
    await openService(page, "Superexpreso Norte");
    await button("Cambiar sentido").click();
    await page
      .locator("dialog .row")
      .filter({ hasText: "22 de Agosto" })
      .click();
    await expect(page.locator(".origin")).toContainText("22 de Agosto");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await button("Todos los servicios").click();
    await button("Planificar viaje").click();
    await pick(page, 0, "matellini");
    await pick(page, 1, "balta");
    await showAll(page);
    await page
      .locator(".options .row")
      .filter({ hasText: "Expreso 1" })
      .first()
      .click();
    await expect(page.locator(".stop")).toHaveCount(4);
    if (width < 760) await button("Itinerario").click();
    await page.locator(".stop").first().click();
    await expect(page.locator(".selection")).toContainText("Matellini");
    await button("Ver todo").click();
    await expect(page.locator(".stop")).toHaveCount(9);
    // Back to the same options, with both ends kept.
    await page.goBack();
    await expect(page.locator(".pick").first()).toContainText("Matellini");
    await expect(page.locator(".options .row").first()).toBeVisible();
    expect(stations).toHaveLength(44);
    expect(errors).toEqual([]);
    await page.close();
  });
}

test("the line follows the lane between stops", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { routes, pilot } = await network(page);
  await openService(page, pilot ? "Expreso 12" : routes[0].name);
  const route = pilot
    ? routes.find((r: any) => r.service === "expreso-12")
    : routes[0];
  // Both strokes draw every point of every leg.
  const line = page.locator(".lines > polyline:not(.lane)").last();
  await expect
    .poll(async () => (await line.getAttribute("points"))!.split(" ").length)
    .toBe(route.path.flat().length);
  // Straight legs would have two points each.
  expect(route.path.flat().length).toBeGreaterThan(
    2 * (route.stops.length - 1),
  );
});

test("sheet levels, theme and offline reload", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "no-preference",
    colorScheme: "light",
  });
  await page.goto("./");
  const handle = page.locator(".handle");
  const main = page.locator("main");
  await expect(handle).toBeVisible();
  await page.locator(".info").tap();
  await page.locator(".theme").tap();
  await page.getByRole("button", { name: "Cerrar" }).tap();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const drag = async (distance: number) => {
    // A handle that is still moving would leave the pointer behind.
    await page
      .locator("aside")
      .evaluate((el) =>
        Promise.allSettled(el.getAnimations().map((a) => a.finished)),
      );
    const box = (await handle.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(190, y);
    await page.mouse.down();
    await page.mouse.move(190, y + distance, { steps: 8 });
    await page.mouse.up();
  };
  await drag(220);
  await expect(main).toHaveAttribute("data-level", "0");
  await handle.tap();
  await expect(main).toHaveAttribute("data-level", "1");
  await drag(-475);
  await expect(main).toHaveAttribute("data-level", "2");
  await expect(page.locator(".station").first()).toBeInViewport();
  await page.getByRole("button", { name: "Volver al mapa" }).tap();
  await expect(main).toHaveAttribute("data-level", "1");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.context().setOffline(true);
  await page.reload();
  await expect(page.locator(".plan")).toContainText("Sin conexión");
  await expect(page.locator(".marker").first()).toBeAttached();
  await page.getByRole("button", { name: "Origen: buscar" }).tap();
  // "Museo" matches places in both datasets and no station.
  await page.getByLabel("Buscar lugar, calle o estación").fill("museo");
  await expect(page.locator("dialog .row").first()).toContainText("Museo");
  await page.getByRole("button", { name: "Cerrar" }).tap();
  await services(page).tap();
  await page.locator(".library .row").first().tap();
  await page.getByRole("button", { name: "Horarios" }).tap();
  await expect(page.locator(".hours")).toBeVisible();
  await page.close();
});
test("the app states that it is unofficial and installs from its folder", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  const { pilot } = await (await page.request.get("network.json")).json();
  await expect(page.locator(".credits")).toBeInViewport();
  await expect(page.locator(".credits")).toContainText(
    pilot ? /No oficial de la ATU · Datos del \d+ \w+/ : "Esquema de prueba",
  );
  if (pilot) {
    await page.locator(".info").click();
    for (const text of ["independiente", "no oficial", "por confirmar"])
      await expect(page.locator("dialog")).toContainText(text);
  }
  const folder = new URL("./", page.url()).href;
  const href = await page
    .locator("link[rel=manifest]")
    .evaluate((link) => (link as HTMLLinkElement).href);
  const manifest = await (await page.request.get(href)).json();
  expect(new URL(manifest.start_url, href).href).toBe(folder);
  expect(new URL(manifest.scope, href).href).toBe(folder);
  for (const { src } of manifest.icons)
    expect((await page.request.get(new URL(src, href).href)).ok()).toBe(true);
  expect(
    await page.evaluate(() =>
      navigator.serviceWorker.ready.then((worker) => worker.scope),
    ),
  ).toBe(folder);
});

test("the entire service header supports touch drag, swipe and tap", async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.clock.setFixedTime(morning);
  await page.goto("./");
  const { pilot } = await network(page);
  await openService(page, pilot ? "Expreso 1" : "Demo");
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (selector: string, dx: number, dy: number) => {
    const target = page.locator(selector);
    await expect(target).toBeInViewport();
    const rect = (await target.boundingBox())!;
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    for (let i = 0; i <= 10; i++) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: x + (dx * i) / 10, y: y + (dy * i) / 10 }],
      });
    }
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  const main = page.locator("main");
  await swipe(".destination strong", 0, -425);
  await expect(main).toHaveAttribute("data-level", "2", { timeout: 2000 });
  await expect(page.locator("dialog")).not.toBeVisible();
  await swipe(".service", 0, 520);
  await expect(main).not.toHaveAttribute("data-level", "2");
  await expect(page.locator("dialog")).not.toBeVisible();
  if (
    (await page.locator(".ends button").count()) &&
    (await page.locator(".destination strong").innerText()) === "Matellini"
  ) {
    await swipe(".ends button", -80, -430);
    await expect(main).toHaveAttribute("data-level", "2");
    await expect(page.locator(".destination strong")).toHaveText("Matellini");
    await swipe(".origin", 135, 8);
    await expect(page.locator(".destination strong")).toHaveText("Central");
    await expect(main).toHaveAttribute("data-level", "1");
  }
  // A tap on the header opens the details, and the button leaves.
  await page.locator(".destination strong").tap();
  await expect(main).toHaveAttribute("data-level", "2");
  await page.getByRole("button", { name: "Todos los servicios" }).tap();
  await expect(page.locator(".library")).toBeVisible();
  await page.close();
});
test("a late click after a header tap opens nothing", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.goto("./");
  const { pilot } = await network(page);
  await openService(page, pilot ? "Expreso 1" : "Demo");
  // A slow phone sends the click once the sheet has moved under the finger.
  await page.evaluate(async () => {
    Element.prototype.setPointerCapture = () => {};
    const header = document.querySelector(".destination strong")!;
    for (const type of ["pointerdown", "pointerup"])
      header.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          isPrimary: true,
          pointerId: 1,
          pointerType: "touch",
        }),
      );
    await new Promise((resolve) => setTimeout(resolve, 100));
    document
      .querySelector(".note")!
      .dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 }),
      );
  });
  await expect(page.locator("main")).toHaveAttribute("data-level", "2");
  await expect(page.locator("dialog")).not.toBeVisible();
  // The next real tap works.
  await page.locator(".note").tap();
  await expect(page.locator("dialog")).toBeVisible();
  await page.close();
});

test("one tap opens the station search once on a slow phone", async ({
  browser,
}) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.goto("./");
  await expect(page.locator(".pick")).toBeVisible();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 8 });
  // The native click arrives after the dialog opens and must not reach it.
  await page.evaluate(() => {
    const clicks: string[] = [];
    Object.assign(window, { clicks });
    document
      .querySelector("dialog")!
      .addEventListener("click", () => clicks.push("dialog"));
  });
  await page.locator(".pick").first().tap();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => (window as any).clicks)).toEqual([]);
  await expect(page.locator("dialog")).toBeVisible();
  await page.locator("dialog").getByLabel("Cerrar").tap();
  await expect(page.locator("dialog")).not.toBeVisible();
  await page.close();
});
for (const width of [320, 390, 1366]) {
  test("candidate access at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("https://tiles.openfreemap.org/**", (route) =>
      route.abort(),
    );
    await page.goto("./");
    const { pilot, stations } = await network(page);
    const id = pilot ? "matellini" : "demo-south";
    const station = stations.find((s: { id: string }) => s.id === id);
    await openService(page, pilot ? "Regular C" : "Demo Express");
    const select = page.locator("#stop-" + id);
    if (width < 760) await page.locator(".tabs button").first().click();
    await select.click();
    const panel = page.locator(".access");
    await expect(panel).toBeInViewport();
    await expect(panel).toContainText("Posible acceso 1 de 2");
    await page.getByRole("button", { name: "Siguiente acceso" }).click();
    await expect(panel).toContainText("Posible acceso 2 de 2");
    await expect(panel).toContainText(station.access[1].metres + " m");
    await expect(panel.locator("a")).toHaveCount(pilot ? 1 : 0);
    if (await page.locator(".controls").count()) {
      await expect(page.locator(".access-pin")).toBeInViewport();
      await expect(page.locator(".marker.active")).toBeInViewport();
      await page.locator(".walk-start").click();
      // Any spot next to a path or street works, such as the entrance.
      const pin = (await page.locator(".access-pin").boundingBox())!;
      await page.mouse.click(pin.x + pin.width / 2, pin.y + pin.height / 2);
      await expect(panel).toContainText("min a pie");
      await expect(page.locator(".walk-path").first()).toBeAttached();
      await panel.getByText("Cambiar inicio").click();
      if (width === 390 && !pilot) {
        await page.mouse.click(12, 100);
        await expect(panel).toContainText("No hay un camino registrado");
      }
      await panel.getByText("Volver").click();
      await expect(page.locator(".walk-start")).toBeVisible();
    }
    await page.getByRole("button", { name: "Cerrar accesos" }).click();
    await expect(panel).toHaveCount(0);
  });
}

test("mobile journey with both walks", async ({ page }) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  for (const end of [0, 1]) {
    await page.locator(".pick").nth(end).click();
    await page.getByRole("button", { name: "Marcar un punto" }).click();
    await expect(
      page.locator(
        ".point-actions button:nth-child(2):enabled, dialog [role=status]:text('Mapa no disponible')",
      ),
    ).toHaveCount(1);
    test.skip(
      (await page.getByText("Mapa no disponible", { exact: false }).count()) >
        0,
      "WebGL unavailable",
    );
    await page
      .getByLabel("Acercar el mapa a")
      .selectOption(await tripEnd(page, end));
    await page.getByRole("button", { name: "Usar centro" }).click();
  }
  await page.locator(".options .row").first().click();
  await expect(page.locator("g.walk-path")).toHaveCount(2);
  for (const i of [0, 1]) {
    await page.getByText("Itinerario", { exact: true }).click();
    await page.locator(".walk-leg").nth(i).click();
    await expect(page.locator(".selection")).toContainText(
      i ? "Posible salida" : "Posible acceso",
    );
    await expect(page.locator(".access-pin")).toBeInViewport();
    expect(
      (await page.locator(".access-pin").boundingBox())!.y,
    ).toBeGreaterThan(70);
    await page.getByText("Ver viaje completo").click();
  }
});

test("one transfer with an estimated total and both calendars", async ({
  page,
}) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { pilot } = await network(page);
  await pick(page, 0, pilot ? "naranjal" : "demo-local");
  await pick(page, 1, pilot ? "estadio-nacional" : "demo-one-way");
  if (await page.locator(".more").count()) await showAll(page);
  await page
    .locator(".options .row")
    .filter({ hasText: "Cambio en" })
    .first()
    .click();
  await expect(page.locator(".marker.interchange")).toHaveCount(1);
  await page.getByText("Itinerario", { exact: true }).click();
  await expect(page.locator(".change-label")).toContainText("Cambia a");
  await page.locator(".estimate summary").click();
  await expect(page.locator(".estimate")).toContainText("10–30 min");
  await page.getByText("Horarios", { exact: true }).click();
  await expect(page.locator(".hours strong")).toHaveCount(2);
});

test("a suspended date overrides the weekly hours", async ({ page }) => {
  test.skip((await network(page)).pilot, "Synthetic dates only");
  await page.setViewportSize({ width: 320, height: 640 });
  // 23:00 on Wednesday the 16th in Lima is already the 17th in UTC.
  // Leave at 09:00, inside the usual hours of both directions.
  await page.clock.setFixedTime("2026-12-17T04:00:00Z");
  await page.goto("./");
  const plan = async (from: string, to: string) => {
    await pick(page, 0, from);
    await pick(page, 1, to);
  };
  await plan("demo-north", "demo-south");
  await expect(page.locator(".departure input")).toHaveValue(
    "2026-12-16T23:00",
  );
  await page.locator(".departure input").fill("2026-12-16T09:00");
  await expect(page.locator(".options .row")).toHaveCount(1);
  await expect(page.locator(".options")).not.toContainText("sin servicio");
  await plan("demo-south", "demo-north");
  await expect(
    page
      .locator(".options .row")
      .filter({ hasText: "sin servicio a esa hora" }),
  ).toHaveCount(2);
  await expect(page.locator(".options h3")).toHaveText(
    "Ningún servicio publica horario a esa hora",
  );
  await showAll(page);
  await page.locator(".options .row").first().click();
  await page.getByText("Horarios", { exact: true }).click();
  await expect(page.locator(".today")).toHaveText("HoySin servicio");
  await expect(page.locator(".hours")).not.toContainText("16 dic");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );

  await page.clock.setFixedTime("2026-12-15T15:00:00Z");
  await page.reload();
  await openService(page, "Demo Express");
  await page.getByText("Horarios", { exact: true }).click();
  await expect(page.locator(".today")).toHaveText("Hoy07:00 – 11:00");
  await expect(page.locator(".hours")).toContainText("Mié 16 dicSin servicio");

  await page.clock.setFixedTime("2027-01-05T15:00:00Z");
  await page.reload();
  await openService(page, "Demo Express");
  await page.getByText("Horarios", { exact: true }).click();
  await expect(page.locator(".today")).toHaveText(
    "Hoy · Referencia07:00 – 11:00",
  );
  await expect(page.locator(".hours")).toContainText(
    "consultado el 31 dic de 2026",
  );
});

test("departure time filters trips and keeps the rest one tap away", async ({
  page,
}) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  const { pilot } = await network(page);
  await pick(page, 0, pilot ? "matellini" : "demo-south");
  await pick(page, 1, pilot ? "balta" : "demo-north");
  const input = page.locator(".departure input");
  const visible = page.locator(".options .row:visible");
  await expect(input).toHaveValue("2026-12-15T10:00");
  // At most three trips compete for attention.
  const shown = await visible.count();
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(4);
  if (await page.locator(".more").count()) {
    await page.locator(".more summary").click();
    expect(await visible.count()).toBeGreaterThan(shown);
  }
  await input.fill(pilot ? "2027-01-04T04:30" : "2026-12-15T06:30");
  await expect(visible.first()).toContainText("empieza a las 0");
  if (pilot) {
    await expect(page.locator(".options")).toContainText(
      /Horario publicado, consultado el .* de 2026\. Puede haber cambiado para el lun 4 ene/,
    );
    // Friday night runs into Saturday.
    await input.fill("2027-01-09T01:00");
    await expect(visible.first()).toContainText("Lechucero");
    await expect(visible.first()).not.toContainText("empieza");
  }
  await page.getByRole("button", { name: "Ahora", exact: true }).click();
  await expect(input).toHaveValue("2026-12-15T10:00");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("search, device location and coverage gaps stay on the phone", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(morning);
  await page.addInitScript(() => {
    const real = navigator.geolocation.getCurrentPosition.bind(
      navigator.geolocation,
    );
    (window as any).asked = 0;
    navigator.geolocation.getCurrentPosition = (...args) => {
      (window as any).asked++;
      real(...args);
    };
  });
  // A remote map that asks for a tile wherever the view moves.
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.request().url().endsWith("/positron")
      ? route.fulfill({
          json: {
            version: 8,
            sources: {
              tiles: {
                type: "raster",
                tiles: ["https://tiles.openfreemap.org/{z}/{x}/{y}.png"],
              },
            },
            layers: [{ id: "tiles", type: "raster", source: "tiles" }],
          },
        })
      : route.abort(),
  );
  const remote = page.waitForRequest(/openfreemap.*png/).catch(() => null);
  await page.goto("./");
  const { pilot, stations } = await (
    await page.request.get("network.json")
  ).json();
  if (pilot) expect(await remote).not.toBeNull();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const input = page.getByLabel("Buscar lugar, calle o estación");
  // A denied permission explains the alternatives and keeps the search usable.
  await page.locator(".pick").first().click();
  expect(await page.evaluate(() => (window as any).asked)).toBe(0);
  await button("Usar mi ubicación").click();
  await expect(page.locator("dialog [role=status]")).toContainText(
    "No diste permiso",
  );
  await input.fill("zzzz");
  await expect(page.locator("dialog")).toContainText("Sin coincidencias");
  await input.fill(pilot ? "RICARDO palma" : "NANDU");
  await page
    .locator("dialog .row")
    .filter({ hasText: pilot ? "Estación del Metropolitano" : "Bodega Ñandú" })
    .first()
    .click();
  await expect(page.locator(".pick").first()).toContainText(
    pilot ? "Ricardo Palma" : "Bodega Ñandú",
  );

  // Outside Lima: say so and offer stations.
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -13.5, longitude: -76.1 });
  await page.locator(".pick").last().click();
  await button("Usar mi ubicación").click();
  await expect(page.locator(".gap")).toContainText("queda fuera de Lima");
  await expect(page.locator(".gap button")).toHaveCount(3);
  await page.locator(".gap button").first().click();
  await expect(page.locator(".gap")).toHaveCount(0);

  // Inside coverage: a full trip, with no request that reveals the area.
  const origin = stations.find(
    (s: any) => s.id === (pilot ? "matellini" : "demo-south"),
  );
  const [longitude, latitude] = origin.access[0].position;
  await context.setGeolocation({ latitude, longitude, accuracy: 25 });
  await page.locator(".pick").first().click();
  await button("Usar mi ubicación").click();
  await expect(page.locator(".pick").first()).toContainText(
    "Mi ubicación (±25 m)",
  );
  await pick(page, 1, pilot ? "balta" : "demo-north");
  const base = new URL(page.url()).origin;
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url()));
  await page.locator(".options .row").first().click();
  await expect(page.locator("g.walk-path")).toHaveCount(1);
  await page.waitForTimeout(700);
  expect(
    sent.filter((url) => !/^blob:/.test(url) && !url.startsWith(base)),
  ).toEqual([]);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  expect(await page.evaluate(() => (window as any).asked)).toBe(3);
  await context.close();
});

test("two addresses plan a walk, a bus and a walk", async ({ page }) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { pilot } = await network(page);
  const input = page.getByLabel("Buscar lugar, calle o estación");
  // Neither number is on the map.
  const queries = pilot
    ? ["Jr. Washington 1300", "Av. Larco 700"]
    : ["Calle Ficticia 121", "Calle Lejana 48"];
  for (const [end, query] of queries.entries()) {
    await page.locator(".pick").nth(end).click();
    await input.fill(query);
    const row = page
      .locator("dialog .row")
      .filter({ hasText: "Ubicación aproximada" })
      .first();
    await expect(row).toContainText(query.split(" ").at(-1)!);
    await row.click();
  }
  await page.locator(".options .row").first().click();
  await expect(page.locator("g.walk-path")).toHaveCount(2);
  await page.getByText("Itinerario", { exact: true }).click();
  await expect(page.locator(".walk-leg")).toHaveCount(2);
  await expect(page.locator(".walk-leg").first()).toContainText(
    "Dirección aproximada",
  );
  await expect(page.locator(".walk-leg").last()).toContainText(
    "sin vereda registrada",
  );
  // A street without that number still leads somewhere.
  await page.getByRole("button", { name: "Opciones de viaje" }).click();
  await page.locator(".pick").first().click();
  await input.fill(pilot ? "Av. Larco 9000" : "Bodega 9000");
  await expect(page.locator("dialog")).toContainText(
    "No encontramos el número 9000",
  );
  await expect(
    page.getByRole("button", { name: "Marcar el punto en el mapa" }),
  ).toBeVisible();
});

test("search covers Lima and names the district", async ({ page }) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { pilot } = await network(page);
  await page.locator(".pick").first().click();
  const input = page.getByLabel("Buscar lugar, calle o estación");
  const [query, label, district] = pilot
    ? ["aeropuerto", "Aeropuerto Internacional Jorge Chávez", "Callao"]
    : ["museo", "Museo Lejano", "Distrito Lejano"];
  await input.fill(query);
  const row = page.locator("dialog .row").first();
  await expect(row).toContainText(label);
  await expect(row).toContainText(district);
  await row.click();
  await expect(page.locator(".pick").first()).toContainText(label);
});

test("any point of Lima works, with the long stretch apart", async ({
  page,
}) => {
  await page.clock.setFixedTime(morning);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const status = page.locator("dialog [role=status]");
  async function mark(end: 0 | 1, x: number, y: number) {
    await page.locator(".pick").nth(end).click();
    await page.getByRole("button", { name: "Marcar un punto" }).click();
    await expect(page.getByLabel("Acercar el mapa a")).toHaveValue("all");
    await expect(
      page.getByRole("button", { name: "Usar centro" }),
    ).toBeEnabled();
    const box = (await page.locator(".point-map").boundingBox())!;
    // The first tap zooms in and the second one chooses.
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
    await expect(status).toContainText("Ahora toca el punto exacto");
    await page.mouse.click(
      box.x + box.width / 2 + 9,
      box.y + box.height / 2 + 9,
    );
    await expect(page.locator("dialog")).not.toBeVisible();
  }
  // Two points far west gain nothing from the corridor.
  await mark(0, 0.2, 0.3);
  await mark(1, 0.2, 0.65);
  await expect(page.locator(".options > p")).toContainText(
    "El Metropolitano no conviene para este viaje",
  );
  // From the far south the trip is worth it, with its first stretch apart.
  await page.getByRole("button", { name: "Empezar de nuevo" }).click();
  await mark(0, 0.25, 0.95);
  await pick(page, 1, await tripEnd(page, 1));
  await expect(page.locator(".gap")).toContainText(
    "Queda lejos para ir a pie y el tiempo no lo incluye",
  );
  const option = page.locator(".options .option").first();
  await expect(option).toContainText("+ tramo aparte");
  await option.click();
  await expect(page.locator("circle.loose")).toHaveCount(1);
  await expect(page.locator("circle.loose")).toBeInViewport();
  await page.getByText("Itinerario", { exact: true }).click();
  await expect(page.locator(".walk-leg").first()).toContainText(
    "El tiempo total no incluye este tramo",
  );
});

test("two stations tapped on the map plan a trip", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  await page.clock.setFixedTime(morning);
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { pilot, stations } = await network(page);
  const ends = pilot ? ["uni", "balta"] : ["demo-south", "demo-north"];
  const nameOf = (id: string) => stations.find((s: any) => s.id === id).name;
  const markers = page.locator(".overview .marker");
  await expect(markers).toHaveCount(stations.length);
  const hint = page.locator(".map-hint");
  const title = page.locator("h1");
  await expect(title).toHaveText("¿De dónde sales?");
  for (const [end, id] of ends.entries()) {
    const marker = page.getByRole("button", {
      name: "Elegir " + nameOf(id),
      exact: true,
    });
    // Crowded stations need one tap to zoom in and another one to choose.
    for (let taps = 0; taps < 3; taps++) {
      const box = (await marker.boundingBox())!;
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(400);
      const fields = await page.locator(".pick").allInnerTexts();
      if (fields[end]?.includes(nameOf(id))) break;
      await expect(hint).toHaveText("Ahora toca tu estación");
    }
    await expect(page.locator(".pick").nth(end)).toHaveText(nameOf(id));
  }
  // The map previews the first option while the list stays in reach.
  await expect(page.locator(".options .row").first()).toBeInViewport();
  await expect(page.locator(".lines > polyline:not(.lane)")).toHaveCount(2);
  await expect(page.locator(".tools")).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: "Borrar origen" }).tap();
  await expect(title).toHaveText("¿De dónde sales?");
  await page.close();
});

test("nearby stations lead the list and keep the position private", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    permissions: ["geolocation"],
  });
  const page = await context.newPage();
  await page.clock.setFixedTime(morning);
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("./");
  const { pilot, stations } = await network(page);
  const near = page.getByRole("button", { name: "Cerca de mí" });
  const station = stations.find(
    (s: any) => s.id === (pilot ? "matellini" : "demo-south"),
  );
  const [longitude, latitude] = station.access[0].position;
  await context.setGeolocation({ latitude, longitude, accuracy: 20 });
  await expect(page.locator(".station")).toHaveCount(stations.length);
  const base = new URL(page.url()).origin;
  await page.waitForTimeout(500);
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url()));
  await near.tap();
  const rows = page.locator(".near .row");
  await expect(rows.first()).toContainText("Mi ubicación");
  await expect(rows.filter({ hasText: station.name }).first()).toContainText(
    "min a pie",
  );
  await page.waitForTimeout(500);
  expect(
    sent.filter((url) => !/^blob:/.test(url) && !url.startsWith(base)),
  ).toEqual([]);
  // Far from every mapped path only straight distances are honest.
  await near.tap();
  await expect(rows).toHaveCount(0);
  await context.setGeolocation({ latitude: -12.3, longitude: -76.8 });
  await near.tap();
  await expect(rows).toHaveCount(Math.min(4, stations.length));
  await expect(rows.first()).toContainText("en línea recta");
  await rows.first().tap();
  await expect(page.locator("h1")).toHaveText("¿A dónde vas?");
  await context.close();
});
