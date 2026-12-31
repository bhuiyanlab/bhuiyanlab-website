import { cache } from "react";
import type { Metadata } from "next";
import {
  base,
  defaults,
  entries,
  metaFor,
  type Entry,
  type Config,
} from "./discovery";
async function read(path: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  const response = await fetch(url + "/rest/v1/" + path, {
    headers: { apikey: key },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw Error("Public catalogue unavailable");
  const rows = await response.json();
  if (!Array.isArray(rows)) throw Error("Invalid public catalogue");
  return rows;
}
export const settings = cache(async (): Promise<Config> => ({
  ...defaults,
  ...(
    await read(
      "search_settings?select=title,description,google,bing,profiles,overrides&limit=1",
    ).catch(() => [])
  )[0],
}));
export const catalogue = cache(async () =>
  entries(
    ...(await Promise.all([
      read(
        "studio_offers?select=id,title,description,platform,price&active=eq.true&order=id",
      ),
      read(
        "software_releases?select=id,title,description,platform,version,bytes&active=eq.true&offer_id=is.null&order=id",
      ),
    ])),
  ),
);
export async function metadataFor(e?: Entry): Promise<Metadata> {
  const c = await settings(),
    { title, description, url } = metaFor(c, e);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "BhuiyanLab",
      title,
      description,
      url,
      images: [base + "/bhuiyanlab.png"],
    },
    twitter: {
      card: "summary",
      title,
      description,
      images: [base + "/bhuiyanlab.png"],
    },
    ...(!e
      ? {
          verification: {
            google: c.google || undefined,
            other: c.bing ? { "msvalidate.01": c.bing } : undefined,
          },
        }
      : {}),
  };
}
export async function Schema({ entry: e }: { entry?: Entry }) {
  const c = await settings(),
    { url } = metaFor(c, e);
  const org = {
    "@type": "Organization",
    "@id": base + "/#organization",
    name: "BhuiyanLab",
    url: base + "/",
    logo: base + "/bhuiyanlab.png",
    sameAs: c.profiles.split(/\s+/).filter((v) => /^https:\/\//.test(v)),
  };
  const graph: object[] = [
    org,
    {
      "@type": "WebSite",
      "@id": base + "/#website",
      name: "BhuiyanLab",
      url: base + "/",
      publisher: { "@id": org["@id"] },
    },
  ];
  if (e)
    graph.push(
      {
        "@type": e.platform ? "SoftwareApplication" : "Service",
        name: e.name,
        url,
        description: e.intro,
        operatingSystem: e.platform,
        softwareVersion: e.version,
        provider: { "@id": org["@id"] },
        ...(e.price != null
          ? {
              offers: {
                "@type": "Offer",
                priceCurrency: "BDT",
                price: e.price,
                url,
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "BhuiyanLab",
            item: base + "/",
          },
          { "@type": "ListItem", position: 2, name: e.name, item: url },
        ],
      },
    );
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": graph,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
