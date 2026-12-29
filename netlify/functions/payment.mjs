export const config = {
  path: "/api/payment",
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip"] },
};
const site = "https://bhuiyanlab.com";
const api = "https://yfmjvhlhmkjouavblmcm.supabase.co";
const reply = (status, data = {}) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
async function json(url, opts = {}) {
  const result = await fetch(url, {
    ...opts,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error("Upstream error");
  const body = await result.text();
  return body ? JSON.parse(body) : null;
}
export default async function payment(req) {
  const {
    SSLCOMMERZ_STORE_ID: store_id,
    SSLCOMMERZ_STORE_PASSWORD: store_passwd,
    SSLCOMMERZ_MODE: mode,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: apikey,
    SUPABASE_SERVICE_ROLE_KEY: serverKey,
    STUDIO_WRITE_KEY: secret,
  } = process.env;
  const enabled = Boolean(
    store_id &&
    store_passwd &&
    secret &&
    serverKey &&
    apikey &&
    mode === "live",
  );
  if (req.method === "GET") return reply(200, { enabled });
  if (req.method !== "POST") return reply(405);
  if (!enabled) return reply(503);
  const host = "https://securepay.sslcommerz.com";
  const path = new URL(req.url);
  const headers = { apikey, "Content-Type": "application/json" };
  if (Number(req.headers.get("content-length")) > 16384) return reply(413);
  try {
    if (path.searchParams.has("return"))
      return Response.redirect(site + "/portal", 303);
    if (path.searchParams.has("notify")) {
      const data = new URLSearchParams(await req.text());
      const val_id = data.get("val_id");
      if (!val_id || !/^[-a-zA-Z0-9_]{1,100}$/.test(val_id)) return reply(400);
      const v = await json(
        host +
          "/validator/api/validationserverAPI.php?" +
          new URLSearchParams({
            store_id,
            store_passwd,
            val_id,
            format: "json",
            v: "1",
          }),
      );
      if (
        !["VALID", "VALIDATED"].includes(v.status) ||
        v.currency !== "BDT" ||
        String(v.risk_level) !== "0" ||
        v.val_id !== val_id ||
        !/^BL[A-Za-z0-9_-]{22}$/.test(v.tran_id) ||
        !/^\d+(\.\d{1,2})?$/.test(v.amount)
      )
        return reply(400);
      const hex = Buffer.from(v.tran_id.slice(2), "base64url").toString("hex");
      const target = hex.replace(
        /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
        "$1-$2-$3-$4-$5",
      );
      await json(api + "/rest/v1/rpc/settle_invoice", {
        method: "POST",
        headers: {
          ...headers,
          apikey: serverKey,
          Authorization: "Bearer " + serverKey,
        },
        body: JSON.stringify({
          target,
          secret,
          validation: val_id,
          paisa: Math.round(Number(v.amount) * 100),
        }),
      });
      return reply(200);
    }
    if (
      req.headers.get("origin") !== site ||
      !req.headers.get("authorization")?.startsWith("Bearer ")
    )
      return reply(403);
    const { id } = await req.json();
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))
      return reply(400);
    const auth = {
      ...headers,
      Authorization: req.headers.get("authorization"),
    };
    const [user, rows, profiles] = await Promise.all([
      json(api + "/auth/v1/user", { headers: auth }),
      json(
        api +
          "/rest/v1/invoices?select=amount_paisa&id=eq." +
          id +
          "&paid_at=is.null",
        { headers: auth },
      ),
      json(
        api +
          "/rest/v1/billing_profiles?select=business,address,phone,client_id",
        { headers: auth },
      ),
    ]);
    const profile = profiles.find((p) => p.client_id === user.id);
    if (
      !profile?.phone ||
      !user.email ||
      !user.email_confirmed_at ||
      !rows[0]?.amount_paisa
    )
      return reply(422);
    const portal = site + "/api/payment?return=1";
    const result = await json(host + "/gwprocess/v4/api.php", {
      method: "POST",
      body: new URLSearchParams({
        store_id,
        store_passwd,
        tran_id:
          "BL" +
          Buffer.from(id.replaceAll("-", ""), "hex").toString("base64url"),
        total_amount: (rows[0].amount_paisa / 100).toFixed(2),
        currency: "BDT",
        success_url: portal,
        fail_url: portal,
        cancel_url: portal,
        ipn_url: site + "/api/payment?notify=1",
        shipping_method: "NO",
        product_name: "BhuiyanLab invoice",
        product_category: "Software",
        product_profile: "non-physical-goods",
        cus_name: profile.business,
        cus_email: user.email,
        cus_add1: profile.address,
        cus_phone: profile.phone,
        cus_city: "N/A",
        cus_country: "Bangladesh",
      }),
    });
    if (
      result.status !== "SUCCESS" ||
      new URL(result.GatewayPageURL).origin !== host
    )
      return reply(502);
    return reply(200, { url: result.GatewayPageURL });
  } catch {
    return reply(502);
  }
}
