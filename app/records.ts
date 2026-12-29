export async function allRows<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = [];
  for (;;) {
    const page = await load(rows.length, rows.length + 499);
    if (page.error || !page.data) return { data: null, error: page.error };
    rows.push(...page.data);
    if (page.data.length < 500) return { data: rows, error: null };
  }
}
