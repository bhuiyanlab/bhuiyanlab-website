import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  p.setDefaultTimeout(30000);
  await p.route("**/api/visit", (r) => r.fulfill({ status: 204 }));
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  for (const route of ["/admin", "/portal"]) {
    await p.goto((process.env.URL || "http://localhost:3100") + route);
    await p.getByText("Explore the demo", { exact: false }).waitFor();
    if (route === "/portal")
      assert.equal(await p.locator('a[href*="admin"]').count(), 0);
    assert.equal(await p.getByText("Atlas Studio").count(), 0);
  }
  for (const width of [1366, 390]) {
    await p.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/demo/portal", "/demo/admin"]) {
      await p.goto((process.env.URL || "http://localhost:3100") + route, {
        waitUntil: "networkidle",
      });
      if (route !== "/demo/admin")
        assert.equal(await p.locator('a[href*="admin"]').count(), 0);
      await p.screenshot({
        path: "/tmp/" + width + (route.split("/").pop() || "home") + ".png",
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
      } else if (route === "/demo/portal") {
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
