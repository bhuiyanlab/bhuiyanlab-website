"use client";
import {
  LayoutGrid,
  Layers,
  Receipt,
  MessagesSquare,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Download,
  Check,
  CircleDollarSign,
  Users,
  Clock,
} from "lucide-react";
import { useState, useEffect } from "react";
import Brand from "./brand";
const jobs = [
  ["Atlas Studio", "Storefront redesign", "75"],
  ["Orbit Retail", "Commerce platform", "40"],
  ["North & Co", "Android application", "90"],
  ["Luma Goods", "Inventory system", "20"],
];
const bills = [
  ["Atlas Studio", "BL-108", "18000", "Paid"],
  ["Atlas Studio", "BL-107", "3000", "Due"],
  ["Orbit Retail", "BL-106", "9500", "Paid"],
  ["North & Co", "BL-105", "12000", "Paid"],
];
type Ticket = { id: string; title: string; done: boolean };
export default function Panel({ admin = false }: { admin?: boolean }) {
  const [view, V] = useState(0),
    [search, S] = useState(""),
    [tickets, A] = useState<Ticket[]>([]),
    [half, H] = useState(false);
  const projects = jobs.slice(0, admin ? 4 : 1),
    invoices = bills.slice(0, admin ? 4 : 2);
  const names = ["Overview", "Projects", "Billing", "Support"],
    icons = [LayoutGrid, Layers, Receipt, MessagesSquare];
  function go(n: number) {
    V(n);
    S("");
  }
  useEffect(() => {
    function sync() {
      A(JSON.parse(localStorage.getItem("bl-tickets") || "[]"));
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function save(list: Ticket[]) {
    localStorage.setItem("bl-tickets", JSON.stringify(list));
    A(list);
  }
  const figures = admin
    ? [
        ["Payments received", "৳39,500"],
        ["Active clients", "4"],
        ["Outstanding", "৳3,000"],
      ]
    : [
        ["Active projects", "1"],
        ["Next payment", "৳3,000"],
        ["Open tickets", String(tickets.filter((t) => !t.done).length)],
      ];
  const months = half
    ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
    : ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const rows = (view === 2 ? invoices : projects).filter((j) =>
    j.join(" ").toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="shell">
      <aside>
        <Brand />
        <label>{admin ? "Studio admin" : "Client portal"}</label>
        <div>
          {icons.map((I, i) => (
            <button
              key={i}
              className={view === i ? "on" : ""}
              onClick={() => go(i)}
            >
              <I />
              {names[i]}
            </button>
          ))}
        </div>
        <a href={admin ? "/demo/portal" : "/portal"}>
          {admin ? "Client demo" : "Client portal"} <ArrowUpRight size={17} />
        </a>
      </aside>
      <main className="dash">
        <div className="row">
          <small>
            <i /> Demo workspace
          </small>
          <b>
            {admin ? "BhuiyanLab" : "Atlas Studio"}　
            <span className="avatar">{admin ? "BL" : "AS"}</span>
          </b>
        </div>
        <div className="row title">
          <h2>
            {view
              ? names[view]
              : admin
                ? "Studio overview"
                : "Welcome, Atlas Studio"}
          </h2>
          {view !== 3 && (
            <button onClick={() => go(3)}>
              {admin ? "View tickets" : "Get support"}
              <ArrowRight />
            </button>
          )}
        </div>
        {!view && (
          <>
            <div className="stats">
              {figures.map(([s, v], idx) => {
                const I = (
                  admin
                    ? [CircleDollarSign, Users, Clock]
                    : [Layers, Receipt, MessagesSquare]
                )[idx];
                return (
                  <article key={s}>
                    <I />
                    {s}
                    <strong>{v}</strong>
                  </article>
                );
              })}
            </div>
            <div className="split">
              <article>
                {admin ? (
                  <>
                    <div className="row">
                      <h3>Revenue</h3>
                      <select
                        aria-label="Period"
                        value={+half}
                        onChange={(e) => H(!!+e.target.value)}
                      >
                        <option value="0">Jul – Dec</option>
                        <option value="1">Jan – Jun</option>
                      </select>
                    </div>
                    <div className="chart">
                      {(half
                        ? [8, 12, 11, 16, 22, 19]
                        : [22, 29, 24, 34, 31, 39.5]
                      ).map((n, i) => (
                        <div key={i}>
                          <span>৳{n}k</span>
                          <div style={{ height: n * 3.6 }} />
                          {months[i]}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <label>In development</label>
                    <h2>Storefront redesign</h2>
                    <p>Next milestone · Checkout review</p>
                    <progress value="75" max="100" /> 75%
                  </>
                )}
              </article>
              <article className="feature">
                <Layers />
                <h2>{admin ? "4 active projects" : "Commerce Pro"}</h2>
                <p>
                  {admin
                    ? "Web, mobile and commerce"
                    : "Managed hosting · Monthly"}
                </p>
                <button onClick={() => go(admin ? 1 : 2)}>
                  {admin ? "View projects" : "View invoices"} <ArrowRight />
                </button>
              </article>
            </div>
          </>
        )}
        {view !== 3 ? (
          <article>
            <div className="row">
              <h3>{view === 2 ? "Invoices" : "Client projects"}</h3>
              <input
                aria-label="Search"
                placeholder="Search…"
                value={search}
                onChange={(e) => S(e.target.value)}
              />
            </div>
            {rows.map(([name, s, x, status]) => (
              <details key={s}>
                <summary>
                  <b>{s}</b>
                  <span>{name}</span>
                  {status ? (
                    <span>
                      ৳{x} · {status}
                    </span>
                  ) : (
                    <span>
                      <progress value={x} max="100" /> {x}%
                    </span>
                  )}
                </summary>
                {status ? (
                  <a
                    download={s + ".txt"}
                    href={
                      "data:text/plain;charset=utf-8," +
                      encodeURIComponent(
                        "DEMO INVOICE • BhuiyanLab\n" +
                          name +
                          " " +
                          s +
                          " BDT " +
                          x +
                          " " +
                          status,
                      )
                    }
                  >
                    <Download size={16} /> Download sample invoice
                  </a>
                ) : (
                  <p>
                    {name} · {s} · {x}% complete
                  </p>
                )}
              </details>
            ))}
            {!rows.length && <p>No matching records.</p>}
          </article>
        ) : (
          <article>
            <h3>Atlas Studio · Support</h3>
            <p>Sample tickets only. Saved in this browser.</p>
            {!admin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const title = String(
                    new FormData(e.currentTarget).get("ticket"),
                  ).trim();
                  if (title) {
                    save([
                      { id: String(Date.now()), title, done: false },
                      ...tickets,
                    ]);
                    e.currentTarget.reset();
                  }
                }}
              >
                <input
                  required
                  name="ticket"
                  placeholder="Describe your issue"
                  maxLength={240}
                />
                <button>
                  <Plus />
                  Create ticket
                </button>
              </form>
            )}
            {!tickets.length && <p>No tickets yet.</p>}
            {tickets.map((t) => (
              <div className="step row" key={t.id}>
                <b>{t.title}</b>
                {admin && !t.done ? (
                  <button
                    onClick={() =>
                      save(
                        tickets.map((i) =>
                          i.id === t.id ? { ...i, done: true } : i,
                        ),
                      )
                    }
                  >
                    <Check />
                    Resolve
                  </button>
                ) : (
                  <span>{t.done ? "Resolved" : "Open"}</span>
                )}
              </div>
            ))}
          </article>
        )}
      </main>
    </div>
  );
}
