import { createClient } from "@supabase/supabase-js";
const fail = (status: number) => Response.json({ error: true }, { status });
const uuid = /^[a-f0-9-]{36}$/;
export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return fail(503);
  if (
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 2048
  )
    return fail(400);
  const body = await req.json().catch(() => null);
  if (!body || typeof body.id !== "string" || !uuid.test(body.id))
    return fail(400);
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (body.confirm === true) {
    const r = await client
      .from("download_receipts")
      .update({ confirmed_at: new Date().toISOString() })
      .eq("id", body.id)
      .is("confirmed_at", null)
      .select("id")
      .single();
    return r.error ? fail(400) : new Response(null, { status: 204 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "",
    email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (
    body.consent !== true ||
    name.length < 2 ||
    name.length > 80 ||
    email.length > 254 ||
    !/^\S+@[^@\s]+\.[^@\s]+$/.test(email)
  )
    return fail(400);
  const { data: app } = await client
    .from("software_releases")
    .select("id,path,offer_id")
    .eq("id", body.id)
    .eq("active", true)
    .single();
  if (!app) return fail(404);
  if (app.offer_id) {
    const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
    if (!token || typeof body.order !== "string" || !uuid.test(body.order))
      return fail(403);
    const {
      data: { user },
    } = await client.auth.getUser(token);
    if (!user?.email_confirmed_at || user.email?.toLowerCase() !== email)
      return fail(403);
    const { data: sale } = await client
      .from("studio_orders")
      .select("id")
      .eq("id", body.order)
      .eq("offer_id", app.offer_id)
      .eq("email", email)
      .eq("state", "Delivered")
      .eq("delivery", "app:" + app.id)
      .not("paid_at", "is", null)
      .single();
    if (!sale) return fail(403);
  }
  const { data: link } = await client.storage
    .from("studio-installers")
    .createSignedUrl(app.path, 120);
  if (!link) return fail(503);
  const { data: receipt } = await client
    .from("download_receipts")
    .insert({ release_id: app.id, name, email })
    .select("id")
    .single();
  if (!receipt) return fail(503);
  return Response.json(
    { url: link.signedUrl, id: receipt.id },
    { headers: { "Cache-Control": "no-store" } },
  );
}
