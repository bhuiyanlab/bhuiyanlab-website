import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import visit from "./netlify/functions/visit.mjs";
const root = process.env.URL || "http://localhost:3251";
for (const [method, origin, type, body, status] of [
  ["GET", "https://bhuiyanlab.com", "application/json", undefined, 405],
  ["POST", "https://example.org", "application/json", "{}", 403],
  ["POST", "https://bhuiyanlab.com", "multipart/form-data", "data", 415],
  ["POST", "https://bhuiyanlab.com", "application/json", "x".repeat(1025), 413],
  ["POST", "https://bhuiyanlab.com", "application/json", "{}", 400],
]) {
  const res = await visit(
    new Request("https://bhuiyanlab.com/api/visit", {
      method,
      headers: {
        origin,
        "Content-Type": type,
        "Content-Length": String(body?.length || 0),
      },
      body,
    }),
    {},
  );
  assert.equal(res.status, status);
}
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(12000);
  await page.route("**/api/visit", (r) => r.fulfill({ status: 204 }));
  await page.route("**/auth/v1/**", (r) =>
    r.fulfill({
      status: r.request().url().includes("recover") ? 200 : 400,
      json: { message: "test" },
    }),
  );
  await page.route("**/rest/v1/site_content**", (r) =>
    r.fulfill({ json: { revision: 1, content: {} } }),
  );
  await page.goto(root + "/admin", { waitUntil: "networkidle" });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.fill("input[type=email]", "owner@example.org");
  await page.fill("input[name=password]", "test-only");
  await click("Sign in");
  await page.getByText(/Sign-in failed/).waitFor();
  await click("Set or reset password");
  const recoveryRequest = page.waitForRequest((r) =>
    r.url().includes("/auth/v1/recover"),
  );
  await click("Send setup email");
  const endpoint = new URL((await recoveryRequest).url());
  assert.equal(
    endpoint.searchParams.get("redirect_to"),
    "https://bhuiyanlab.com/admin",
  );
  await page.fill(
    "input[name=link]",
    "https://example.org/auth/v1/verify?token=test&type=recovery",
  );
  await click("Verify link");
  await page.getByText(/Invalid or expired/).waitFor();
  await page.locator("h2").click();
  await page.locator("h2").dispatchEvent("copy");
  await page.locator(".rightsAlert").waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );

  const user = {
    id: crypto.randomUUID(),
    email: "owner@example.org",
    factors: [],
    app_metadata: {},
    user_metadata: {},
  };
  const claims = Buffer.from(
    JSON.stringify({
      sub: user.id,
      aal: "aal1",
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  ).toString("base64url");
  await page.route("**/auth/v1/**", (r) =>
    r.fulfill({
      json: /auth\/v1\/(token|verify)/.test(r.request().url())
        ? {
            user,
            expires_in: 3600,
            access_token: "e30." + claims + ".YWJj",
            refresh_token: "fixture",
            token_type: "bearer",
          }
        : user,
    }),
  );
  await page.route("**/rest/v1/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (r.request().method() === "POST" && path.endsWith("/invoices")) {
      return r.fulfill({ json: r.request().postDataJSON() });
    }
    if (path.endsWith("/search_settings")) {
      if (r.request().method() === "PATCH")
        return r.fulfill({ json: { revision: 2 } });
      return r.fulfill({
        json: {
          id: 1,
          title: "",
          description: "",
          profiles: "",
          google: "",
          bing: "",
          revision: 1,
          overrides: {},
        },
      });
    }
    const fixtures = {
      studio_orders: [
        {
          id: "sale",
          product: "Cloud plan",
          order_no: 108,
          price: 450,
          paid_at: "2026-12-22T00:00:00Z",
          email: "example@example.invalid",
        },
      ],
      client_projects: [{ id: "sample", title: "Mobile launch", progress: 40 }],
      project_items: [
        {
          id: "plan",
          project_id: "sample",
          title: "Starter",
          kind: "Subscription",
          due: "2028-01-01",
          closed: false,
        },
        {
          id: "task",
          project_id: "sample",
          title: "QA review",
          kind: "Task",
          due: "2020-01-01",
          closed: false,
        },
      ],
      support_tickets: [{ id: "ticket", project_id: "sample", title: "Issue" }],
      ticket_replies: [
        {
          id: "response",
          ticket_id: "ticket",
          body: "We are reviewing",
          staff: true,
          sent: new Date().toISOString(),
        },
      ],
      website_enquiries: [
        {
          id: 1,
          email: "visitor@example.org",
          brief: "Test",
          service: "Design",
          stage: "Contacted",
        },
      ],
    };
    const fixture = fixtures[path.split("/").pop()];
    if (fixture) return r.fulfill({ json: fixture });
    return r.fulfill({
      json: path.endsWith("studio_owner")
        ? true
        : path.endsWith("studio_visits")
          ? [
              {
                visit: "123456",
                id: 1,
                action: "Home",
                region: "Dhaka, BD",
                device: "Desktop",
                source: "Direct",
                happened_at: new Date().toISOString(),
              },
            ]
          : [],
    });
  });
  await page.fill(
    "input[name=link]",
    endpoint.origin +
      "/auth/v1/verify?token=fixture&type=recovery&redirect_to=http://localhost:3000",
  );
  await click("Verify link");
  await page.fill("input[name=password]", "mock-new-password");
  await page.fill("input[name=repeat]", "mock-new-password");
  await click("Save password");
  await page.getByText(/Password saved/).waitFor();
  assert.equal(page.url(), root + "/admin");
  await page.fill("input[name=password]", "mock-new-password");
  await click("Sign in");
  await page.getByText(/Tasks & subscriptions/).click();
  await page.getByText("Task · QA review", { exact: false }).first().waitFor();
  await click("Support");
  await page.getByText("We are reviewing").waitFor();
  await click("Enquiries");
  assert.equal(await page.getByLabel("Lead stage").inputValue(), "Contacted");
  await click("Invoices");
  await page.locator("summary").filter({ hasText: "Issue invoice" }).click();
  await page.locator("select[name=project]:visible").selectOption("sample");
  await page.getByLabel("Invoice reference").fill("TEST-01");
  await page.getByLabel("Amount (BDT)").fill("123.45");
  await page.locator("input[name=due]").fill("2029-01-02");
  const invoiceRequest = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().includes("/rest/v1/invoices"),
  );
  await click("Issue invoice");
  assert.equal((await invoiceRequest).postDataJSON().amount_paisa, 12345);
  await page.getByText("Saved", { exact: true }).waitFor();
  await click("Analytics");
  await page.getByText("Visitor activity").waitFor();
  await page.getByText("Dhaka, BD").first().waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("SEO");
  await page.getByLabel(/Page title/).fill("Studio search test");
  await page.getByLabel("Google Search Console").fill("valid_Token-123");
  await page.getByText("Studio search test", { exact: true }).waitFor();
  await click("Save SEO settings");
  await page.getByText(/Saved. Public caches/).waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Site settings");
  await page.getByLabel("Support email").fill("contact@example.org");
  await page.getByLabel("Office phone").fill("+8801712345678");
  await page.getByLabel("WhatsApp").fill("+8801712345678");
  await page.getByLabel("Office address").fill("Dhaka & Co");
  await click("Preview changes");
  await page.locator('a[href="tel:+8801712345678"]').waitFor();
  await page.locator('a[href="https://wa.me/8801712345678"]').waitFor();
  await page.locator('a[href$="Dhaka%20%26%20Co"]').waitFor();
  await page
    .getByText("contact@example.org", { exact: false })
    .first()
    .waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Edit again");
  await page.route("**/rest/v1/rpc/studio_owner", (r) =>
    r.fulfill({ json: false }),
  );
  await page.reload({ waitUntil: "networkidle" });
  await page
    .getByText(/Access denied\.|This account has no studio access\./)
    .waitFor();
  assert.equal(await page.getByText("Site settings").count(), 0);
  await page.goto(root + "/portal", { waitUntil: "networkidle" });
  await click("Invoices");
  await page.getByText("Billing profile", { exact: true }).click();
  await page.getByLabel("Billing address").fill("Example address");
  await page.getByText(/Paid orders & receipts/).click();
  await page.getByLabel("Payment month (Dhaka)").selectOption("2026-12");
  await page.getByText(/Receipt #108/).waitFor();
  await page.getByText(/Request renewal · Starter/).waitFor();
  assert.equal(await page.getByText("Activate subscription").count(), 0);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Security and sign-in UI checks passed");
} finally {
  await b.close();
}
