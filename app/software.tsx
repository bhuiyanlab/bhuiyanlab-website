"use client";
import { matchesProduct, recordStep } from "./journey";
import { useEffect, useState, useRef } from "react";
import { Download, Monitor, Smartphone, X } from "lucide-react";
import { db } from "./site";
type Release = {
  offer_id?: string | null;
  id: string;
  title: string;
  description: string;
  platform: string;
  version: string;
  bytes: number;
  path: string;
  checksum: string;
  active: boolean;
};
type Receipt = {
  id: string;
  name: string;
  email: string;
  requested_at: string;
  confirmed_at: string | null;
  release_id: string;
};
const size = (n: number) =>
  n < 1048576 ? Math.ceil(n / 1024) + " KB" : (n / 1048576).toFixed(1) + " MB";
const digest = async (file: Blob) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
const post = (data: object, token?: string) =>
  fetch("/api/software", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(data),
  });
type Counts = Record<string, { downloads: number; orders: number }>;
export function useCounts() {
  const [counts, set] = useState<Counts>();
  useEffect(() => {
    let live = true;
    function load() {
      db?.from("software_totals")
        .select("product_id,downloads,orders")
        .then((r) => {
          if (live && r.data)
            set(
              Object.fromEntries(
                r.data.map((row) => [
                  row.product_id,
                  {
                    downloads: Number(row.downloads),
                    orders: Number(row.orders),
                  },
                ]),
              ),
            );
        });
    }
    load();
    window.addEventListener("receipt", load);
    return () => {
      live = false;
      window.removeEventListener("receipt", load);
    };
  }, []);
  return counts;
}
export function Count({
  counts,
  id,
  paid = false,
}: {
  counts?: Counts;
  id: string;
  paid?: boolean;
}) {
  if (!counts) return null;
  const n = counts[id]?.downloads || 0,
    orders = counts[id]?.orders || 0;
  return (
    <small className="downloadCount">
      {paid && (
        <span>
          {orders.toLocaleString("en-US")} paid{" "}
          {orders === 1 ? "order" : "orders"} ·{" "}
        </span>
      )}
      <Download size={14} /> {n.toLocaleString("en-US")}{" "}
      {n === 1 ? "download" : "downloads"}
    </small>
  );
}
function AppCard({
  app,
  email,
  order,
  counts,
}: {
  app: Release;
  email: string;
  order?: string;
  counts?: Counts;
}) {
  const [ready, prepare] = useState<{ url: string; id: string }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, B] = useState(false),
    [message, M] = useState("");
  const Icon = app.platform === "Android" ? Smartphone : Monitor;
  return (
    <article data-product={app.title}>
      <span className="platform">
        <Icon size={18} /> {app.platform}
      </span>
      <h3>{app.title}</h3>
      <p>{app.description}</p>
      <small>
        v{app.version} · {app.path.split(".").pop()?.toUpperCase()} ·{" "}
        {size(app.bytes)}
      </small>
      <details>
        <summary>SHA-256</summary>
        <code data-copy="">{app.checksum}</code>
      </details>
      <Count counts={counts} id={app.offer_id || app.id} />
      <strong>{order ? "Purchased" : "Free"}</strong>
      <button
        onClick={() => {
          M("");
          prepare(undefined);
          recordStep("Download opened", app.title);
          dialog.current?.showModal();
        }}
      >
        Download <Download size={16} />
      </button>
      <dialog
        ref={dialog}
        aria-label={"Download " + app.title}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <button
          className="close"
          aria-label="Close download"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>{app.title}</h2>
        <p>
          {app.platform} · v{app.version} · {size(app.bytes)}
        </p>
        {ready ? (
          <button
            disabled={busy}
            onClick={async () => {
              const { url, id } = ready;
              B(true);
              M("Downloading…");
              try {
                const response = await fetch(url, { cache: "no-store" });
                if (!response.ok) throw Error();
                const file = await response.blob();
                if (
                  file.size !== app.bytes ||
                  (await digest(file)) !== app.checksum
                )
                  throw Error();
                const link = document.createElement("a");
                link.href = URL.createObjectURL(file);
                link.download =
                  (app.title.replace(/[^\p{L}\p{N}_-]+/gu, "-") ||
                    "BhuiyanLab") +
                  "." +
                  app.path.split(".").pop();
                document.body.append(link);
                link.click();
                recordStep("File received", app.title);
                link.remove();
                setTimeout(() => URL.revokeObjectURL(link.href), 60000);
                prepare(undefined);
                M("File verified. Check your browser downloads.");
                if ((await post({ id, confirm: true }).catch(() => null))?.ok)
                  window.dispatchEvent(new Event("receipt"));
              } catch {
                prepare(undefined);
                M("Download failed or expired. Please submit again.");
              } finally {
                B(false);
              }
            }}
          >
            Confirm download
          </button>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget,
                f = new FormData(form);
              B(true);
              M("Preparing download…");
              try {
                const token = order
                  ? (await db?.auth.getSession())?.data.session?.access_token
                  : undefined;
                const r = await post(
                  {
                    order,
                    id: app.id,
                    name: f.get("name"),
                    email: f.get("email"),
                    consent: f.has("consent"),
                  },
                  token,
                );
                if (!r.ok) throw Error();
                const { url, id } = await r.json();
                form.reset();
                prepare({ url, id });
                recordStep("Form submitted", app.title);
                M("Ready. Confirm within two minutes.");
              } catch {
                M(
                  "Download failed. Check your details and connection, then try again.",
                );
              } finally {
                B(false);
              }
            }}
          >
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                minLength={2}
                maxLength={80}
                required
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                defaultValue={email}
                readOnly={!!order}
                autoComplete="email"
                maxLength={254}
                required
              />
            </label>
            <label className="agree">
              <input type="checkbox" name="consent" required /> I agree that
              BhuiyanLab may store my name, email, app version and download
              times as a download record.
            </label>
            <button disabled={busy}>Submit details</button>
          </form>
        )}
        <p role="status">{message}</p>
      </dialog>
    </article>
  );
}
export function FreeApps({
  only,
  query,
  email,
  filter,
  counts,
}: {
  email: string;
  only?: string;
  filter: string;
  query: string;
  counts?: Counts;
}) {
  const [apps, A] = useState<Release[]>(),
    [error, E] = useState(false);
  useEffect(() => {
    let active = true;
    db?.from("software_releases")
      .select("*")
      .eq("active", true)
      .is("offer_id", null)
      .order("created_at", { ascending: false })
      .then((r) => {
        if (active) {
          E(!!r.error);
          A(r.data || []);
        }
      });
    return () => {
      active = false;
    };
  }, []);
  if (filter === "Paid" || filter === "Services") return null;
  if (error)
    return <p role="alert">Free downloads are temporarily unavailable.</p>;
  if (!apps) return <p>Loading apps…</p>;
  const shown = apps
    .filter(
      (a) =>
        (!only || only === a.id) &&
        matchesProduct(query, a.title, a.description, a.platform),
    )
    .filter((a) => ["All", "Free", a.platform].includes(filter));
  if (!shown.length)
    return filter === "Free" ? <p>No matching free apps.</p> : null;
  return (
    <>
      <h3>Free downloads</h3>
      <div className="offerGrid">
        {shown.map((app) => (
          <AppCard counts={counts} key={app.id} app={app} email={email} />
        ))}
      </div>
    </>
  );
}
export function PaidDelivery({
  admin,
  order,
  email,
  delivery,
  deliver,
  offer,
}: {
  offer?: string | null;
  admin: boolean;
  order: string;
  email: string;
  delivery?: string | null;
  deliver?: (f: FormData) => void;
}) {
  const [apps, A] = useState<Release[]>([]);
  useEffect(() => {
    if (!db) return;
    let q = db
      .from("software_releases")
      .select("*")
      .eq("active", true)
      .not("offer_id", "is", null);
    if (offer) q = q.eq("offer_id", offer);
    if (delivery) q = q.eq("id", delivery.slice(4));
    q.then((r) => A(r.data || []));
  }, [delivery, offer]);
  if (delivery)
    return apps[0] ? (
      <div className="catalogue">
        <AppCard app={apps[0]} email={email} order={order} />
      </div>
    ) : (
      <p>Installer unavailable. Contact the studio.</p>
    );
  if (!admin || !apps.length) return null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (confirm("Release this installer to " + email + "?")) deliver?.(f);
      }}
    >
      <label>
        Deliver a paid installer
        <select name="note" required defaultValue="">
          <option value="">Choose the purchased version</option>
          {apps.map((a) => (
            <option key={a.id} value={"app:" + a.id}>
              {a.offer_id ? "Paid" : "Free"} · {a.title} · {a.platform} · v
              {a.version}
            </option>
          ))}
        </select>
      </label>
      <button>Release installer to buyer</button>
    </form>
  );
}
export function DownloadManager({
  offers,
}: {
  offers: {
    id: string;
    title: string;
    platform?: string | null;
    price: number | null;
  }[];
}) {
  const [product, setProduct] = useState("");
  const chosen = offers.find((o) => o.id === product);
  const [apps, A] = useState<Release[]>([]),
    [rows, R] = useState<Receipt[]>([]),
    [page, P] = useState(0),
    [version, V] = useState(0),
    [busy, B] = useState(false),
    [message, M] = useState(""),
    [platform, S] = useState("Android");
  const refresh = () => V((n) => n + 1);
  useEffect(() => {
    if (!db) return;
    let active = true;
    Promise.all([
      db
        .from("software_releases")
        .select("*")
        .order("created_at", { ascending: false }),
      db
        .from("download_receipts")
        .select("*")
        .order("requested_at", { ascending: false })
        .range(page * 20, page * 20 + 20),
    ]).then(([a, r]) => {
      if (!active) return;
      if (a.error || r.error) return M("Could not load download records.");
      A(a.data || []);
      R(r.data || []);
    });
    return () => {
      active = false;
    };
  }, [page, version]);
  return (
    <details className="downloads">
      <summary>Software files & download records</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!db || busy) return;
          const form = e.currentTarget,
            f = new FormData(form),
            file = f.get("file");
          if (
            !(file instanceof File) ||
            !file.size ||
            file.size > 52428800 ||
            !(platform === "Android" ? /\.apk$/i : /\.(exe|msi)$/i).test(
              file.name,
            )
          )
            return M("Choose a compatible file up to 50 MB.");
          const ext = file.name.split(".").pop()!.toLowerCase(),
            path = crypto.randomUUID() + "." + ext;
          B(true);
          M("Checking the installer…");
          try {
            const header = Array.from(
              new Uint8Array(await file.slice(0, 8).arrayBuffer()),
              (x) => x.toString(16).padStart(2, "0"),
            ).join("");
            if (
              !header.startsWith(
                ext === "apk"
                  ? "504b0304"
                  : ext === "exe"
                    ? "4d5a"
                    : "d0cf11e0a1b11ae1",
              )
            )
              return M("File header does not match this installer type.");
            const checksum = await digest(file);
            M("Uploading…");
            const up = await db.storage
              .from("studio-installers")
              .upload(path, file, { contentType: "application/octet-stream" });
            if (up.error) throw up.error;
            const result = await db.from("software_releases").insert({
              offer_id: product || null,
              title: chosen?.title || String(f.get("title")).trim(),
              description: String(f.get("description")).trim(),
              version: String(f.get("version")).trim(),
              platform,
              path,
              bytes: file.size,
              checksum,
            });
            if (result.error)
              return M("Publish failed. Private upload: " + path);
            form.reset();
            setProduct("");
            S("Android");
            refresh();
            M("Published.");
          } catch {
            M("Upload failed. Check access and file size.");
          } finally {
            B(false);
          }
        }}
      >
        <h3>Upload an installer</h3>
        <label>
          Access
          <select
            value={product}
            onChange={(e) => {
              setProduct(e.target.value);
              S(
                offers.find((o) => o.id === e.target.value)?.platform ||
                  "Android",
              );
            }}
          >
            <option value="">Free · public download form</option>
            {offers
              .filter((o) => o.platform && o.price)
              .map((o) => (
                <option key={o.id} value={o.id}>
                  Paid · {o.title} · {o.platform} · ৳{o.price}
                </option>
              ))}
          </select>
        </label>
        <p>
          For paid downloads, create a priced app first, then select it here.
          Release the file on a verified paid order.
        </p>
        {!chosen && (
          <label>
            App name
            <input required name="title" minLength={2} maxLength={100} />
          </label>
        )}
        <label>
          Description
          <textarea required name="description" minLength={4} maxLength={500} />
        </label>
        <label>
          Platform
          <select
            disabled={!!chosen}
            value={platform}
            onChange={(e) => S(e.target.value)}
          >
            <option>Android</option>
            <option>Windows</option>
          </select>
        </label>
        <label>
          Version
          <input required name="version" maxLength={32} placeholder="1.0.0" />
        </label>
        <label>
          Signed installer · up to 50 MB
          <input
            key={platform}
            type="file"
            required
            name="file"
            accept={platform === "Android" ? ".apk" : ".exe,.msi"}
          />
        </label>
        <button disabled={busy}>
          {chosen ? "Save paid installer" : "Publish free download"}
        </button>
      </form>
      <p role="status">{message}</p>
      {apps.map((a) => (
        <div key={a.id} className="row">
          <span>
            {a.offer_id ? "Paid" : "Free"} · {a.title} · {a.platform} · v
            {a.version} · {size(a.bytes)}
          </span>
          <button
            disabled={busy}
            onClick={async () => {
              if (!db) return;
              B(true);
              const r = await db
                .from("software_releases")
                .update({ active: !a.active })
                .eq("id", a.id)
                .select("id")
                .single();
              B(false);
              if (r.error) return M("Update failed.");
              M("Visibility updated.");
              refresh();
            }}
          >
            {a.active ? "Hide" : "Publish"}
          </button>
        </div>
      ))}
      <h3>Download records</h3>
      <p>
        Browser confirmation means the file was received and checked. Names and
        emails are self-reported. Saving and installation are not tracked.
      </p>
      <button onClick={refresh}>Refresh</button>
      {!rows.length && <p>No requests on this page.</p>}
      {rows.slice(0, 20).map((r) => {
        const a = apps.find((a) => a.id === r.release_id);
        return (
          <section key={r.id}>
            <b>
              {a?.title} · {a?.platform} · v{a?.version}
            </b>
            <p>
              {r.name} · {r.email}
            </p>
            Requested {new Date(r.requested_at).toLocaleString()}
            <br />
            {r.confirmed_at
              ? "Browser confirmed " + new Date(r.confirmed_at).toLocaleString()
              : "Unconfirmed"}
            <br />
            <small>Receipt {r.id}</small>
          </section>
        );
      })}
      <div className="row">
        <button disabled={!page} onClick={() => P(page - 1)}>
          Previous
        </button>
        Page {page + 1}
        <button disabled={rows.length <= 20} onClick={() => P(page + 1)}>
          Next
        </button>
      </div>
    </details>
  );
}
