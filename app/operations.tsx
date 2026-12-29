"use client";
import { allRows } from "./records";
import { useEffect, useState } from "react";
import { db } from "./site";
type Item = {
  id: string;
  kind: string;
  title: string;
  project_id: string;
  due: string;
  closed: boolean;
  fee_paisa: number | null;
  cycle_months: number;
};
type Reply = {
  id: string;
  sent: string;
  staff: boolean;
  body: string;
  ticket_id: string;
};
type Entry = {
  id: number;
  entity: string;
  operation: string;
  happened: string;
  record_id: string;
};
export function useOperations(admin: boolean, version: number) {
  const [items, I] = useState<Item[]>([]),
    [replies, R] = useState<Reply[]>([]),
    [log, L] = useState<Entry[]>([]),
    [status, S] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    let active = true;
    if (!db) return;
    Promise.all([
      allRows((start, end) =>
        db!
          .from("project_items")
          .select("*")
          .order("due")
          .order("id")
          .range(start, end),
      ),
      allRows((start, end) =>
        db!
          .from("ticket_replies")
          .select("*")
          .order("sent")
          .order("id")
          .range(start, end),
      ),
      admin
        ? db
            .from("activity_log")
            .select("id,entity,operation,happened,record_id")
            .order("id", { ascending: false })
            .limit(30)
        : { data: [] },
    ]).then(([i, r, l]) => {
      if (!active) return;
      if (!i.data || !r.data || !l.data) {
        S("Some workspace records could not load. Refresh to retry.");
        return;
      }
      I(i.data);
      R(r.data);
      L(l.data);
    });
    return () => {
      active = false;
    };
  }, [version, admin]);
  return { items, replies, log, status, busy, S, B };
}
export function overdue(date: string) {
  return (
    date < new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Dhaka" })
  );
}
