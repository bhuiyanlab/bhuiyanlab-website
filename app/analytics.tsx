"use client";
import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Visit = {
  id: number;
  visit: string;
  action: string;
  region: string;
  device: string;
  source: string;
  happened_at: string;
};
const when = (date: string) =>
  new Date(date).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
export default function Analytics({ client }: { client: SupabaseClient }) {
  const [days, setDays] = useState(7),
    [rows, setRows] = useState<Visit[]>(),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError(false);
    async function refresh() {
      const { data, error } = await client
        .from("studio_visits")
        .select("*")
        .gte(
          "happened_at",
          new Date(Date.now() - days * 86400000).toISOString(),
        )
        .order("happened_at", { ascending: false })
        .limit(1000);
      if (active) {
        setError(!!error);
        if (data) setRows(data);
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [client, days]);
  const views =
    rows?.filter((v) =>
      ["Home", "Portal", "Admin", "Demo"].includes(v.action),
    ) || [];
  const count = (items: Visit[]) => new Set(items.map((v) => v.visit)).size;
  return (
    <div className="insights">
      <div className="row">
        <strong>Visitor activity</strong>
        <select
          aria-label="Reporting period"
          value={days}
          onChange={(e) => setDays(+e.target.value)}
        >
          {[1, 7, 30].map((n) => (
            <option key={n} value={n}>
              Last {n === 1 ? "24 hours" : n + " days"}
            </option>
          ))}
        </select>
      </div>
      <p>Dhaka time · Approximate locations · Updated every minute</p>
      {error ? (
        <p role="alert">Report unavailable. Please refresh.</p>
      ) : !rows ? (
        <p>Loading activity…</p>
      ) : !rows.length ? (
        <p>No activity recorded yet.</p>
      ) : (
        <>
          {rows.length === 1000 && <p>Showing the latest 1,000 events.</p>}
          <div className="metrics">
            {Object.entries({
              Sessions: count(rows),
              "Page views": views.length,
              "Active · 5 min": count(
                rows.filter(
                  (v) => Date.now() - Date.parse(v.happened_at) < 300000,
                ),
              ),
              "Enquiry opens": rows.filter(
                (v) => v.action === "Project enquiry",
              ).length,
            }).map(([t, n]) => (
              <section key={t}>
                {t}
                <h2>{n}</h2>
              </section>
            ))}
          </div>
          <div className="breakdown">
            {(["region", "source", "device", "action"] as const).map(
              (field) => {
                const scores = new Map<string, number>();
                const list = field === "action" ? rows : views;
                for (const v of list)
                  scores.set(v[field], (scores.get(v[field]) || 0) + 1);
                return (
                  <section key={field}>
                    <h3>
                      {field === "action" ? "Events" : "Views by " + field}
                    </h3>
                    {[...scores]
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 8)
                      .map(([name, n]) => (
                        <div key={name}>
                          <div className="row">
                            <span>{name}</span>
                            <b>{n}</b>
                          </div>
                          <progress max={list.length} value={n} />
                        </div>
                      ))}
                  </section>
                );
              },
            )}
          </div>
          <h3>Latest activity</h3>
          {rows.slice(0, 40).map((v) => (
            <div key={v.id} className="eventLine">
              <time>{when(v.happened_at)}</time>
              <b>{v.action}</b>
              <span>{v.region}</span>
              <span>
                {v.source} · {v.device}
              </span>
              <small>Session {v.visit.slice(0, 6)}</small>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
