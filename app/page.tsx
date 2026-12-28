"use client";
import Brand from "./brand";
import Art from "./art";
import {
  ArrowUpRight,
  ArrowRight,
  Layers,
  Smartphone,
  Globe,
  ShoppingBag,
  X,
  Menu,
} from "lucide-react";
import { useState, useRef } from "react";
const work = [
  [
    Globe,
    "Web development",
    "Fast, accessible websites and portals built around your business.",
  ],
  [
    Smartphone,
    "Mobile apps",
    "Android and iOS apps, from the first prototype to release.",
  ],
  [
    Layers,
    "Custom software",
    "Inventory, reporting and internal tools that fit your workflow.",
  ],
  [
    ShoppingBag,
    "Managed commerce",
    "A branded storefront with hosting, updates and support.",
  ],
] as const;
export default function Home() {
  const [status, setStatus] = useState("");
  const ref = useRef<HTMLDialogElement>(null),
    [type, T] = useState<string>("Web development"),
    [open, O] = useState(false),
    [brief, B] = useState("");
  function quote(t: string) {
    T(t);
    setStatus("");
    B("");
    O(false);
    ref.current?.showModal();
  }
  return (
    <>
      <header>
        <div className="wrap row">
          <Brand />
          <nav className={open ? "show" : ""}>
            <a href="#services" onClick={() => O(false)}>
              Services
            </a>
            <a href="#commerce" onClick={() => O(false)}>
              Products
            </a>
            <a href="#process" onClick={() => O(false)}>
              Our process
            </a>
            <a href="/portal">
              Client portal <ArrowUpRight size={15} />
            </a>
          </nav>
          <button onClick={() => quote(work[0][1])}>
            Start a project <ArrowUpRight />
          </button>
          <button
            className="burger"
            aria-label="Toggle navigation"
            onClick={() => O(!open)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        <div className="wash">
          <section className="wrap hero">
            <div>
              <small>
                <i /> Available for new projects
              </small>
              <h1>
                Software for
                <br />
                your next
                <br />
                <em>big move.</em>
              </h1>
              <p>
                We build custom websites, mobile apps and business software, and
                keep your online store running.
              </p>
              <div className="actions">
                <button onClick={() => quote(work[0][1])}>
                  Start a project <ArrowUpRight />
                </button>
                <a href="#services">
                  Explore services <ArrowRight size={18} />
                </a>
              </div>
            </div>
            <Art />
          </section>
        </div>
        <section id="services" className="wrap block">
          <label>01 / Services</label>
          <h2>What we build</h2>
          <div className="cards">
            {work.map(([Icon, title, desc]) => (
              <button className="card" key={title} onClick={() => quote(title)}>
                <Icon />
                <h3>{title}</h3>
                <p>{desc}</p>
                <ArrowUpRight />
              </button>
            ))}
          </div>
        </section>
        <section className="wrap dark" id="commerce">
          <label>02 / Managed software</label>
          <h2>Bhuiyan Commerce</h2>
          <p>
            Run your own store on a subscription. Manage products, orders and
            customers from one dashboard. We handle the server, backups and
            updates.
          </p>
          <button onClick={() => quote(work[3][1])}>
            Request a demo <ArrowUpRight />
          </button>
        </section>
        <section id="process" className="wrap block">
          <label>03 / Our process</label>
          <h2>From brief to launch</h2>
          {[
            "Define the scope, budget and timeline",
            "Review a working prototype",
            "Launch, monitor and maintain",
          ].map((s, i) => (
            <h3 className="step" key={s}>
              0{i + 1}　{s}
            </h3>
          ))}
        </section>
      </main>
      <footer className="wrap row">
        <Brand />
        <a href="mailto:support@bhuiyanlab.com">support@bhuiyanlab.com</a>
        <a href="/admin">Studio login ↗</a>
        <a href="/copyright.txt">© BhuiyanLab · All rights reserved</a>
        <small>
          We measure visits, general location and clicks for 30 days. Enable Do
          Not Track to opt out.
        </small>
      </footer>
      <dialog ref={ref}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (process.env.NEXT_PUBLIC_INBOX === "on") {
              setStatus("Sending…");
              const r = await fetch("/api/enquiries", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  service: type,
                  email: f.get("email"),
                  brief: f.get("brief"),
                }),
              }).catch(() => null);
              if (r?.status === 201) {
                setStatus("Enquiry received.");
                return;
              }
              setStatus("Please use email instead.");
            }
            B(
              "mailto:support@bhuiyanlab.com?subject=" +
                encodeURIComponent(type + " enquiry") +
                "&body=" +
                encodeURIComponent(f.get("brief") + "\n" + f.get("email")),
            );
          }}
        >
          <button
            className="close"
            type="button"
            aria-label="Close"
            onClick={() => ref.current?.close()}
          >
            <X />
          </button>
          <h2>Start a project</h2>
          <select
            aria-label="Service"
            value={type}
            onChange={(e) => {
              T(e.target.value);
              B("");
            }}
          >
            {work.map((w) => (
              <option key={w[1]}>{w[1]}</option>
            ))}
          </select>
          <input
            required
            onChange={() => B("")}
            type="email"
            name="email"
            placeholder="Your email"
          />
          <textarea
            required
            onChange={() => B("")}
            name="brief"
            placeholder="Tell us about your project"
            maxLength={900}
          />
          <div role="status">{status}</div>
          {status === "Enquiry received." ? null : brief ? (
            <a className="btn" href={brief}>
              Open email draft <ArrowUpRight />
            </a>
          ) : (
            <button disabled={status === "Sending…"}>
              {process.env.NEXT_PUBLIC_INBOX === "on"
                ? "Send enquiry"
                : "Prepare enquiry"}{" "}
              <ArrowRight />
            </button>
          )}
          <p>Contact us at support@bhuiyanlab.com.</p>
        </form>
      </dialog>
    </>
  );
}
