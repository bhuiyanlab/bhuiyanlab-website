"use client";
import { createClient, type Session } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import Brand from "./brand";
import { Layers, Receipt, MessagesSquare, Inbox, LogOut } from "lucide-react";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db = url && key ? createClient(url, key) : null;
type Project = { id: string; title: string; progress: number };
type Data = {
  projects: Project[];
  billing: {
    reference: string;
    amount_paisa: number;
    due_date: string;
    paid_at: string | null;
    project_id: string;
  }[];
  tickets: {
    id: string;
    project_id: string;
    title: string;
    resolved_at: string | null;
  }[];
  leads: { email: string; brief: string; service: string; id: number }[];
};
export default function Workspace({ admin = false }: { admin?: boolean }) {
  const [session, set] = useState<Session | null>(null),
    [notice, msg] = useState(""),
    [busy, lock] = useState(false);
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, s) => {
      set(s);
      msg("");
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  if (session && db)
    return <Dashboard key={session.user.id} admin={admin} session={session} />;
  return (
    <main className="login">
      <article>
        <Brand />
        <h2>{admin ? "Studio admin" : "Client portal"}</h2>
        <p>Get a secure sign-in link in your inbox.</p>
        {db ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!db) return;
              lock(true);
              try {
                const email = String(
                  new FormData(e.currentTarget).get("email"),
                ).trim();
                const { error } = await db.auth.signInWithOtp({
                  email,
                  options: {
                    emailRedirectTo: location.origin + location.pathname,
                  },
                });
                msg(
                  error
                    ? "Unable to send link. Please try again later."
                    : "Check your inbox and open the link on this device.",
                );
              } catch {
                msg("Connection failed. Please retry.");
              } finally {
                lock(false);
              }
            }}
          >
            <input
              name="email"
              type="email"
              aria-label="Email"
              required
              placeholder="Email address"
              readOnly={admin}
              defaultValue={admin ? "bhuiyanlab@gmail.com" : ""}
            />
            <button disabled={busy}>Email sign-in link</button>
          </form>
        ) : (
          <p>Sign-in is not configured.</p>
        )}
        <p role="status">{notice}</p>
        <a href={admin ? "/demo/admin" : "/demo/portal"}>Explore the demo ↗</a>
      </article>
    </main>
  );
}
function Dashboard({ admin, session }: { admin: boolean; session: Session }) {
  const [view, V] = useState(0),
    [data, D] = useState<Data>(),
    [error, E] = useState(""),
    [version, R] = useState(0),
    [busy, B] = useState(false);
  const tabs = ["Projects", "Invoices", "Support", "Enquiries"].slice(
    0,
    admin ? 4 : 3,
  );
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (!db) return;
      const role = await db.rpc("studio_owner");
      if (role.error) throw Error("Could not verify access.");
      if (admin !== role.data)
        throw Error(
          admin
            ? "This account has no studio access."
            : "Use the studio dashboard for this account.",
        );
      const [projects, billing, tickets, leads] = await Promise.all([
        db
          .from("client_projects")
          .select("id,title,progress")
          .order("created_at", { ascending: false }),
        db
          .from("invoices")
          .select("project_id,reference,amount_paisa,due_date,paid_at")
          .order("due_date"),
        db
          .from("support_tickets")
          .select("project_id,id,title,resolved_at")
          .order("created_at", { ascending: false }),
        admin
          ? db
              .from("website_enquiries")
              .select("id,email,service,brief")
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (!projects.data || !billing.data || !tickets.data || !leads.data)
        throw Error("Could not load records.");
      if (active)
        D({
          projects: projects.data,
          billing: billing.data,
          tickets: tickets.data,
          leads: leads.data,
        });
    }
    refresh().catch((e) => {
      if (active) {
        D(undefined);
        E(e.message);
      }
    });
    return () => {
      active = false;
    };
  }, [version, admin]);
  function reload() {
    E("");
    R((x) => x + 1);
  }
  async function change(id?: string, form?: HTMLFormElement) {
    if (!db || busy) return;
    B(true);
    try {
      const f = new FormData(form);
      const r = id
        ? await db
            .from("support_tickets")
            .update({ resolved_at: new Date().toISOString() })
            .eq("id", id)
            .select("id")
            .single()
        : await db
            .from("support_tickets")
            .insert({
              project_id: f.get("project"),
              title: String(f.get("title")).trim(),
            });
      if (r.error) throw r.error;
      form?.reset();
      reload();
    } catch {
      E("Could not save this ticket. Please retry.");
    } finally {
      B(false);
    }
  }
  const title = (id: string) => data?.projects.find((p) => p.id === id)?.title;
  return (
    <div className="shell">
      <aside>
        <Brand />
        <label>{admin ? "Studio" : "Client"} workspace</label>
        <div>
          {tabs.map((t, i) => {
            const Icon = [Layers, Receipt, MessagesSquare, Inbox][i];
            return (
              <button
                key={t}
                className={view === i ? "on" : ""}
                onClick={() => V(i)}
              >
                <Icon />
                {t}
              </button>
            );
          })}
        </div>
      </aside>
      <main className="dash">
        <div className="row">
          <b style={{ overflowWrap: "anywhere" }}>{session.user.email}</b>
          <button onClick={() => db?.auth.signOut({ scope: "local" })}>
            <LogOut /> Sign out
          </button>
        </div>
        <div className="row title">
          <h2>{tabs[view]}</h2>
          <button onClick={reload}>Refresh</button>
        </div>
        {error && (
          <p role="alert">
            {error} <a href={admin ? "/portal" : "/admin"}>Switch dashboard</a>
          </p>
        )}
        {!data && !error && <p>Loading…</p>}
        {data && (
          <article>
            {view === 2 && !admin && data.projects.length > 0 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  change(undefined, e.currentTarget);
                }}
              >
                <select name="project" aria-label="Project">
                  {data.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <input
                  name="title"
                  placeholder="Describe your issue"
                  required
                  maxLength={240}
                />
                <button disabled={busy}>Create ticket</button>
              </form>
            )}
            {![data.projects, data.billing, data.tickets, data.leads][view]
              .length && <p>No {tabs[view].toLowerCase()} yet.</p>}
            {view === 0 &&
              data.projects.map((p) => (
                <section className="step" key={p.id}>
                  <h3>{p.title}</h3>
                  <progress value={p.progress} max="100" /> {p.progress}%
                </section>
              ))}
            {view === 1 &&
              data.billing.map((b) => (
                <section className="step" key={b.reference}>
                  <h3>
                    {b.reference} · {title(b.project_id)}
                  </h3>
                  <p>
                    ৳{(b.amount_paisa / 100).toFixed(2)} ·{" "}
                    {b.paid_at ? "Paid" : "Due " + b.due_date}
                  </p>
                </section>
              ))}
            {view === 2 &&
              data.tickets.map((t) => (
                <section className="step" key={t.id}>
                  <h3>{t.title}</h3>
                  <p>
                    {title(t.project_id)} ·{" "}
                    {t.resolved_at ? "Resolved" : "Open"}
                  </p>
                  {admin && !t.resolved_at && (
                    <button disabled={busy} onClick={() => change(t.id)}>
                      Resolve
                    </button>
                  )}
                </section>
              ))}
            {view === 3 &&
              data.leads.map((l) => (
                <section className="step" key={l.id}>
                  <h3>{l.service}</h3>
                  <p>{l.email}</p>
                  {l.brief}
                </section>
              ))}
          </article>
        )}
      </main>
    </div>
  );
}
