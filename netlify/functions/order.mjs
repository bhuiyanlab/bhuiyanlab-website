export const config = {
  path: "/api/order",
  rateLimit: { windowLimit: 8, windowSize: 60, aggregateBy: ["ip"] },
};
export default async function order(req) {
  const reply = (status, data = {}) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  if (req.method !== "POST") return reply(405);
  if (
    ![
      "https://bhuiyanlab.com",
      "https://www.bhuiyanlab.com",
      "https://bhuiyanlab.netlify.app",
    ].includes(req.headers.get("origin"))
  )
    return reply(403);
  if (req.headers.get("content-type") !== "application/json") return reply(415);
  const size = Number(req.headers.get("content-length"));
  if (!(size > 0 && size <= 8192)) return reply(413);
  const v = await req.json().catch(() => null);
  const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  if (
    !v ||
    Object.keys(v).length !== 6 ||
    !uuid.test(v.request_key) ||
    !uuid.test(v.offer_id) ||
    !["buyer", "details", "person"].every((k) => typeof v[k] === "string") ||
    !(v.shown_price === null || Number.isSafeInteger(v.shown_price))
  )
    return reply(400);
  const r = await fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/rpc/submit_order",
    {
      method: "POST",
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        request_key: v.request_key,
        offer_id: v.offer_id,
        buyer: v.buyer,
        details: v.details,
        person: v.person,
        shown_price: v.shown_price,
        secret: process.env.STUDIO_WRITE_KEY,
      }),
    },
  );
  return r.ok ? reply(201, await r.json()) : reply(r.status < 500 ? 400 : 503);
}
