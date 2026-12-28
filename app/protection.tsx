"use client";
import { useEffect, useState } from "react";
export default function Protection() {
  const [warn, set] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function guard(e: Event) {
      const target = e.target as Element;
      if (
        target?.closest?.(
          'input,textarea,select,[contenteditable="true"],[data-copy],a[href^="mailto:"]',
        ) ||
        document.activeElement?.matches("input,textarea")
      )
        return;
      if (
        e.type === "contextmenu" &&
        !target?.closest?.("img,svg") &&
        !window.getSelection()?.toString()
      )
        return;
      if (e.type === "dragstart" && !target?.closest?.("img,svg")) return;
      e.preventDefault();
      set(true);
      clearTimeout(timer);
      timer = setTimeout(() => set(false), 4800);
    }
    const events = ["copy", "dragstart", "contextmenu"];
    events.forEach((n) => document.addEventListener(n, guard));
    return () => {
      clearTimeout(timer);
      events.forEach((n) => document.removeEventListener(n, guard));
    };
  }, []);
  return (
    <>
      {warn && (
        <div role="alert" className="rightsAlert">
          © BhuiyanLab. Copying or reusing our design and content requires
          permission.{" "}
          <a href="/copyright.txt" target="_blank" rel="noopener">
            Read notice ↗
          </a>
        </div>
      )}
    </>
  );
}
