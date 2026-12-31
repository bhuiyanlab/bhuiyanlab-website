import assert from "node:assert/strict";
const base = process.env.URL || "http://127.0.0.1:3399";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use local fixtures");
async function get(path) {
  const res = await fetch(base + path, {
    headers: { "User-Agent": "Googlebot" },
  });
  assert.equal(res.status, 200, path);
  return res.text();
}
const map = await get("/sitemap.xml");
assert(!/portal|admin|demo\/|api\//.test(map));
const paths = [
  ...map.matchAll(/<loc>https:\/\/bhuiyanlab\.com([^<]*)<\/loc>/g),
].map((m) => m[1]);
assert.equal(paths.length, 7);
assert(
  (await get("/robots.txt")).includes(
    "Sitemap: https://bhuiyanlab.com/sitemap.xml",
  ),
);
for (const path of paths) {
  const html = await get(path);
  assert(
    html.includes('rel="canonical" href="https://bhuiyanlab.com' + path + '"'),
    path,
  );
  assert(html.includes('property="og:title"'), path);
  const data = JSON.parse(
    html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1],
  );
  assert(data["@graph"].some((d) => d["@type"] === "Organization"));
  if (path === "/")
    assert(html.includes("test-token") && html.includes("BING123"));
  if (path.endsWith("managed-ecommerce"))
    assert(html.includes("Demo shop title"));
  if (path.endsWith("offer-b"))
    assert(data["@graph"].some((d) => d.offers?.price === 500));
  if (path.endsWith("app-a"))
    assert(data["@graph"].some((d) => d.offers?.price === 0));
}
for (const path of ["/admin", "/portal"])
  assert((await get(path)).includes("noindex"));
const hidden = await fetch(base + "/explore/app-hidden", {
  headers: { "User-Agent": "Googlebot" },
});
assert(
  hidden.status === 404 ||
    (hidden.ok && (await hidden.text()).includes("noindex")),
);
console.log("Search metadata, sitemap and structured data checks passed");
