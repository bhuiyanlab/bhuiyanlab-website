"use client";
import { recordStep } from "./journey";
import { allRows } from "./records";
import { Pipeline, InvoicePay, useGateway } from "./business";
import { Services } from "./services";
import { useOperations, overdue } from "./operations";
import { Factor } from "./factor";
import { db, url, SiteEditor, useSite, BusinessContact } from "./site";
import { type Session } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import SearchEditor from "./search-editor";
import Analytics from "./analytics";
import { Orders } from "./orders";
import Brand from "./brand";
import {
  Globe,
  Layers,
  Receipt,
  MessagesSquare,
  Inbox,
  ChartColumn,
  Settings,
  ShoppingBag,
  LogOut,
} from "lucide-react";
type Project = { id: string; title: string; progress: number };
type Data = {
  projects: Project[];
  billing: {
    id: string;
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
  leads: {
    stage: string;
    notes: string | null;
    follow_up: string | null;
    email: string;
    brief: string;
    service: string;
    id: number;
  }[];
};
export default function Workspace({ admin = false }: { admin?: boolean }) {
  const site = useSite();
  const [session, set] = useState<Session | null>(null),
    [notice, msg] = useState(""),
    [busy, lock] = useState(false);
  const [mode, modeTo] = useState<"login" | "request" | "verify" | "set">(
    "login",
  );
  const [address, addressTo] = useState("");
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") modeTo("set");
      if (event === "SIGNED_OUT") modeTo("login");
      set(s);
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  if (session && db && mode === "login")
    return admin ? (
      <Factor client={db} key={session.user.id}>
        <Dashboard admin session={session} />
      </Factor>
    ) : (
      <Dashboard key={session.user.id} session={session} admin={false} />
    );
  const copy = {
    login: ["Sign in", "Use your account email and password."],
    request: [
      "Send setup email",
      "First visit or forgot your password? Request a secure password reset.",
    ],
    verify: [
      "Verify link",
      "Right-click Reset Password in the email and copy its link without opening it. Paste it below on this device. Never share this link.",
    ],
    set: [
      "Save password",
      "Choose a unique password with at least 12 characters.",
    ],
  }[mode];
  return (
    <main className="login">
      <article>
        <Brand />
        <small>
          <a href="/copyright.txt">© BhuiyanLab</a>
        </small>
        <h2>{admin ? "Studio admin" : site.portal}</h2>
        <p>{copy[1]}</p>
        {db && (
          <form
            key={mode}
            onSubmit={async (e) => {
              e.preventDefault();
              if (!db || busy) return;
              const form = e.currentTarget,
                f = new FormData(form),
                password = String(f.get("password") || "");
              lock(true);
              msg("");
              try {
                if (mode === "login") {
                  const { error } = await db.auth.signInWithPassword({
                    email: address.trim(),
                    password,
                  });
                  if (error)
                    msg(
                      "Sign-in failed. Check your details or reset your password.",
                    );
                } else if (mode === "request") {
                  const { error } = await db.auth.resetPasswordForEmail(
                    address.trim(),
                    {
                      redirectTo:
                        "https://bhuiyanlab.com/" +
                        (admin ? "admin" : "portal"),
                    },
                  );
                  if (error)
                    msg("Could not send email. Wait a minute and try again.");
                  else modeTo("verify");
                } else if (mode === "verify") {
                  const link = new URL(String(f.get("link")).trim());
                  const token = link.searchParams.get("token");
                  if (
                    link.origin !== new URL(url!).origin ||
                    link.pathname !== "/auth/v1/verify" ||
                    link.searchParams.get("type") !== "recovery" ||
                    !token
                  )
                    throw Error();
                  form.reset();
                  const { error } = await db.auth.verifyOtp({
                    type: "recovery",
                    token_hash: token,
                  });
                  if (error) throw error;
                  modeTo("set");
                } else {
                  if (password !== f.get("repeat"))
                    return msg("Passwords do not match.");
                  const { error } = await db.auth.updateUser({ password });
                  if (error)
                    return msg(
                      "Choose a different password or request a fresh link.",
                    );
                  await db.auth.signOut({ scope: "local" });
                  set(null);
                  modeTo("login");
                  msg("Password saved. Sign in with your new password.");
                }
              } catch {
                msg(
                  mode === "verify"
                    ? "Invalid or expired link. Request a new email and copy the unused link."
                    : "Connection failed. Try again.",
                );
              } finally {
                lock(false);
              }
            }}
          >
            {(mode === "login" || mode === "request") && (
              <input
                required
                type="email"
                autoComplete="username"
                aria-label="Email"
                placeholder="Email address"
                value={address}
                onChange={(e) => addressTo(e.target.value)}
              />
            )}
            {mode === "verify" && (
              <input
                required
                name="link"
                type="password"
                autoComplete="off"
                aria-label="Recovery link"
                placeholder="Paste recovery link"
              />
            )}
            {(mode === "login" || mode === "set") && (
              <input
                name="password"
                type="password"
                required
                minLength={mode === "set" ? 12 : 1}
                autoComplete={
                  mode === "set" ? "new-password" : "current-password"
                }
                aria-label="Password"
                placeholder="Password"
              />
            )}
            {mode === "set" && (
              <input
                name="repeat"
                required
                type="password"
                autoComplete="new-password"
                aria-label="Confirm password"
                placeholder="Confirm password"
              />
            )}
            <button disabled={busy}>{busy ? "Please wait…" : copy[0]}</button>
          </form>
        )}
        <p role="status">{notice}</p>
        <button
          disabled={busy}
          className="secondaryLogin"
          onClick={async () => {
            if (session) await db?.auth.signOut({ scope: "local" });
            modeTo(mode === "login" ? "request" : "login");
            msg("");
          }}
        >
          {mode === "login" ? "Set or reset password" : "Back to sign in"}
        </button>
        <a href={admin ? "/demo/admin" : "/demo/portal"}>Explore the demo ↗</a>
      </article>
    </main>
  );
}
function Dashboard({ admin, session }: { admin: boolean; session: Session }) {
  const site = useSite();
  const [view, V] = useState(0),
    [data, D] = useState<Data>(),
    [error, E] = useState(""),
    [version, R] = useState(0),
    [busy, B] = useState(false);
  const [filter, setFilter] = useState("");
  const gateway = useGateway(admin);
  const [stage, Stage] = useState(""),
    [leadPage, Page] = useState(0);
  const matches =
    data?.leads.filter(
      (l) =>
        (!stage || stage === l.stage) &&
        [l.email, l.service, l.stage, l.brief, l.notes]
          .join(" ")
          .toLowerCase()
          .includes(filter.toLowerCase()),
    ) || [];
  const ops = useOperations(admin, version);
  async function save(
    table: string,
    values: Record<string, unknown>,
    form?: HTMLFormElement,
    match?: Record<string, unknown>,
  ) {
    if (!db || ops.busy) return;
    ops.B(true);
    ops.S("Saving…");
    try {
      const q = db.from(table);
      const result = await (
        match ? q.update(values).match(match) : q.insert(values)
      )
        .select()
        .single();
      if (result.error) {
        ops.S(
          result.error.code === "23505"
            ? "This reference is already in use."
            : "Could not save. Check the values and refresh.",
        );
        return;
      }
      form?.reset();
      ops.S("Saved");
      reload();
    } finally {
      ops.B(false);
    }
  }
  const tabs = [
    "Projects",
    "Invoices",
    "Support",
    "Enquiries",
    "Analytics",
    "Site settings",
  ];
  if (!admin) tabs.splice(3);
  tabs.push("Orders");
  if (admin) tabs.push("SEO");
  const orderView = admin ? 6 : 3;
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
            : "This account is not a client account.",
        );
      if (admin && role.data === true) {
        let visit = null;
        try {
          localStorage.setItem("studioOwnerDevice", "yes");
          visit = sessionStorage.getItem("studioVisit");
        } catch {}
        void db
          .rpc("exclude_owner_visits", { current_visit: visit })
          .then(({ error }) => {
            if (error) console.warn("Network exclusion unavailable");
          });
      }
      const [projects, billing, tickets, leads] = await Promise.all([
        allRows((start, end) =>
          db!
            .from("client_projects")
            .select("id,title,progress")
            .order("created_at", { ascending: false })
            .order("id")
            .range(start, end),
        ),
        allRows((start, end) =>
          db!
            .from("invoices")
            .select("id,project_id,reference,amount_paisa,due_date,paid_at")
            .order("due_date")
            .order("reference")
            .range(start, end),
        ),
        allRows((start, end) =>
          db!
            .from("support_tickets")
            .select("project_id,id,title,resolved_at")
            .order("created_at", { ascending: false })
            .order("id")
            .range(start, end),
        ),
        admin
          ? allRows((start, end) =>
              db!
                .from("website_enquiries")
                .select("id,email,service,brief,stage,notes,follow_up")
                .order("created_at", { ascending: false })
                .order("id")
                .range(start, end),
            )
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
        : await db.from("support_tickets").insert({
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
  if (!data)
    return (
      <main className="login">
        <article>
          <Brand />
          <p role="status">{error || "Verifying access…"}</p>
          <button onClick={() => db?.auth.signOut({ scope: "local" })}>
            Sign out
          </button>
        </article>
      </main>
    );
  const title = (id: string) => data?.projects.find((p) => p.id === id)?.title;
  return (
    <div className="shell">
      <aside>
        <Brand />
        <small>
          <a href="/copyright.txt">© BhuiyanLab</a>
        </small>
        <label>{admin ? "Studio" : "Client"} workspace</label>
        <div>
          {tabs.map((t, i) => {
            const Icon =
              t === "SEO"
                ? Globe
                : t === "Orders"
                  ? ShoppingBag
                  : [
                      Layers,
                      Receipt,
                      MessagesSquare,
                      Inbox,
                      ChartColumn,
                      Settings,
                    ][i];
            return (
              <button
                key={t}
                className={view === i ? "on" : ""}
                onClick={() => {
                  V(i);
                  if (!admin) recordStep("Portal tab", t);
                }}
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
        {error && <p role="alert">{error}</p>}
        {!data && !error && <p>Loading…</p>}
        {data && (
          <article>
            <p role="status">{ops.status}</p>
            {(view === 1 || (admin && view === 3)) && (
              <Services
                key={view}
                clients={view === 3}
                admin={admin}
                version={version}
                reload={reload}
                plans={ops.items}
                projects={data.projects}
                billing={data.billing}
              />
            )}
            {admin && view === 3 && (
              <div className="ops">
                <label>
                  Search enquiries
                  <input
                    type="search"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      Page(0);
                    }}
                  />
                </label>
                <Pipeline
                  leads={data.leads}
                  stage={stage}
                  setStage={(v) => {
                    Stage(v);
                    Page(0);
                  }}
                />
                <p>{matches.length} matching enquiries</p>
                {matches.length > 20 && (
                  <>
                    <button
                      disabled={!leadPage}
                      onClick={() => Page(leadPage - 1)}
                    >
                      Previous
                    </button>
                    <button
                      disabled={(leadPage + 1) * 20 >= matches.length}
                      onClick={() => Page(leadPage + 1)}
                    >
                      Next
                    </button>
                  </>
                )}
              </div>
            )}
            {view === 0 && (
              <>
                <div className="summaryGrid">
                  <div>
                    Projects<strong>{data.projects.length}</strong>
                  </div>
                  <div>
                    Overdue work
                    <strong>
                      {
                        ops.items.filter((i) => !i.closed && overdue(i.due))
                          .length
                      }
                    </strong>
                  </div>
                  <div>
                    Open tickets
                    <strong>
                      {data.tickets.filter((t) => !t.resolved_at).length}
                    </strong>
                  </div>
                  <div>
                    Outstanding
                    <strong>
                      ৳
                      {(
                        data.billing
                          .filter((b) => !b.paid_at)
                          .reduce((sum, b) => sum + b.amount_paisa, 0) / 100
                      ).toLocaleString()}
                    </strong>
                  </div>
                </div>
                {ops.items
                  .filter((i) => !i.closed && overdue(i.due))
                  .map((i) => (
                    <p key={i.id}>
                      {title(i.project_id)} · {i.title} ·{" "}
                      {i.kind === "Task" ? "Past due" : "Renewal overdue"}{" "}
                      {i.due}
                    </p>
                  ))}
              </>
            )}
            {view === 1 && admin && (
              <details className="ops">
                <summary>Issue invoice</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    save(
                      "invoices",
                      {
                        project_id: f.get("project"),
                        reference: String(f.get("ref")).trim(),
                        amount_paisa: Math.round(Number(f.get("amount")) * 100),
                        due_date: f.get("due"),
                      },
                      e.currentTarget,
                    );
                  }}
                >
                  <label>
                    Project
                    <select required name="project">
                      <option value="">Choose project</option>
                      {data.projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Invoice reference
                    <input name="ref" required maxLength={64} />
                  </label>
                  <label>
                    Amount (BDT)
                    <input
                      name="amount"
                      required
                      type="number"
                      min=".01"
                      max="100000000"
                      step=".01"
                    />
                  </label>
                  <label>
                    Due date
                    <input type="date" required name="due" />
                  </label>
                  <button disabled={ops.busy}>Issue invoice</button>
                </form>
              </details>
            )}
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
            {view === orderView && (
              <Orders
                admin={admin}
                email={session.user.email || ""}
                key={version}
              />
            )}
            {view === 5 && admin && <SiteEditor />}
            {view === 7 && admin && <SearchEditor />}
            {!admin && view === 0 && (
              <>
                <p>{site.welcome}</p>
                <BusinessContact info={site} />
              </>
            )}
            {view === 4 && admin && db && (
              <Analytics client={db} key={version} />
            )}
            {view !== orderView &&
              view < 4 &&
              ![data.projects, data.billing, data.tickets, data.leads][view]
                .length && <p>No {tabs[view].toLowerCase()} yet.</p>}
            {admin && view === 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!db) return;
                  const form = e.currentTarget,
                    f = new FormData(form);
                  B(true);
                  const r = await db.rpc("create_project", {
                    client_email: f.get("email"),
                    project_title: f.get("title"),
                  });
                  B(false);
                  if (r.error)
                    return E("Use a verified client email and project title.");
                  form.reset();
                  reload();
                }}
              >
                <h3>Assign a project</h3>
                <input
                  required
                  type="email"
                  name="email"
                  placeholder="Verified client email"
                />
                <input
                  required
                  maxLength={180}
                  name="title"
                  placeholder="Project title"
                />
                <button disabled={busy}>Create project</button>
              </form>
            )}
            {view === 0 &&
              data.projects.map((p) => (
                <section className="step" key={p.id}>
                  <h3>{p.title}</h3>
                  <details className="ops">
                    <summary>
                      Tasks & subscriptions ·{" "}
                      {ops.items.filter((i) => i.project_id === p.id).length}
                    </summary>
                    {ops.items
                      .filter((i) => i.project_id === p.id)
                      .map((i) => (
                        <div className="record" key={i.id}>
                          {i.kind} · {i.title}
                          <p>
                            {i.closed
                              ? i.kind === "Task"
                                ? "Completed"
                                : "Ended"
                              : overdue(i.due)
                                ? "Overdue"
                                : i.kind === "Task"
                                  ? "Due"
                                  : "Renewal"}{" "}
                            · {i.due}
                          </p>
                          {i.kind === "Subscription" && !i.closed && (
                            <>
                              {i.fee_paisa && (
                                <p>
                                  ৳{i.fee_paisa / 100} every {i.cycle_months}{" "}
                                  month(s) · Manual payment
                                </p>
                              )}
                              {admin && (
                                <details>
                                  <summary>Recurring invoices</summary>
                                  <p>
                                    Issue an invoice seven days before renewal.
                                    Clear the fee to stop future invoices.
                                    Existing invoices remain due.
                                  </p>
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      const f = new FormData(e.currentTarget);
                                      save(
                                        "project_items",
                                        {
                                          fee_paisa: f.get("fee")
                                            ? Math.round(
                                                Number(f.get("fee")) * 100,
                                              )
                                            : null,
                                          cycle_months: Number(f.get("cycle")),
                                        },
                                        undefined,
                                        { id: i.id },
                                      );
                                    }}
                                  >
                                    <label>
                                      Fee in BDT
                                      <input
                                        type="number"
                                        name="fee"
                                        step=".01"
                                        min="1"
                                        max="100000000"
                                        defaultValue={
                                          i.fee_paisa ? i.fee_paisa / 100 : ""
                                        }
                                      />
                                    </label>
                                    <label>
                                      Billing interval
                                      <select
                                        name="cycle"
                                        defaultValue={i.cycle_months || 1}
                                      >
                                        {[1, 3, 6, 12].map((n) => (
                                          <option key={n} value={n}>
                                            {n} month(s)
                                          </option>
                                        ))}
                                      </select>
                                    </label>
                                    <button disabled={ops.busy}>
                                      Save billing schedule
                                    </button>
                                  </form>
                                </details>
                              )}
                            </>
                          )}
                          {admin && (
                            <>
                              <button
                                disabled={ops.busy}
                                onClick={() =>
                                  save(
                                    "project_items",
                                    { closed: !i.closed },
                                    undefined,
                                    { id: i.id, closed: i.closed },
                                  )
                                }
                              >
                                {i.closed
                                  ? "Reopen"
                                  : i.kind === "Task"
                                    ? "Complete"
                                    : "End subscription"}
                              </button>
                              {!i.closed && (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    save(
                                      "project_items",
                                      {
                                        due: new FormData(e.currentTarget).get(
                                          "date",
                                        ),
                                      },
                                      undefined,
                                      { id: i.id, due: i.due },
                                    );
                                  }}
                                >
                                  <label>
                                    New date
                                    <input type="date" required name="date" />
                                  </label>
                                  <button disabled={ops.busy}>
                                    Update date
                                  </button>
                                </form>
                              )}
                            </>
                          )}
                        </div>
                      ))}
                    {admin && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          save(
                            "project_items",
                            {
                              project_id: p.id,
                              title: f.get("title"),
                              kind: f.get("kind"),
                              due: f.get("due"),
                            },
                            e.currentTarget,
                          );
                        }}
                      >
                        <label>
                          Type
                          <select name="kind">
                            <option>Task</option>
                            <option>Subscription</option>
                          </select>
                        </label>
                        <label>
                          Task or plan name
                          <input required name="title" maxLength={150} />
                        </label>
                        <label>
                          Due or renewal date
                          <input type="date" required name="due" />
                        </label>
                        <button disabled={ops.busy}>Add to project</button>
                      </form>
                    )}
                  </details>
                  <progress value={p.progress} max="100" /> {p.progress}%
                  {admin && (
                    <form
                      key={p.progress + p.title}
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!db) return;
                        const f = new FormData(e.currentTarget);
                        B(true);
                        const r = await db
                          .from("client_projects")
                          .update({
                            title: String(f.get("title")).trim(),
                            progress: Number(f.get("progress")),
                          })
                          .eq("id", p.id)
                          .select("id")
                          .single();
                        B(false);
                        if (r.error) return E("Project update failed.");
                        reload();
                      }}
                    >
                      <input
                        name="title"
                        aria-label="Project title"
                        maxLength={180}
                        required
                        defaultValue={p.title}
                      />
                      <input
                        name="progress"
                        aria-label="Progress"
                        type="number"
                        min={0}
                        max={100}
                        required
                        defaultValue={p.progress}
                      />
                      <button disabled={busy}>Save project</button>
                    </form>
                  )}
                </section>
              ))}
            {view === 1 &&
              data.billing.map((b) => (
                <section className="step" key={b.reference}>
                  {!b.paid_at && overdue(b.due_date) && (
                    <strong>Overdue</strong>
                  )}
                  <h3>
                    {b.reference} · {title(b.project_id)}
                  </h3>
                  <p>
                    ৳{(b.amount_paisa / 100).toFixed(2)} ·{" "}
                    {b.paid_at ? "Paid" : "Due " + b.due_date}
                  </p>
                  {gateway && !admin && !b.paid_at && <InvoicePay id={b.id} />}
                  {admin && !b.paid_at && (
                    <button
                      disabled={ops.busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            "Have you verified payment for " +
                              b.reference +
                              "?",
                          )
                        )
                          save(
                            "invoices",
                            { paid_at: new Date().toISOString() },
                            undefined,
                            { reference: b.reference },
                          );
                      }}
                    >
                      Confirm received payment
                    </button>
                  )}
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
                  <div className="ops">
                    {ops.replies
                      .filter((r) => r.ticket_id === t.id)
                      .map((r) => (
                        <div className="record" key={r.id}>
                          <strong>{r.staff ? "Studio" : "Client"}</strong> ·{" "}
                          {new Date(r.sent).toLocaleString()}
                          <p>{r.body}</p>
                        </div>
                      ))}
                    {!t.resolved_at && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          save(
                            "ticket_replies",
                            {
                              ticket_id: t.id,
                              body: new FormData(e.currentTarget).get("reply"),
                            },
                            e.currentTarget,
                          );
                        }}
                      >
                        <label>
                          Reply
                          <textarea name="reply" required maxLength={1800} />
                        </label>
                        <button disabled={ops.busy}>Post reply</button>
                      </form>
                    )}
                  </div>
                  {admin && !t.resolved_at && (
                    <button disabled={busy} onClick={() => change(t.id)}>
                      Resolve
                    </button>
                  )}
                </section>
              ))}
            {admin &&
              view === 3 &&
              matches.slice(leadPage * 20, leadPage * 20 + 20).map((l) => (
                <section className="step" key={l.id}>
                  <h3>{l.service}</h3>
                  <p>{l.email}</p>
                  {l.brief}
                  {l.follow_up &&
                    overdue(l.follow_up) &&
                    !["Won", "Lost"].includes(l.stage) && (
                      <p>Follow-up overdue</p>
                    )}
                  <div className="ops">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        save(
                          "website_enquiries",
                          {
                            stage: f.get("stage"),
                            notes: f.get("notes"),
                            follow_up: f.get("date") || null,
                          },
                          undefined,
                          { id: l.id },
                        );
                      }}
                    >
                      <label>
                        Lead stage
                        <select name="stage" defaultValue={l.stage}>
                          {["New", "Contacted", "Proposal", "Won", "Lost"].map(
                            (s) => (
                              <option key={s}>{s}</option>
                            ),
                          )}
                        </select>
                      </label>
                      <label>
                        Next follow-up
                        <input
                          type="date"
                          name="date"
                          defaultValue={l.follow_up || ""}
                        />
                      </label>
                      <label>
                        Private notes
                        <textarea
                          maxLength={1200}
                          name="notes"
                          defaultValue={l.notes || ""}
                        />
                      </label>
                      <button disabled={ops.busy}>Save lead</button>
                    </form>
                  </div>
                </section>
              ))}
            {admin && view === 4 && (
              <details className="ops">
                <summary>Recent activity · last 30 changes</summary>
                {ops.log.map((x) => (
                  <div key={x.id} className="record">
                    {new Date(x.happened).toLocaleString()} · {x.operation} ·{" "}
                    {x.entity} · {x.record_id}
                  </div>
                ))}
              </details>
            )}
          </article>
        )}
      </main>
    </div>
  );
}
