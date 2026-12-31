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
    Number(req.headers.get("content-length")) <= 1024
  ))
    return fail(413);
  const obj = await req.json().catch(() => null);
  if (
    !obj ||
    Object.keys(obj).some(
      (k) => !["id", "action", "source", "host", "detail"].includes(k),
    ) ||
    ![
      "Home",
      "Detail page",
      "Campaign",
      "Services",
      "Commerce",
      "Process",
      "Project enquiry",
      "Email draft",
      "Contact",
      "Portal",
      "Admin",
      "Demo",
      "Product search",
      "Section view",
      "Product view",
      "Order opened",
      "Order submitted",
      "Download opened",
      "Form submitted",
      "File received",
      "Filter",
      "Portal tab",
    ].includes(obj.action) ||
    !["Direct", "Search", "Social", "Referral", "Internal"].includes(
      obj.source,
    ) ||
    typeof obj.id !== "string" ||
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(obj.id)
  )
    return fail(400);
  const { city, subdivision, country } = context.geo || {};
  const result = await fetch(
    process.env.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/rpc/record_visit_detail",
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
        event_detail:
          typeof obj.detail === "string" &&
          !/[@:/]|(?:[0-9০-৯][ .-]*){6}/u.test(obj.detail)
            ? obj.detail.slice(0, 100)
            : "",
        visitor_ip: context.ip || null,
        hostname:
          typeof obj.host === "string" && /^[a-z0-9.-]{1,180}$/i.test(obj.host)
            ? obj.host
            : "",
        agent_name: browser(req.headers.get("user-agent") || ""),
        area:
          [
            ...new Set([
              city,
              subdivision?.name,
              country?.name || country?.code,
            ]),
          ]
            .filter(Boolean)
            .join(", ") || "Unknown",
        origin_name: obj.source,
        device_kind: /mobile|android/i.test(req.headers.get("user-agent"))
          ? "Mobile"
          : "Desktop",
      }),
    },
  );
  return fail(result.ok ? 204 : 502);
}

function browser(ua) {
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad/i.test(ua)
      ? "iOS"
      : /Windows/i.test(ua)
        ? "Windows"
        : /Macintosh/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "Unknown OS";
  const name = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox|FxiOS/.test(ua)
      ? "Firefox"
      : /Chrome|CriOS/.test(ua)
        ? "Chrome"
        : /Safari/.test(ua)
          ? "Safari"
          : "Other";
  return name + " · " + os;
}
