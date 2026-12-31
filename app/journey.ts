// Only explicitly selected public catalogue information belongs here.
export function recordStep(action: string, detail: string) {
  if (
    action === "Product search" &&
    (/[@:/]|(?:\d[ .-]*){6}|[০-৯]{6}/u.test(detail) || detail.length > 60)
  )
    detail = "Private query";
  window.dispatchEvent(
    new CustomEvent("studio-step", {
      detail: { action, detail: detail.slice(0, 100) },
    }),
  );
}
export function matchesProduct(query: string, ...fields: string[]) {
  const text = fields.join(" ").normalize("NFC").toLowerCase();
  return query
    .normalize("NFC")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
