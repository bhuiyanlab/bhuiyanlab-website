"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
export default function Tracker() {
  const pathname = usePathname();
  useEffect(() => {
    if (
      navigator.doNotTrack === "1" ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl ||
      !crypto.randomUUID
    )
      return;
    try {
      if (localStorage.getItem("studioOwnerDevice") === "yes") return;
    } catch {}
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
    function send(action: string, detail = "") {
      try {
        if (localStorage.getItem("studioOwnerDevice") === "yes") return;
      } catch {}
      void fetch("/api/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        keepalive: true,
        body: JSON.stringify({
          id,
          action,
          source,
          detail,
          host: host.slice(0, 180),
        }),
      }).catch(() => {});
    }
    send(
      pathname.startsWith("/explore/")
        ? "Detail page"
        : location.pathname.startsWith("/demo")
          ? "Demo"
          : location.pathname === "/admin"
            ? "Admin"
            : location.pathname === "/portal"
              ? "Portal"
              : "Home",
      pathname.startsWith("/explore/") ? pathname.slice(9, 100) : "",
    );
    if (pathname === "/admin") return;
    const tag = new URLSearchParams(location.search).get("utm_source");
    if (
      tag &&
      ["linkedin", "facebook", "partner", "newsletter", "directory"].includes(
        tag,
      )
    )
      send("Campaign", tag);
    function step(event: Event) {
      const { action, detail } = (event as CustomEvent).detail;
      send(action, detail);
    }
    window.addEventListener("studio-step", step);
    const pending = new Map<Element, number>();
    const watched = new WeakSet<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target;
          window.clearTimeout(pending.get(el));
          pending.delete(el);
          if (entry.intersectionRatio < 0.35) continue;
          pending.set(
            el,
            window.setTimeout(() => {
              pending.delete(el);
              if (!el.isConnected || document.hidden) return;
              const product = el.getAttribute("data-product");
              send(product ? "Product view" : "Section view", product || el.id);
              observer.unobserve(el);
            }, 1100),
          );
        }
      },
      { threshold: [0, 0.35] },
    );
    function watch() {
      document
        .querySelectorAll("main section[id], [data-product]")
        .forEach((el) => {
          if (!watched.has(el)) {
            observer.observe(el);
            watched.add(el);
          }
        });
    }
    watch();
    const changes = new MutationObserver(watch);
    changes.observe(document.body, { childList: true, subtree: true });
    function click(e: MouseEvent) {
      const el = (e.target as Element)?.closest("a,button");
      const stepName = el?.getAttribute("data-step");
      if (stepName) {
        send(
          stepName,
          el?.closest("[data-product]")?.getAttribute("data-product") || "",
        );
        return;
      }
      const href = el?.getAttribute("href") || "";
      const section: Record<string, string> = {
        "#services": "Services",
        "#commerce": "Commerce",
        "#process": "Process",
      };
      if (el?.closest(".catalogue")) return;
      if (href.startsWith("mailto:"))
        send(el?.closest("dialog") ? "Email draft" : "Contact");
      else if (Object.hasOwn(section, href)) send(section[href]);
      else if (el?.matches("header .row > button:first-of-type,main button"))
        send("Project enquiry");
    }
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
    window.removeEventListener("studio-step", step);
    changes.disconnect();
    observer.disconnect();
    pending.forEach((timer) => window.clearTimeout(timer));
  }, [pathname]);
  return null;
}
