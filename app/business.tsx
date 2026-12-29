"use client";
import { useState, useEffect } from "react";
import { db } from "./site";
type Lead = { stage: string; service: string; follow_up: string | null };
export function Pipeline({
  leads,
  stage,
  setStage,
}: {
  leads: Lead[];
  stage: string;
  setStage: (v: string) => void;
}) {
  const stats = Object.entries(
    leads.reduce<Record<string, number>>((r, l) => {
      r[l.stage] = (r[l.stage] || 0) + 1;
      return r;
    }, {}),
  );
  const won = leads.filter((l) => l.stage === "Won").length;
  return (
    <>
      <p>
        {leads.length} enquiries ·{" "}
        {leads.length ? Math.round((won * 100) / leads.length) : 0}% won
      </p>
      <label>
        Filter by stage
        <select value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All stages</option>
          {stats.map(([k, n]) => (
            <option key={k} value={k}>
              {k} ({n})
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
export function InvoicePay({ id }: { id: string }) {
  const [msg, M] = useState("");
  return (
    <>
      <button
        disabled={msg === "Connecting…"}
        onClick={async () => {
          M("Connecting…");
          try {
            const session = await db?.auth.getSession();
            const response = await fetch("/api/payment", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: "Bearer " + session?.data.session?.access_token,
              },
              body: JSON.stringify({ id }),
            });
            if (!response.ok) throw Error();
            const { url } = await response.json();
            if (new URL(url).origin !== "https://securepay.sslcommerz.com")
              throw Error();
            location.assign(url);
          } catch {
            M("Check your billing profile and phone or contact support.");
          }
        }}
      >
        Pay with SSLCommerz
      </button>
      <p role="status">{msg}</p>
    </>
  );
}
export function useGateway(admin: boolean) {
  const [enabled, E] = useState(false);
  useEffect(() => {
    if (!admin)
      fetch("/api/payment")
        .then((r) => r.json())
        .then((r) => E(r.enabled === true))
        .catch(() => E(false));
  }, [admin]);
  return enabled;
}
