"use client";
import { useState, useEffect, useContext, createContext } from "react";
import { createClient } from "@supabase/supabase-js";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = url && key ? createClient(url, key) : null;
const defaults = {
  company: "BhuiyanLab",
  credit: "BhuiyanLab",
  email: "support@bhuiyanlab.com",
  facebook: "",
  linkedin: "",
  phone: "",
  whatsapp: "",
  address: "",
  hours: "",
  availability: "Available for new projects",
  headline: "Software for your next",
  accent: "big move.",
  intro:
    "We build custom websites, mobile apps and business software, and keep your online store running.",
  cta: "Start a project",
  web: "Fast, accessible websites and portals built around your business.",
  mobile: "Android and iOS apps, from the first prototype to release.",
  custom: "Inventory, reporting and internal tools that fit your workflow.",
  commerce: "A branded storefront with hosting, updates and support.",
  product: "Bhuiyan Commerce",
  offer:
    "Run your own store on a subscription. Manage products, orders and customers from one dashboard. We handle the server, backups and updates.",
  steps1: "Define the scope, budget and timeline",
  steps2: "Review a working prototype",
  steps3: "Launch, monitor and maintain",
  portal: "Client portal",
  welcome: "Track your projects, invoices and support requests here.",
};
type Settings = typeof defaults;
type Key = keyof Settings;
const Site = createContext({
  content: defaults,
  revision: 0,
  apply: (_v: Settings, _n: number) => {},
});
export const useSite = () => useContext(Site).content;
export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [state, S] = useState({ content: defaults, revision: 0 });
  function apply(content: Settings, revision: number) {
    S((prev) =>
      prev.revision >= revision
        ? prev
        : { content: { ...defaults, ...content }, revision },
    );
  }
  useEffect(() => {
    async function load() {
      const result = await db
        ?.from("site_content")
        .select("content,revision")
        .single();
      if (result?.data) apply(result.data.content, result.data.revision);
    }
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  return (
    <Site.Provider value={{ ...state, apply }}>
      {children}
      <div className="studioCredit">
        Developed by <a href="https://bhuiyanlab.com">{state.content.credit}</a>
      </div>
    </Site.Provider>
  );
}
const groups = [
  [
    "Identity & contact",
    "company",
    "credit",
    "email",
    "facebook",
    "linkedin",
    "phone",
    "whatsapp",
    "address",
    "hours",
  ],
  ["Homepage", "availability", "headline", "accent", "intro", "cta"],
  ["Service descriptions", "web", "mobile", "custom", "commerce"],
  ["Managed software", "product", "offer"],
  ["Process", "steps1", "steps2", "steps3"],
  ["Client portal", "portal", "welcome"],
] as const;
const labels = [
  "Company name",
  "Developer credit",
  "Support email",
  "Facebook page",
  "LinkedIn page",
  "Office phone",
  "WhatsApp",
  "Office address",
  "Business hours & time zone",
  "Availability",
  "Headline",
  "Highlighted text",
  "Introduction",
  "Main button",
  "Web development",
  "Mobile apps",
  "Custom software",
  "Managed commerce",
  "Product name",
  "Product description",
  "Step one",
  "Step two",
  "Step three",
  "Portal title",
  "Client greeting",
];
export function SiteEditor() {
  const { revision, content, apply } = useContext(Site);
  const [draft, D] = useState(content),
    [base, R] = useState(revision),
    [preview, P] = useState(false),
    [busy, B] = useState(false),
    [status, M] = useState(""),
    [history, H] = useState<
      { revision: number; content: Settings; saved_at: string }[]
    >([]);
  useEffect(() => {
    if (!base && revision) {
      D(content);
      R(revision);
    }
  }, [revision, content, base]);
  useEffect(() => {
    db?.from("site_versions")
      .select("*")
      .order("revision", { ascending: false })
      .limit(10)
      .then((r) => H(r.data || []));
  }, [revision]);
  if (!base)
    return <p>Waiting for published settings. Refresh if unavailable.</p>;
  async function publish() {
    if (!db || busy) return;
    B(true);
    const { data, error } = await db.rpc("publish_site", {
      expected: base,
      changes: draft,
    });
    B(false);
    if (error) {
      M("Publish failed. Check values and reload to see the current version.");
      return;
    }
    apply(draft, data);
    R(data);
    P(false);
    M("Published version " + data + ". Changes appear on reload.");
  }
  return (
    <div className="editor">
      <div className="row">
        <b>Live · v{revision}</b>
        <a href="/" target="_blank" rel="noopener">
          Open website ↗
        </a>
      </div>
      <p>
        Only publish public information. Changing the support address does not
        create a mailbox. Full Facebook and LinkedIn URLs, phone, WhatsApp,
        address and hours are optional. Include the country code without spaces.
        Clear a field to hide it.
      </p>
      {!preview ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            P(true);
            M("");
          }}
        >
          {groups.map(([title, ...items]) => (
            <fieldset key={title}>
              <legend>{title}</legend>
              {items.map((k) => {
                const key = k as Key;
                const props = {
                  value: draft[key],
                  required: ![
                    "facebook",
                    "linkedin",
                    "phone",
                    "whatsapp",
                    "address",
                    "hours",
                  ].includes(key),
                  maxLength: ["facebook", "linkedin"].includes(key)
                    ? 250
                    : [
                          "address",
                          "intro",
                          "offer",
                          "welcome",
                          "web",
                          "custom",
                          "mobile",
                          "commerce",
                        ].includes(key)
                      ? 400
                      : key === "email"
                        ? 254
                        : 80,
                  onChange: (
                    e: React.ChangeEvent<
                      HTMLInputElement | HTMLTextAreaElement
                    >,
                  ) => D({ ...draft, [key]: e.target.value }),
                };
                return (
                  <label key={key}>
                    {labels[Object.keys(defaults).indexOf(key)]}
                    {props.maxLength === 400 ? (
                      <textarea {...props} />
                    ) : (
                      <input
                        placeholder={
                          ["phone", "whatsapp"].includes(key)
                            ? "+8801712345678"
                            : undefined
                        }
                        pattern={
                          key === "facebook"
                            ? "https://(www[.])?facebook[.]com/.+"
                            : key === "linkedin"
                              ? "https://(www[.])?linkedin[.]com/.+"
                              : ["phone", "whatsapp"].includes(key)
                                ? "[+][1-9][0-9]{6,14}"
                                : undefined
                        }
                        title={
                          ["phone", "whatsapp"].includes(key)
                            ? "Enter + and country code followed by digits without spaces"
                            : undefined
                        }
                        type={
                          ["phone", "whatsapp"].includes(key)
                            ? "tel"
                            : key === "email"
                              ? "email"
                              : "text"
                        }
                        {...props}
                      />
                    )}
                  </label>
                );
              })}
            </fieldset>
          ))}
          <button>Preview changes</button>
        </form>
      ) : (
        <section className="review">
          <small>{draft.availability}</small>
          <h2>
            {draft.headline} <em>{draft.accent}</em>
          </h2>
          <p>{draft.intro}</p>
          <strong>{draft.cta}</strong>
          <BusinessContact info={draft} />
          <h3>Review changes</h3>
          {(Object.keys(defaults) as Key[])
            .filter((k) => draft[k] !== content[k])
            .map((k) => (
              <p key={k}>
                <b>{labels[Object.keys(defaults).indexOf(k)]}</b>
                <br />
                {draft[k] || "Removed"}
              </p>
            ))}
          <button disabled={busy} onClick={() => P(false)}>
            Edit again
          </button>{" "}
          <button
            disabled={
              busy ||
              revision !== base ||
              JSON.stringify(draft) === JSON.stringify(content)
            }
            onClick={publish}
          >
            Publish changes
          </button>
        </section>
      )}
      <p role="status">{status}</p>
      {revision !== base && (
        <p>A newer version is available. Reload before publishing.</p>
      )}
      <h3>Version history</h3>
      {!history.length && (
        <p>Earlier versions appear after the first publish.</p>
      )}
      {history.map((v) => (
        <div className="row step" key={v.revision}>
          v{v.revision} · {new Date(v.saved_at).toLocaleString()}
          <button
            disabled={busy}
            onClick={() => {
              D({ ...defaults, ...v.content });
              R(revision);
              P(true);
              M("Review and publish to restore this version.");
            }}
          >
            Review restore
          </button>
        </div>
      ))}
    </div>
  );
}

export function BusinessContact({ info }: { info: Settings }) {
  const { email, phone, whatsapp, address, hours, company } = info;
  return (
    <address className="businessContact" aria-label="Contact details">
      <strong>{company}</strong>
      {info.facebook && (
        <a href={info.facebook} rel="noopener noreferrer" target="_blank">
          Facebook ↗
        </a>
      )}
      {info.linkedin && (
        <a href={info.linkedin} rel="noopener noreferrer" target="_blank">
          LinkedIn ↗
        </a>
      )}
      <a href={"mailto:" + email}>{email}</a>
      {phone && <a href={"tel:" + phone}>Call {phone}</a>}
      {whatsapp && (
        <a
          href={"https://wa.me/" + whatsapp.slice(1)}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp ↗
        </a>
      )}
      {address && (
        <a
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(address)
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          {address} ↗
        </a>
      )}
      {hours && <span>{hours}</span>}
    </address>
  );
}
