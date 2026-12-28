import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import visit from "./netlify/functions/visit.mjs";
const root = process.env.URL || "http://localhost:3251";
for (const [method, origin, type, body, status] of [
  ["GET", "https://bhuiyanlab.com", "application/json", undefined, 405],
  ["POST", "https://example.org", "application/json", "{}", 403],
  ["POST", "https://bhuiyanlab.com", "multipart/form-data", "data", 415],
  ["POST", "https://bhuiyanlab.com", "application/json", "x".repeat(513), 413],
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
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  await page.route("**/api/visit", (r) => r.fulfill({ status: 204 }));
  await page.route("**/auth/v1/**", (r) =>
    r.fulfill({
      status: r.request().url().includes("recover") ? 200 : 400,
      json: { message: "test" },
    }),
  );
  await page.goto(root + "/admin", { waitUntil: "networkidle" });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.fill("input[type=email]", "owner@example.org");
  await page.fill("input[name=password]", "test-only");
  await click("Sign in");
  await page.getByText(/Sign-in failed/).waitFor();
  await click("Set or reset password");
  await click("Send setup email");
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
  await click("Back to sign in");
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
      json: r.request().url().includes("/token")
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
  await page.fill("input[name=password]", "fixture");
  await click("Sign in");
  await click("Analytics");
  await page.getByText("Visitor activity").waitFor();
  await page.getByText("Dhaka, BD").first().waitFor();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Security and sign-in UI checks passed");
} finally {
  await b.close();
}
