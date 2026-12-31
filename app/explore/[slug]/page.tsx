import { notFound } from "next/navigation";
import { services } from "../../discovery";
import { catalogue, metadataFor, Schema } from "../../discovery-server";
import { Catalogue } from "../../orders";
import Brand from "../../brand";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;
async function entry({ params }: Props) {
  const { slug } = await params;
  return (
    services.find((e) => e.slug === slug) ||
    (await catalogue()).find((e) => e.slug === slug) ||
    notFound()
  );
}
export async function generateMetadata(props: Props) {
  return metadataFor(await entry(props));
}
export default async function Page(props: Props) {
  const e = await entry(props);
  return (
    <>
      <Schema entry={e} />
      <header>
        <div className="wrap row">
          <Brand />
          <a href="/#orders">Products &amp; pricing</a>
        </div>
      </header>
      <main className="wrap detailPage">
        <a href="/">← Home</a>
        <p>
          {e.platform || "Studio services"} {e.version && " · v" + e.version}
        </p>
        <h1>{e.name}</h1>
        <p>{e.intro}</p>
        {e.id ? (
          <>
            <h2>
              {e.price === 0
                ? "Free download"
                : e.price
                  ? "৳" + e.price.toLocaleString("en-BD")
                  : "Request a quote"}
            </h2>
            <Catalogue only={e.id} />
          </>
        ) : (
          <>
            <h2>What to plan</h2>
            <ol>
              {e.points?.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ol>
            <h2>Get a project estimate</h2>
            <p>{e.brief}</p>
            <a className="btn" href="/#services">
              Discuss your project →
            </a>
          </>
        )}
        <section className="directory">
          <h2>Related services</h2>
          <div>
            {services
              .filter((s) => s.slug !== e.slug)
              .map((s) => (
                <a key={s.slug} href={"/explore/" + s.slug}>
                  {s.name} ↗
                </a>
              ))}
          </div>
        </section>
      </main>
    </>
  );
}
