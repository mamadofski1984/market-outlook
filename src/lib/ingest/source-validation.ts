/** Comparison key only. Keep the source spelling for display and audit. */
export function entityKey(value: string): string {
  return value.normalize("NFKC").replace(/[يى]/gu, "ی").replace(/ك/gu, "ک")
    .replace(/[\u200c\u200d\u200e\u200f]/gu, " ").replace(/\s+/gu, " ").trim()
    .replace(/^شرکت\s+/u, "").replace(/\s*\(?سهامی\s+(?:عام|خاص)\)?$/u, "").trim()
    .replace(/\s+/gu, "");
}

export function reportMatchesCompany(title: string, aliases: readonly string[]): boolean {
  const match = title.replace(/[\u200c\u200d]/gu, " ").trim().match(/\(\s*(شرکت\s+.+)\)\s*$/u);
  return !match || aliases.some(alias => entityKey(alias) === entityKey(match[1]));
}

export function externalUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value) || /[\u0000-\u0020\\]/u.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url.href;
  } catch { return; }
}
