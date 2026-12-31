import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(13000);
  const bytes = Buffer.from("test fixture");
  const app = {
    id: "a",
    title: "Sample Android",
    platform: "Android",
    description: "Sample app",
    version: "1.2",
    path: "test.apk",
    bytes: bytes.length,
    checksum: createHash("sha256").update(bytes).digest("hex"),
  };
  const events = [];
  let confirmed = false,
    requests = 0;
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/visit") {
      events.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (url.pathname === "/api/software") {
      const body = route.request().postDataJSON();
      if (body.confirm) {
        confirmed = body.id === "receipt";
        return route.fulfill({ status: 204 });
      }
      requests++;
      assert.equal(body.email, "test@example.org");
      assert(body.consent);
      return route.fulfill({
        json: { url: url.origin + "/fixture", id: "receipt" },
      });
    }
    if (url.pathname === "/fixture") return route.fulfill({ body: bytes });
    if (url.pathname.startsWith("/rest/v1/"))
      return route.fulfill({
        json: url.pathname.endsWith("software_totals")
          ? [
              { product_id: "a", downloads: 3, orders: 0 },
              { product_id: "b", downloads: 1, orders: 2 },
            ]
          : url.pathname.endsWith("software_releases")
            ? [app]
            : url.pathname.endsWith("studio_offers")
              ? [
                  {
                    id: "b",
                    platform: "Windows",
                    title: "Sample Desktop",
                    price: 500,
                    description: "License",
                  },
                ]
              : { revision: 1, content: {} },
      });
    if (!["127.0.0.1", "localhost"].includes(url.hostname))
      return route.abort();
    return route.continue();
  });
  await page.goto(process.env.URL || "http://127.0.0.1:3000", {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  page.on("pageerror", (e) => console.log(e.message));
  console.log("loaded");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.getByText("Sample Desktop").waitFor();
  const search = page.getByLabel("Search products");
  await search.fill("Desktop");
  await click("Search");
  assert.equal(await page.getByText("Sample Android").count(), 0);
  await search.fill("");
  await click("Windows");
  await page.getByText(/2 paid orders/).waitFor();
  await click("Buy now");
  await page
    .getByLabel("Payment preference")
    .selectOption({ label: "USD · International invoice request" });
  await page.getByText(/separate USD quote/).waitFor();
  await click("Close order");
  await click("Free");
  await click("Download");
  await click("Submit details");
  assert.equal(requests, 0);
  assert.equal(await page.getByText("Confirm download").count(), 0);
  await page.getByLabel("Full name").fill("Test User");
  await page.getByLabel("Email", { exact: true }).fill("test@example.org");
  await page.getByRole("checkbox").check();
  await click("Submit details");
  const download = page.waitForEvent("download");
  await click("Confirm download");
  assert.equal((await download).suggestedFilename(), "Sample-Android.apk");
  await page.getByText(/File verified/).waitFor();
  assert(confirmed);
  assert.equal(requests, 1);
  assert(
    events.some((e) => e.action === "Product search" && e.detail === "Desktop"),
  );
  assert(!JSON.stringify(events).includes("test@example.org"));
  await click("Close download");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log(
    "Software checkout, form, verified transfer and mobile width passed",
  );
} finally {
  await browser.close();
}
