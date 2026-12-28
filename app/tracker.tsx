"use client";
import { useEffect } from "react";
export default function Tracker() {
  useEffect(() => {
    if (
      navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl ||
      !crypto.randomUUID
    )
      return;
    let id = crypto.randomUUID() as string;
    try {
      id = sessionStorage.getItem("studioVisit") || id;
      sessionStorage.setItem("studioVisit", id);
    } catch {}
    const host = document.referrer ? new URL(document.referrer).hostname : "";
    const source = !host
      ? "Direct"
      : host === location.hostname
        ? "Internal"
        : /google|bing|duckduckgo/.test(host)
          ? "Search"
          : /facebook|instagram|linkedin|t.co$/.test(host)
            ? "Social"
            : "Referral";
    function send(action: string) {
      void fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        body: JSON.stringify({ id, action, source }),
      }).catch(() => {});
    }
    send(
      location.pathname.startsWith("/demo")
        ? "Demo"
        : location.pathname === "/admin"
          ? "Admin"
          : location.pathname === "/portal"
            ? "Portal"
            : "Home",
    );
    if (location.pathname !== "/") return;
    function click(e: MouseEvent) {
      const el = (e.target as Element)?.closest("a,button");
      const href = el?.getAttribute("href") || "";
      const section: Record<string, string> = {
        "#services": "Services",
        "#commerce": "Commerce",
        "#process": "Process",
      };
      if (href.startsWith("mailto:"))
        send(el?.closest("dialog") ? "Email draft" : "Contact");
      else if (Object.hasOwn(section, href)) send(section[href]);
      else if (el?.matches("header .row > button:first-of-type,main button"))
        send("Project enquiry");
    }
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  return null;
}
