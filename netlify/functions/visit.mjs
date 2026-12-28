export const config = {
  path: "/api/visit",
  rateLimit: { windowLimit: 50, windowSize: 60, aggregateBy: ["ip"] },
};
export default async function handler(req, context) {
  const fail = (status) => new Response(null, { status });
  if (req.method !== "POST") return fail(405);
  if (
    ![
      "https://bhuiyanlab.com",
      "https://www.bhuiyanlab.com",
      "https://bhuiyanlab.netlify.app",
    ].includes(req.headers.get("origin"))
  )
    return fail(403);
  if (req.headers.get("content-type") !== "application/json") return fail(415);
  if (!(
    Number(req.headers.get("content-length")) > 0 &&
    Number(req.headers.get("content-length")) <= 512
  ))
    return fail(413);
  const obj = await req.json().catch(() => null);
  if (
    !obj ||
    Object.keys(obj).length !== 3 ||
    ![
      "Home",
      "Services",
      "Commerce",
      "Process",
      "Project enquiry",
      "Email draft",
      "Contact",
      "Portal",
      "Admin",
      "Demo",
    ].includes(obj.action) ||
    !["Direct", "Search", "Social", "Referral", "Internal"].includes(
      obj.source,
    ) ||
    typeof obj.id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(obj.id)
  )
    return fail(400);
  const { city, country } = context.geo || {};
  const result = await fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/rpc/record_visit",
    {
      method: "POST",
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret: process.env.STUDIO_WRITE_KEY,
        session_id: obj.id,
        event_name: obj.action,
        area: [city, country?.code].filter(Boolean).join(", ") || "Unknown",
        origin_name: obj.source,
        device_kind: /mobile|android/i.test(req.headers.get("user-agent"))
          ? "Mobile"
          : "Desktop",
      }),
    },
  );
  return fail(result.ok ? 204 : 502);
}
