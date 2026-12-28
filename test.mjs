import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(12000);
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  for (const width of [1366, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/portal", "/admin"]) {
      await p.goto((process.env.URL || "http://localhost:3100") + route, {
        waitUntil: "networkidle",
      });
      await p.screenshot({
        path: "/tmp/" + width + (route.slice(1) || "home") + ".png",
        fullPage: true,
      });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route,
      );
      if (route === "/") {
        await click("Start a project");
        await p.fill("input", "demo@example.com");
        await p.fill("textarea", "Store");
        await click("Prepare enquiry");
        await p.getByText("Open email draft").waitFor();
      } else if (route === "/portal") {
        await click("Billing");
        await p.locator("summary").first().click();
        await p.getByText("Download sample invoice").first().waitFor();
        await click("Support");
        await p.fill("input", "Checkout " + width);
        await click("Create ticket");
      } else {
        await p.fill("input", "Android");
        assert.equal(await p.locator("summary").count(), 1);
        await click("Support");
        await p.getByText("Checkout " + width).waitFor();
        await click("Resolve");
        await p.getByText("Resolved").first().waitFor();
      }
      console.log(width, route, "OK");
    }
  }
} finally {
  await b.close();
}
