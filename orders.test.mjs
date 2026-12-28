import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import handler from "./netlify/functions/order.mjs";
const root = process.env.URL || "http://localhost:3341";
for (const [origin, type, status] of [
  ["https://example.org", "application/json", 403],
  ["https://bhuiyanlab.com", "multipart/form-data", 415],
  ["https://bhuiyanlab.com", "application/json", 400],
]) {
  const r = await handler(
    new Request("https://bhuiyanlab.com/api/order", {
      method: "POST",
      headers: { origin, "Content-Type": type, "Content-Length": "2" },
      body: "{}",
    }),
  );
  assert.equal(r.status, status);
}
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  for (const width of [390, 1366]) {
    const p = await b.newPage({ viewport: { width, height: 860 } });
    p.setDefaultTimeout(12000);
    await p.route("**/api/visit", (r) => r.fulfill({ status: 204 }));
    const sample = {
      id: crypto.randomUUID(),
      title: "Test package",
      description: "Sample only",
      price: 1000,
      active: true,
    };
    await p.route("**/rest/v1/studio_offers**", (r) =>
      r.fulfill({ json: [sample] }),
    );
    let key,
      submitted = false;
    await p.route("**/api/order", (r) => {
      const body = r.request().postDataJSON();
      assert.equal(body.offer_id, sample.id);
      assert.equal(body.shown_price, sample.price);
      key = body.request_key;
      return r.fulfill({
        status: 201,
        json: {
          order_no: 15,
          id: sample.id,
          state: "Quoted",
          price: 1000,
          checkout: "https://example.org/checkout",
        },
      });
    });
    await p.route("**/rest/v1/rpc/report_payment", (r) => {
      assert.equal(r.request().postDataJSON().receipt_key, key);
      submitted = true;
      return r.fulfill({ status: 204 });
    });
    await p.goto(root, { waitUntil: "networkidle" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click("Order now");
    await p
      .getByRole("textbox", { name: "Contact details" })
      .fill("Test customer");
    await p.getByLabel("Order email").fill("buyer@example.org");
    await p.getByLabel("Requirements").fill("Website for a business");
    await click("Place order");
    await p.getByText("Order received").waitFor();
    assert.equal(
      await p.locator(".pay a.btn").getAttribute("href"),
      "https://example.org/checkout",
    );
    await p.getByLabel("Transaction ID").fill("TEST123");
    await click("Submit for verification");
    await p.getByText(/Awaiting studio verification/).waitFor();
    assert(submitted);
    console.log("Order flow passed", width);
    await p.close();
  }
} finally {
  await b.close();
}
