const { chromium } = require("@playwright/test");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });

  // Zoom 200% (CDP page scale) — text grows, boxes must not break.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  const zoomResults = [];
  for (const route of ["/", "/projetos", "/contato", "/seja-cliente"]) {
    await p.goto(`http://localhost:8000${route}`);
    await p.waitForLoadState("networkidle");
    const overflow = await p.evaluate(() => {
      const doc = document.documentElement;
      return doc.scrollWidth - doc.clientWidth;
    });
    zoomResults.push([route, overflow]);
  }
  console.log("ZOOM200_OVERFLOW:", JSON.stringify(zoomResults));

  // Keyboard-only journey on /contato: skip link → fields → submit.
  await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await p.goto("http://localhost:8000/contato");
  await p.waitForLoadState("networkidle");
  await p.keyboard.press("Tab");
  const first = await p.evaluate(() => document.activeElement?.textContent || document.activeElement?.tagName);
  console.log("KEYBOARD_FIRST:", JSON.stringify(first));
  // Tab through the form fields in order.
  const order = [];
  for (let i = 0; i < 8; i++) {
    await p.keyboard.press("Tab");
    order.push(await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName));
  }
  console.log("KEYBOARD_ORDER:", JSON.stringify(order));

  // Reflow 320px: no horizontal scroll on any route.
  await p.setViewportSize({ width: 320, height: 640 });
  const reflow = [];
  for (const route of ["/", "/projetos", "/contato", "/seja-cliente", "/central-tecnica", "/politica-de-privacidade"]) {
    await p.goto(`http://localhost:8000${route}`);
    await p.waitForLoadState("networkidle");
    reflow.push([route, await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)]);
  }
  console.log("REFLOW320_OVERFLOW:", JSON.stringify(reflow));
  await b.close();
})();
