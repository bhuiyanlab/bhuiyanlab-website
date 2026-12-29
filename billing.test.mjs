import assert from "node:assert/strict";
import payment from "./netlify/functions/payment.mjs";
import { allRows } from "./app/records.ts";
const start = performance.now();
const data = Array.from({ length: 50235 }, (_, i) => ({ id: i }));
const read = await allRows(async (a, b) => ({
  data: data.slice(a, b + 1),
  error: null,
}));
assert.deepEqual(read.data, data);
console.log(
  "Synthetic paging 50235 rows, ms",
  Math.round(performance.now() - start),
);
assert.equal(
  (
    await allRows(async (a, b) =>
      a
        ? { data: null, error: "network" }
        : { data: data.slice(a, b + 1), error: null },
    )
  ).data,
  null,
);
const base = "https://bhuiyanlab.com/api/payment";
process.env.SSLCOMMERZ_MODE = "disabled";
assert.equal((await (await payment(new Request(base))).json()).enabled, false);
const id = crypto.randomUUID();
let transaction,
  settled,
  risk = "0";
global.fetch = async (url, opts) => {
  if (url.endsWith("/auth/v1/user"))
    return Response.json({
      id,
      email: "test@example.invalid",
      email_confirmed_at: "yes",
    });
  if (url.includes("/invoices?"))
    return Response.json([{ amount_paisa: 12345 }]);
  if (url.includes("/billing_profiles?"))
    return Response.json([
      { client_id: id, phone: "000", address: "QA", business: "Mock" },
    ]);
  if (url.endsWith("api.php")) {
    assert.equal(opts.body.get("total_amount"), "123.45");
    transaction = opts.body.get("tran_id");
    return Response.json({
      status: "SUCCESS",
      GatewayPageURL: "https://securepay.sslcommerz.com/checkout",
    });
  }
  if (url.includes("validationserverAPI"))
    return Response.json({
      status: "VALID",
      val_id: "test",
      amount: "123.45",
      currency: "BDT",
      risk_level: risk,
      tran_id: transaction,
    });
  if (url.endsWith("settle_invoice")) {
    settled = JSON.parse(opts.body);
    return new Response(null, { status: 204 });
  }
  throw Error("unexpected network call");
};
Object.assign(process.env, {
  SSLCOMMERZ_STORE_ID: "sample",
  SSLCOMMERZ_STORE_PASSWORD: "sample",
  SSLCOMMERZ_MODE: "live",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
  STUDIO_WRITE_KEY: "test",
  SUPABASE_SERVICE_ROLE_KEY: "fixture",
});
const req = () =>
  new Request(base, {
    method: "POST",
    headers: {
      origin: "https://bhuiyanlab.com",
      authorization: "Bearer fixture",
    },
    body: JSON.stringify({ id }),
  });
assert.equal((await payment(req())).status, 200);
const notify = () =>
  payment(
    new Request(base + "?notify=1", { method: "POST", body: "val_id=test" }),
  );
risk = "1";
assert.equal((await notify()).status, 400);
assert.equal(settled, undefined);
risk = "0";
assert.equal((await notify()).status, 200);
assert.equal(settled.target, id);
assert.equal(settled.paisa, 12345);
console.log("Mock payment and risk checks passed");
