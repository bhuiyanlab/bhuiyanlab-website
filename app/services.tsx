"use client";
import { allRows } from "./records";
import { useState, useEffect } from "react";
import { db, useSite } from "./site";
import { overdue } from "./operations";
type Plan = {
  id: string;
  title: string;
  due: string;
  closed: boolean;
  kind: string;
  sale_id?: string;
};
type Sale = {
  id: string;
  order_no: number;
  price: number;
  product: string;
  paid_at: string;
  email: string;
};
type Profile = {
  client_id: string;
  business: string;
  phone: string;
  address: string;
  reminders: boolean;
};
type Renewal = {
  item_id: string;
  previous_due: string;
  new_due: string | null;
};
type Props = {
  admin: boolean;
  version: number;
  reload: () => void;
  plans: Plan[];
  projects: { id: string; title: string }[];
  billing: { reference: string; due_date: string; paid_at: string | null }[];
  clients: boolean;
};
export function Services({
  admin,
  version,
  reload,
  plans,
  projects,
  billing,
  clients,
}: Props) {
  const site = useSite();
  const [sales, S] = useState<Sale[]>([]),
    [profiles, P] = useState<Profile[]>([]),
    [history, H] = useState<Renewal[]>([]),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    [query, Q] = useState(""),
    [page, N] = useState(0),
    [ready, R] = useState(false);
  useEffect(() => {
    if (!db) return;
    let active = true;
    Promise.all([
      allRows((start, end) =>
        db!
          .from("billing_profiles")
          .select("*")
          .order("client_id")
          .range(start, end),
      ),
      allRows((start, end) =>
        db!
          .from("renewals")
          .select("*")
          .order("requested_at", { ascending: false })
          .order("id")
          .range(start, end),
      ),
      allRows((start, end) =>
        db!
          .from("studio_orders")
          .select("id,order_no,price,product,email,paid_at")
          .in("state", ["Paid", "Delivered"])
          .order("paid_at", { ascending: false })
          .order("order_no")
          .range(start, end),
      ),
    ]).then(([p, h, s]) => {
      if (!active) return;
      if (!p.data || !h.data || !s.data) {
        M("Could not load account records. Refresh to retry.");
        return;
      }
      P(p.data);
      H(h.data);
      S(s.data);
      R(true);
    });
    return () => {
      active = false;
    };
  }, [version]);
  async function run(action: PromiseLike<{ error: unknown }>) {
    if (busy) return;
    B(true);
    try {
      if ((await action).error) {
        M("Check the project, account and date, then refresh.");
        return;
      }
      M("Saved");
      reload();
    } finally {
      B(false);
    }
  }
  const profile = profiles[0];
  const matches = (v: string) =>
    v.toLowerCase().includes(query.trim().toLowerCase());
  const [period, setPeriod] = useState("");
  const month = (s: Sale) =>
    new Date(s.paid_at)
      .toLocaleDateString("sv-SE", { timeZone: "Asia/Dhaka" })
      .slice(0, 7);
  const filtered = sales.filter(
    (s) =>
      (!period || month(s) === period) &&
      matches(
        [s.product, s.email, s.order_no, s.paid_at?.slice(0, 10)].join(" "),
      ),
  );
  const notices = [
    ...billing
      .filter((b) => !b.paid_at)
      .map(
        (b) =>
          b.reference +
          " · " +
          (overdue(b.due_date) ? "Overdue" : "Due") +
          " " +
          b.due_date,
      ),
    ...plans
      .filter((p) => !p.closed && p.kind === "Subscription")
      .map(
        (p) =>
          p.title +
          " · " +
          (overdue(p.due) ? "Expired" : "Renewal") +
          " " +
          p.due,
      ),
  ];
  function download() {
    const rows = [
      ["Order", "Product", "Paid UTC", "BDT"],
      ...filtered.map((s) => [s.order_no, s.product, s.paid_at, s.price]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^([\s]*[=+@-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv" }),
    );
    a.download = "paid-orders.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="ops">
      <p role="status">{msg}</p>
      {ready && (
        <>
          {clients ? (
            <details>
              <summary>Client directory · {profiles.length}</summary>
              <label>
                Find a billing profile
                <input value={query} onChange={(e) => Q(e.target.value)} />
              </label>
              {profiles
                .filter((p) => matches(p.business + " " + p.phone))
                .map((p) => (
                  <div className="record" key={p.client_id}>
                    <strong>{p.business}</strong>
                    <p>{p.phone}</p>
                    {p.address}
                  </div>
                ))}
            </details>
          ) : (
            <>
              <details>
                <summary>
                  Notifications ·{" "}
                  {notices.length + history.filter((r) => !r.new_due).length}
                </summary>
                {notices.map((n, i) => (
                  <p key={i}>{n}</p>
                ))}
                {history.map((h) => (
                  <p key={h.item_id + h.previous_due}>
                    {plans.find((i) => i.id === h.item_id)?.title} ·{" "}
                    {h.previous_due} ·{" "}
                    {h.new_due
                      ? "Renewed until " + h.new_due
                      : "Renewal requested"}
                  </p>
                ))}
              </details>
              {!admin && (
                <>
                  <details>
                    <summary>Billing profile</summary>
                    <form
                      key={version}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const values = {
                          business: f.get("business"),
                          phone: f.get("phone"),
                          address: f.get("address"),
                          reminders: f.has("reminders"),
                        };
                        if (db)
                          run(
                            profile
                              ? db
                                  .from("billing_profiles")
                                  .update(values)
                                  .eq("client_id", profile.client_id)
                                  .select()
                                  .single()
                              : db.from("billing_profiles").insert(values),
                          );
                      }}
                    >
                      <label>
                        Business or name
                        <input
                          required
                          maxLength={140}
                          name="business"
                          defaultValue={profile?.business}
                        />
                      </label>
                      <label>
                        Phone
                        <input
                          name="phone"
                          maxLength={32}
                          defaultValue={profile?.phone}
                        />
                      </label>
                      <label>
                        Billing address
                        <textarea
                          name="address"
                          required
                          maxLength={400}
                          defaultValue={profile?.address}
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          name="reminders"
                          defaultChecked={profile?.reminders}
                        />
                        Allow email reminders when available
                      </label>
                      <button disabled={busy}>Save billing profile</button>
                    </form>
                  </details>
                  {plans
                    .filter(
                      (p) =>
                        p.kind === "Subscription" &&
                        !p.closed &&
                        !history.some(
                          (h) => h.item_id === p.id && h.previous_due === p.due,
                        ),
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        disabled={busy}
                        onClick={() =>
                          db &&
                          run(
                            db
                              .from("renewals")
                              .insert({ item_id: p.id, previous_due: p.due }),
                          )
                        }
                      >
                        Request renewal · {p.title}
                      </button>
                    ))}
                </>
              )}
              <details>
                <summary>Paid orders & receipts · {sales.length}</summary>
                <label>
                  Payment month (Dhaka)
                  <select
                    value={period}
                    onChange={(e) => {
                      setPeriod(e.target.value);
                      N(0);
                    }}
                  >
                    <option value="">All months</option>
                    {Array.from(new Set(sales.map(month)))
                      .sort()
                      .reverse()
                      .map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                  </select>
                </label>
                <label>
                  Search by order, product, email or payment date
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => {
                      Q(e.target.value);
                      N(0);
                    }}
                  />
                </label>
                <p>
                  {filtered.length} orders · ৳
                  {filtered.reduce((n, s) => n + s.price, 0).toLocaleString()}{" "}
                  collected from orders
                </p>
                {admin && filtered.length > 0 && (
                  <details>
                    <summary>Sales by product</summary>
                    {Array.from(
                      filtered.reduce(
                        (totals, s) =>
                          totals.set(
                            s.product,
                            (totals.get(s.product) || 0) + s.price,
                          ),
                        new Map<string, number>(),
                      ),
                    )
                      .sort((a, b) => b[1] - a[1])
                      .map(([product, amount]) => (
                        <p key={product}>
                          {product} · ৳{amount.toLocaleString()}
                        </p>
                      ))}
                  </details>
                )}
                <button disabled={!filtered.length} onClick={download}>
                  Export CSV
                </button>
                {filtered.slice(page * 10, page * 10 + 10).map((s) => (
                  <div className="record" key={s.id}>
                    <strong>
                      {site.company} · Receipt #{s.order_no}
                    </strong>
                    <p>
                      {s.product} · {s.email}
                    </p>
                    Paid ৳{s.price} · {new Date(s.paid_at).toLocaleDateString()}
                    {admin && !plans.some((p) => p.sale_id === s.id) && (
                      <details>
                        <summary>Activate subscription</summary>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            if (db)
                              run(
                                db.rpc("activate_plan", {
                                  sale: s.id,
                                  project: f.get("project"),
                                  expires: f.get("expires"),
                                }),
                              );
                          }}
                        >
                          <label>
                            Buyer’s project
                            <select required name="project">
                              <option value="">Select project</option>
                              {projects.map((p) => (
                                <option value={p.id} key={p.id}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            First renewal
                            <input required type="date" name="expires" />
                          </label>
                          <button disabled={busy}>Activate paid plan</button>
                        </form>
                      </details>
                    )}
                  </div>
                ))}
                {filtered.length > 10 && (
                  <>
                    <button disabled={!page} onClick={() => N(page - 1)}>
                      Previous
                    </button>
                    <button
                      disabled={(page + 1) * 10 >= filtered.length}
                      onClick={() => N(page + 1)}
                    >
                      Next
                    </button>
                  </>
                )}
              </details>
            </>
          )}
        </>
      )}
    </div>
  );
}
