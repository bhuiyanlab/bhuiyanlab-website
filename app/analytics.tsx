"use client";
import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allRows } from "./records";
type Visit = {
  detail?: string;
  ip_address?: string;
  referrer_host?: string;
  browser?: string;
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
  const [revision, refreshReport] = useState(0),
    [busy, B] = useState(false),
    [notice, N] = useState(""),
    [limit, L] = useState(40);
  const [session, selectSession] = useState("");
  const [days, setDays] = useState(7),
    [rows, setRows] = useState<Visit[]>(),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setRows(undefined);
    setError(false);
    async function refresh() {
      const since = new Date(Date.now() - days * 86400000).toISOString();
      const { data, error } = await allRows<Visit>((start, end) =>
        client
          .from("studio_visits")
          .select("*")
          .gte("happened_at", since)
          .order("happened_at", { ascending: false })
          .order("id", { ascending: false })
          .range(start, end),
      );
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
  }, [client, days, revision]);
  const views =
    rows?.filter((v) =>
      ["Home", "Portal", "Admin", "Demo", "Detail page"].includes(v.action),
    ) || [];
  const count = (items: Visit[]) => new Set(items.map((v) => v.visit)).size;
  const events = session
    ? rows?.filter((v) => v.visit === session).reverse()
    : rows;
  return (
    <div className="insights">
      <div className="row">
        <strong>Visitor activity</strong>
        <select
          aria-label="Reporting period"
          value={days}
          onChange={(e) => {
            selectSession("");
            setDays(+e.target.value);
          }}
        >
          {[1, 7, 30].map((n) => (
            <option key={n} value={n}>
              Last {n === 1 ? "24 hours" : n + " days"}
            </option>
          ))}
        </select>
      </div>
      <button
        disabled={busy}
        onClick={async () => {
          if (
            !confirm(
              "Reset visitor analytics for every reporting period? Orders and downloads will stay unchanged.",
            )
          )
            return;
          B(true);
          const r = await client.rpc("reset_visitor_counts");
          B(false);
          if (r.error) return N("Reset failed. Please try again.");
          selectSession("");
          setRows([]);
          L(40);
          refreshReport((n) => n + 1);
          N("Report reset. Only new visits will appear.");
        }}
      >
        Reset visitor counts
      </button>
      <p role="status">{notice}</p>
      <p>
        Admin browsers are excluded. Recent owner login IPs are excluded for
        seven days and may be shared by other visitors.
      </p>
      <p>Dhaka time · Approximate locations · Updated every minute</p>
      {error ? (
        <p role="alert">Report unavailable. Please refresh.</p>
      ) : !rows ? (
        <p>Loading activity…</p>
      ) : (
        <>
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
          <h3>
            {session ? "Session journey · oldest first" : "Latest activity"}
          </h3>
          {session && (
            <button
              onClick={() => {
                selectSession("");
                L(40);
              }}
            >
              All visitors
            </button>
          )}
          {events?.slice(0, limit).map((v) => (
            <div key={v.id} className="eventLine">
              <time>{when(v.happened_at)}</time>
              <b style={{ overflowWrap: "anywhere" }}>
                {v.action}
                {v.detail && " · " + v.detail}
              </b>
              <span>{v.region}</span>
              <span>
                {v.source} · {v.device}
              </span>
              <small style={{ overflowWrap: "anywhere" }}>
                <button
                  onClick={() => {
                    selectSession(v.visit);
                    L(40);
                  }}
                >
                  Session {v.visit.slice(0, 6)}
                </button>
                <br />
                IP {v.ip_address || "Unavailable"}
                <br />
                {v.browser || "Unknown browser"}
                <br />
                {v.referrer_host || "No referring domain"}
              </small>
            </div>
          ))}
          {(events?.length || 0) > limit && (
            <button onClick={() => L(limit + 40)}>Show more activity</button>
          )}
        </>
      )}
    </div>
  );
}
