import type { MetadataRoute } from "next";
import { base } from "./discovery";
import { catalogue } from "./discovery-server";
export const revalidate = 300;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return [
    { url: base + "/" },
    ...(await catalogue()).map((e) => ({ url: base + "/explore/" + e.slug })),
  ];
}
