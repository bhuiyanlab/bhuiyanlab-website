import Home from "./home";
import { catalogue, metadataFor, Schema } from "./discovery-server";
import { services } from "./discovery";
export const revalidate = 300;
export async function generateMetadata() {
  return metadataFor();
}
export default async function Page() {
  const list = await catalogue().catch(() => services);
  return (
    <>
      <Schema />
      <Home
        directory={
          <section className="directory">
            <h3>Explore services and software</h3>
            <div>
              {list.map((item) => (
                <a key={item.slug} href={"/explore/" + item.slug}>
                  {item.name}
                  {item.platform ? " · " + item.platform : ""}
                  {item.version ? " v" + item.version : ""} ↗
                </a>
              ))}
            </div>
          </section>
        }
      />
    </>
  );
}
