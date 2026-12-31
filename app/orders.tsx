"use client";
import { matchesProduct, recordStep } from "./journey";
import { useEffect, useState, useRef } from "react";
import { db, useSite } from "./site";
import { ArrowUpRight, ShoppingBag, CheckCircle2, X } from "lucide-react";
import {
  FreeApps,
  DownloadManager,
  Count,
  useCounts,
  PaidDelivery,
} from "./software";
type Offer = {
  platform?: string | null;
  id: string;
  title: string;
  description: string;
  active: boolean;
  price: number | null;
  checkout?: string | null;
};
type Receipt = {
  id: string;
  request_id: string;
  reported_reference?: string | null;
  order_no: number;
  state: string;
  price: number | null;
  checkout?: string | null;
};
type Sale = Receipt & {
  offer_id?: string | null;
  id: string;
  email: string;
  contact: string;
  product: string;
  created_at: string;
  brief: string;
  delivery: string | null;
  reference: string | null;
};
const amount = (n: number | null) =>
  n ? "৳" + n.toLocaleString("en-BD") : "Request a quote";
function Pay({ order }: { order: Receipt }) {
  const site = useSite();
  const [submitted, S] = useState(false),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  if (order.state !== "Quoted") return null;
  if (submitted || order.reported_reference)
    return (
      <p role="status">
        Reference submitted · Awaiting studio verification. Do not pay again.
      </p>
    );
  return (
    <div className="pay">
      {order.checkout && /^https:\/\/[a-zA-Z0-9.-]+\//.test(order.checkout) ? (
        <a
          href={order.checkout}
          rel="noopener noreferrer"
          target="_blank"
          className="btn"
        >
          Pay {amount(order.price)} <ArrowUpRight size={16} />
        </a>
      ) : (
        <p>Contact the studio to arrange payment.</p>
      )}
      <p>
        Include order BL-{order.order_no} with your payment. Send only the
        transaction reference for verification. Never send card details,
        passwords or PINs.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!db || busy) return;
          B(true);
          const r = await db.rpc("report_payment", {
            target: order.id,
            receipt_key: order.request_id,
            transaction_ref: new FormData(e.currentTarget).get("reference"),
          });
          B(false);
          if (r.error)
            E("Unable to submit. Check the order or contact support.");
          else S(true);
        }}
      >
        <input
          name="reference"
          required
          minLength={3}
          maxLength={80}
          placeholder="Transaction ID"
          aria-label="Transaction ID"
        />
        <button disabled={busy}>Submit for verification</button>
        <p role="status">{error}</p>
      </form>
      <a
        href={
          "mailto:" +
          site.email +
          "?subject=" +
          encodeURIComponent("Payment for BL-" + order.order_no)
        }
      >
        Contact support ↗
      </a>
    </div>
  );
}
export function Catalogue({
  directory,
  email = "",
  only,
}: {
  directory?: React.ReactNode;
  email?: string;
  only?: string;
}) {
  const counts = useCounts();
  const [query, Q] = useState(""),
    [method, methodTo] = useState("BDT · Request payment instructions");
  const [filter, setFilter] = useState("All");
  const [items, I] = useState<Offer[]>(),
    [item, S] = useState<Offer>(),
    [sale, P] = useState<Receipt>(),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    request = useRef("");
  const site = useSite();
  useEffect(() => {
    let active = true;
    db?.from("studio_offers")
      .select("id,title,description,price,active,platform")
      .eq("active", true)
      .order("created_at")
      .order("title")
      .then((r) => {
        if (active) {
          I(r.data || []);
          if (r.error) E("Could not load offers. Please refresh.");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  const shown = items
    ?.filter(
      (o) =>
        (!only || only === o.id) &&
        matchesProduct(query, o.title, o.description, o.platform || "Service"),
    )
    .filter(
      (o) =>
        filter === "All" ||
        (filter === "Paid"
          ? !!o.price
          : filter === "Services"
            ? !o.platform
            : filter === o.platform),
    );
  return (
    <div className="catalogue">
      {!only && (
        <>
          <form
            className="productSearch"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = String(
                new FormData(e.currentTarget).get("q") || "",
              ).trim();
              Q(q);
              if (q) recordStep("Product search", q);
            }}
          >
            <input
              aria-label="Search products"
              name="q"
              type="search"
              maxLength={60}
              placeholder="Search software and services"
              onChange={(e) => {
                if (!e.target.value) Q("");
              }}
            />
            <button>Search</button>
          </form>
          <div
            className="productFilters"
            role="group"
            aria-label="Product filters"
          >
            {["All", "Android", "Windows", "Free", "Paid", "Services"].map(
              (f) => (
                <button
                  key={f}
                  aria-pressed={f === filter}
                  onClick={() => {
                    setFilter(f);
                    recordStep("Filter", f);
                  }}
                >
                  {f}
                </button>
              ),
            )}
          </div>
        </>
      )}
      <FreeApps
        only={only}
        query={query}
        counts={counts}
        email={email}
        filter={filter}
      />
      {!items ? (
        <p>Loading services…</p>
      ) : !shown?.length ? (
        only || filter === "Free" ? null : (
          <p>{error || "No matching paid products or services."}</p>
        )
      ) : (
        <div className="offerGrid">
          {shown.map((o) => (
            <article key={o.id} data-product={o.title}>
              <span className="platform">
                <ShoppingBag size={18} />
                {o.platform || "Service"} · {o.price ? "Paid" : "Custom quote"}
              </span>
              <h3>{o.title}</h3>
              <p>{o.description}</p>
              {o.platform && <Count paid id={o.id} counts={counts} />}
              <strong>{amount(o.price)}</strong>
              <button
                onClick={() => {
                  methodTo("BDT · Request payment instructions");
                  recordStep("Order opened", o.title);
                  S(o);
                  P(undefined);
                  E("");
                  request.current = crypto.randomUUID();
                  dialog.current?.showModal();
                }}
              >
                {o.platform ? "Buy now" : "Order now"}{" "}
                <ArrowUpRight size={16} />
              </button>
            </article>
          ))}
        </div>
      )}
      {!query && filter === "All" && directory}
      <dialog
        ref={dialog}
        aria-label="Order details"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <button
          className="close"
          disabled={busy}
          aria-label="Close order"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {sale ? (
          <div role="status">
            <CheckCircle2 />
            <h2>Order received</h2>
            <b>
              BL-{sale.order_no} · {item?.title}
            </b>
            <p>
              {sale.price
                ? amount(sale.price)
                : "We will contact you to confirm scope and pricing."}{" "}
              Keep your order number. No payment has been confirmed yet.
            </p>
            {method.startsWith("USD") ? (
              <p>
                USD invoice requested. Please wait for our quote before paying.
              </p>
            ) : (
              <Pay order={sale} />
            )}
            <p>
              Use the same verified email in your client portal to see orders
              and deliveries.
            </p>
            <a href="/portal">Client portal ↗</a>
          </div>
        ) : (
          item && (
            <form
              key={item.id + request.current}
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                B(true);
                E("");
                const f = new FormData(e.currentTarget);
                try {
                  const res = await fetch("/api/order", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      request_key: request.current,
                      offer_id: item.id,
                      shown_price: item.price,
                      buyer: f.get("buyer"),
                      person: f.get("person"),
                      details:
                        "[" + method + "] " + String(f.get("details")).trim(),
                    }),
                  });
                  if (!res.ok)
                    return E(
                      res.status === 429
                        ? "Too many requests. Try again later."
                        : "Check the details or reload to see updated pricing.",
                    );
                  P({ ...(await res.json()), request_id: request.current });
                  recordStep("Order submitted", item.title);
                } catch {
                  E(
                    "Connection interrupted. Retry here to avoid a duplicate order.",
                  );
                } finally {
                  B(false);
                }
              }}
            >
              <h2>{item.title}</h2>
              <b>{amount(item.price)}</b>
              <label>
                Payment preference
                <select
                  value={method}
                  onChange={(e) => methodTo(e.target.value)}
                >
                  <option>BDT · Request payment instructions</option>
                  <option>BDT · Bank transfer enquiry</option>
                  <option>BDT · bKash merchant enquiry</option>
                  <option>BDT · Nagad merchant enquiry</option>
                  <option>USD · International invoice request</option>
                </select>
              </label>
              <p>
                {method.startsWith("USD")
                  ? "Listed prices are in BDT. Wait for a separate USD quote and confirmed bank instructions before paying."
                  : "Payment methods depend on approval. Wait for official instructions. Do not send funds to a personal wallet."}
              </p>
              <input
                required
                minLength={2}
                maxLength={120}
                placeholder="Name and phone or WhatsApp"
                name="person"
                aria-label="Contact details"
              />
              <input
                required
                type="email"
                maxLength={254}
                name="buyer"
                placeholder="Email for your order"
                defaultValue={email}
                readOnly={!!email}
                aria-label="Order email"
              />
              <textarea
                required
                name="details"
                minLength={3}
                maxLength={1100}
                placeholder="Describe your requirements and timeline"
                aria-label="Requirements"
              />
              <p>
                We’ll use these details to process your order. No charge is made
                when you submit.
              </p>
              <button disabled={busy}>
                {busy ? "Submitting…" : "Place order"}
              </button>
              <a
                href={
                  "mailto:" +
                  site.email +
                  "?subject=" +
                  encodeURIComponent(item.title)
                }
              >
                Ask a question ↗
              </a>
              <p role="status">{error}</p>
            </form>
          )
        )}
      </dialog>
    </div>
  );
}
function OfferForm({ offer, done }: { offer?: Offer; done: () => void }) {
  const [busy, B] = useState(false),
    [notice, N] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!db || busy) return;
        const form = e.currentTarget,
          f = new FormData(form),
          values = {
            title: String(f.get("title")).trim(),
            description: String(f.get("description")).trim(),
            price: f.get("price") ? Number(f.get("price")) : null,
            platform: f.get("platform") || null,
            checkout: String(f.get("link")).trim() || null,
          };
        if (values.platform && !values.price)
          return N("Enter a price for paid software.");
        if (values.checkout && !values.price)
          return N("Enter a price before adding checkout.");
        B(true);
        const q = offer
          ? db
              .from("studio_offers")
              .update({ ...values, active: f.has("active") })
              .eq("id", offer.id)
          : db.from("studio_offers").insert(values);
        const r = await q.select("id").single();
        B(false);
        if (r.error)
          return N("Save failed. Check the price and secure payment URL.");
        N("Saved.");
        if (!offer) form.reset();
        done();
      }}
    >
      <input
        required
        name="title"
        aria-label="Offer title"
        placeholder="Package or service name"
        minLength={2}
        maxLength={100}
        defaultValue={offer?.title}
      />
      <textarea
        required
        name="description"
        aria-label="Package details"
        minLength={4}
        maxLength={500}
        placeholder="What is included? Specify term and renewal conditions."
        defaultValue={offer?.description}
      />
      <label>
        Product type
        <select name="platform" defaultValue={offer?.platform || ""}>
          <option value="">Service or package</option>
          <option value="Android">Paid Android app</option>
          <option value="Windows">Paid Windows app</option>
        </select>
      </label>
      <input
        name="price"
        aria-label="Price"
        type="number"
        min="1"
        max="100000000"
        placeholder="BDT · leave blank for a quote"
        defaultValue={offer?.price ?? ""}
      />
      <input
        type="url"
        name="link"
        pattern="https://.+"
        placeholder="Reusable merchant checkout link (optional)"
        maxLength={1000}
        defaultValue={offer?.checkout || ""}
      />
      {offer && (
        <label>
          <input type="checkbox" name="active" defaultChecked={offer.active} />{" "}
          Published
        </label>
      )}
      <button disabled={busy}>{offer ? "Save offer" : "Publish offer"}</button>
      <p role="status">{notice}</p>
    </form>
  );
}
function SaleCard({
  sale: s,
  admin,
  done,
}: {
  sale: Sale;
  admin: boolean;
  done: () => void;
}) {
  const [busy, B] = useState(false),
    [err, E] = useState("");
  const site = useSite();
  async function act(operation: string, f = new FormData()) {
    if (!db || busy) return;
    if (
      operation === "cancel" &&
      !confirm(
        "Cancel BL-" +
          s.order_no +
          "? Check that no payment has been collected.",
      )
    )
      return;
    B(true);
    E("");
    const r = await db.rpc("manage_order", {
      target: s.id,
      operation,
      amount: f.get("amount") ? Number(f.get("amount")) : null,
      link: f.get("link") || null,
      note: f.get("note") || null,
    });
    B(false);
    if (r.error)
      return E(
        "Could not update. Check the amount, unique payment reference and current status.",
      );
    done();
  }
  return (
    <section className="saleCard">
      <div className="row">
        <strong>
          BL-{s.order_no} · {s.product}
        </strong>
        <b>{s.state}</b>
      </div>
      <p>
        {new Date(s.created_at).toLocaleDateString()} · {amount(s.price)}
      </p>
      {admin && (
        <p>
          {s.contact} · {s.email}
        </p>
      )}
      <p>{s.brief}</p>
      {!admin &&
        (s.brief.startsWith("[USD") && s.state === "Quoted" ? (
          <p>Await the international invoice before paying.</p>
        ) : (
          <Pay order={s} />
        ))}
      {admin && s.state === "Requested" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("quote", new FormData(e.currentTarget));
          }}
        >
          <input
            name="amount"
            placeholder="Total price in BDT"
            type="number"
            min="1"
            max="100000000"
            required
          />
          <input
            name="link"
            placeholder="Order-specific payment link (optional)"
            type="url"
            pattern="https://.+"
            maxLength={1000}
          />
          <button disabled={busy}>Publish quote</button>
        </form>
      )}
      {admin && s.reported_reference && (
        <p>
          Customer reference · <b data-copy="">{s.reported_reference}</b> ·
          Verify independently
        </p>
      )}
      {admin && s.state === "Quoted" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("confirm", new FormData(e.currentTarget));
          }}
        >
          <p>
            Confirm only after matching the cleared amount in your merchant
            account.
          </p>
          <input
            required
            type="number"
            min="1"
            name="amount"
            placeholder="Verified amount received in BDT"
          />
          <input
            required
            minLength={3}
            maxLength={100}
            name="note"
            placeholder="Unique merchant transaction ID"
          />
          <button disabled={busy}>Confirm verified payment</button>
        </form>
      )}
      {admin && ["Requested", "Quoted"].includes(s.state) && (
        <button
          className="cancelSale"
          disabled={busy}
          onClick={() => act("cancel")}
        >
          Cancel order
        </button>
      )}
      {admin && s.reference && <p>Transaction · {s.reference}</p>}
      {admin && s.offer_id && s.state === "Paid" && (
        <PaidDelivery
          offer={s.offer_id}
          admin
          order={s.id}
          email={s.email}
          deliver={(f) => act("deliver", f)}
        />
      )}
      {admin && s.state === "Paid" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("deliver", new FormData(e.currentTarget));
          }}
        >
          <textarea
            required
            name="note"
            minLength={3}
            maxLength={1200}
            placeholder="Delivery instructions or access URL. Never include passwords."
          />
          <button disabled={busy}>Release to client portal</button>
        </form>
      )}
      {s.delivery?.startsWith("app:") && !admin && (
        <PaidDelivery
          admin={false}
          order={s.id}
          email={s.email}
          delivery={s.delivery}
        />
      )}
      {s.delivery && !s.delivery.startsWith("app:") && (
        <div data-copy="" className="delivery">
          <b>Delivery</b>
          <p>{s.delivery}</p>
          {/^https:\/\/[a-zA-Z0-9.-]+\/\S*$/.test(s.delivery) && (
            <a href={s.delivery} target="_blank" rel="noopener noreferrer">
              Open delivery ↗
            </a>
          )}
        </div>
      )}
      {admin && s.state === "Quoted" && s.checkout && (
        <p data-copy="">Checkout · {s.checkout}</p>
      )}
      <a
        href={
          "mailto:" +
          (admin ? s.email : site.email) +
          "?subject=" +
          encodeURIComponent("BL-" + s.order_no + " · " + s.product) +
          "&body=" +
          encodeURIComponent(
            "Order BL-" +
              s.order_no +
              " · " +
              s.state +
              " · " +
              amount(s.price) +
              (s.state === "Quoted" && s.checkout
                ? "\nPayment link: " + s.checkout
                : ""),
          )
        }
      >
        {admin ? "Email customer" : "Contact studio"} ↗
      </a>
      <p role="status">{err}</p>
    </section>
  );
}
export function Orders({ admin, email }: { admin: boolean; email: string }) {
  const [offers, O] = useState<Offer[]>([]),
    [sales, S] = useState<Sale[]>(),
    [version, R] = useState(0),
    [error, E] = useState(false),
    [filter, F] = useState("All"),
    [page, G] = useState(0);
  const done = () => R((n) => n + 1);
  useEffect(() => {
    let live = true;
    async function load() {
      if (!db) return;
      let q = db
        .from("studio_orders")
        .select("*")
        .order("order_no", { ascending: false })
        .range(page * 25, page * 25 + 24);
      if (filter !== "All") q = q.eq("state", filter);
      const [sales, items] = await Promise.all([
        q,
        admin
          ? db.from("studio_offers").select("*").order("created_at")
          : { data: [], error: null },
      ]);
      if (live) {
        E(!!sales.error || !!items.error);
        S(sales.data || []);
        O(items.data || []);
      }
    }
    load();
    return () => {
      live = false;
    };
  }, [version, admin, page, filter]);
  return (
    <div className="sales">
      {admin && <DownloadManager offers={offers} />}
      {admin ? (
        <details>
          <summary>Manage paid software, services & packages</summary>
          <p>
            Use merchant-hosted payment pages only. Leave the link blank to
            agree payment directly. Updates apply to new orders.
          </p>
          <details>
            <summary>Add an offer</summary>
            <OfferForm done={done} />
          </details>
          {offers.map((o) => (
            <details key={o.id}>
              <summary>
                {o.title} · {o.active ? amount(o.price) : "Hidden"}
              </summary>
              <OfferForm offer={o} done={done} />
            </details>
          ))}
        </details>
      ) : (
        <details>
          <summary>Place a new order</summary>
          <Catalogue email={email} />
          <button onClick={done}>Reload orders</button>
        </details>
      )}
      <div className="row">
        <h3>Order history</h3>
        <select
          aria-label="Order status"
          value={filter}
          onChange={(e) => {
            F(e.target.value);
            G(0);
          }}
        >
          {["All", "Requested", "Quoted", "Paid", "Delivered", "Cancelled"].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
      </div>
      {error ? (
        <p>Could not load orders. Refresh to retry.</p>
      ) : sales?.length === 0 ? (
        <p>No orders here yet.</p>
      ) : !sales ? (
        <p>Loading orders…</p>
      ) : (
        sales.map((s) => (
          <SaleCard sale={s} admin={admin} done={done} key={s.id} />
        ))
      )}
      {page > 0 && <button onClick={() => G(page - 1)}>Previous</button>}{" "}
      {sales?.length === 25 && (
        <button onClick={() => G(page + 1)}>Next</button>
      )}
    </div>
  );
}
