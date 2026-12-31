"use client";
import { useEffect, useState } from "react";
import { db } from "./site";
import {
  base,
  defaults,
  entries,
  metaFor,
  services,
  type Config,
} from "./discovery";
export default function SearchEditor() {
  const [config, set] = useState<Config>(defaults),
    [list, pages] = useState(services),
    [rev, revision] = useState(0),
    [slug, select] = useState(""),
    [message, note] = useState("Loading settings…"),
    [busy, lock] = useState(false),
    [source, channel] = useState("linkedin");
  useEffect(() => {
    if (!db) return;
    let live = true;
    Promise.all([
      db.from("search_settings").select("*").eq("id", 1).single(),
      db
        .from("studio_offers")
        .select("id,title,description,platform,price")
        .eq("active", true),
      db
        .from("software_releases")
        .select("id,title,description,platform,version")
        .eq("active", true)
        .is("offer_id", null),
    ]).then(([s, o, a]) => {
      if (!live) return;
      if (s.error || o.error || a.error)
        return note(
          "Could not load SEO settings. Check migrations and permissions.",
        );
      pages(entries(o.data || [], a.data || []));
      const { id, revision: r, ...data } = s.data;
      set(data);
      revision(r);
      note("");
    });
    return () => {
      live = false;
    };
  }, []);
  const entry = list.find((e) => e.slug === slug),
    preview = metaFor(config, entry),
    fallback = metaFor(defaults, entry);
  const value = entry
    ? config.overrides[slug] || { title: "", description: "" }
    : config;
  function edit(field: "title" | "description", v: string) {
    if (!entry) return set({ ...config, [field]: v });
    set({
      ...config,
      overrides: {
        ...config.overrides,
        [slug]: {
          title: value.title,
          description: value.description,
          [field]: v,
        },
      },
    });
  }
  const duplicates =
    list.filter(
      (e) => e.slug !== slug && metaFor(config, e).title === preview.title,
    ).length + (entry && metaFor(config).title === preview.title ? 1 : 0);
  const share =
    preview.url +
    "?utm_source=" +
    source +
    "&utm_medium=referral&utm_campaign=studio";
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      note("Copied.");
    } catch {
      note("Select and copy the link manually.");
    }
  }
  async function save() {
    if (!db || !rev || busy) return;
    const links = config.profiles.split(/\s+/).filter(Boolean);
    if (
      links.some((s) => {
        try {
          const u = new URL(s);
          return (
            u.protocol !== "https:" ||
            !!u.username ||
            !!u.password ||
            !!u.search
          );
        } catch {
          return true;
        }
      })
    )
      return note("Use public HTTPS profile links without query strings.");
    lock(true);
    const res = await db
      .from("search_settings")
      .update({
        ...config,
        profiles: [...new Set(links)].join("\n"),
        revision: rev + 1,
      })
      .eq("id", 1)
      .eq("revision", rev)
      .select("revision")
      .single();
    lock(false);
    if (res.error)
      return note(
        "Could not save. Check access and reload before editing a newer revision.",
      );
    revision(rev + 1);
    note(
      "Saved. Public caches refresh after five minutes. Search engines recrawl on their own schedule.",
    );
  }
  return (
    <div className="seoPanel">
      <div className="row">
        <strong>{list.length + 1} public pages</strong>
        <a href="/sitemap.xml" target="_blank" rel="noreferrer">
          View sitemap ↗
        </a>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <fieldset disabled={!rev || busy}>
          <label>
            Page
            <select value={slug} onChange={(e) => select(e.target.value)}>
              <option value="">Homepage</option>
              {list.map((e) => (
                <option key={e.slug} value={e.slug}>
                  {e.name} {e.platform} {e.version}
                </option>
              ))}
            </select>
          </label>
          <label>
            Page title · {preview.title.length} characters
            <input
              maxLength={100}
              placeholder={fallback.title}
              value={value.title}
              onChange={(e) => edit("title", e.target.value)}
            />
          </label>
          <label>
            Search description · {preview.description.length} characters
            <textarea
              maxLength={300}
              placeholder={fallback.description}
              value={value.description}
              onChange={(e) => edit("description", e.target.value)}
            />
          </label>
          <p>
            Leave blank to use the page defaults. Check the preview before
            saving.
          </p>
          <section className="serp">
            <small>{preview.url}</small>
            <h3>{preview.title}</h3>
            <p>{preview.description}</p>
          </section>
          {!!duplicates && (
            <p role="alert">
              Another page uses this title. Make it specific to this page.
            </p>
          )}
          {preview.description.length < 65 && (
            <p>
              Consider adding the audience, benefit or platform to the
              description.
            </p>
          )}
          <h3>Search engine verification</h3>
          <p>
            Paste only public meta tag values. Never paste a password or API
            key.
          </p>
          {(["google", "bing"] as const).map((k) => (
            <label key={k}>
              {k === "google"
                ? "Google Search Console"
                : "Bing Webmaster Tools"}
              <input
                pattern={"^[a-zA-Z0-9_\\-]*$"}
                maxLength={180}
                value={config[k]}
                onChange={(e) => set({ ...config, [k]: e.target.value.trim() })}
              />
            </label>
          ))}
          <label>
            Official BhuiyanLab social profiles · one HTTPS URL per line
            <textarea
              value={config.profiles}
              maxLength={2000}
              onChange={(e) => set({ ...config, profiles: e.target.value })}
            />
          </label>
          <button>Save SEO settings</button>
        </fieldset>
      </form>
      <p role="status">{message}</p>
      <h3>Share and measure</h3>
      <label>
        Referral source
        <select value={source} onChange={(e) => channel(e.target.value)}>
          {["linkedin", "facebook", "partner", "newsletter", "directory"].map(
            (k) => (
              <option key={k}>{k}</option>
            ),
          )}
        </select>
      </label>
      <p data-copy="">{share}</p>
      <div className="row">
        <button onClick={() => copy(share)}>Copy campaign link</button>
        <button
          onClick={() =>
            copy(preview.title + "\n" + preview.description + "\n" + share)
          }
        >
          Copy post
        </button>
      </div>
      <p>
        Share the canonical URL with relevant clients and partners for a project
        credit. Use tagged links in campaigns to see their source in Analytics.
      </p>
      <button onClick={() => copy(preview.url)}>Copy canonical URL</button>
      <h3>Indexing tools</h3>
      <p>
        After verification, submit {base}/sitemap.xml and review indexing
        reports.
      </p>
      <div className="row">
        <a
          href="https://search.google.com/search-console"
          target="_blank"
          rel="noreferrer"
        >
          Google Search Console ↗
        </a>
        <a
          href="https://www.bing.com/webmasters/"
          target="_blank"
          rel="noreferrer"
        >
          Bing Webmaster Tools ↗
        </a>
      </div>
    </div>
  );
}
