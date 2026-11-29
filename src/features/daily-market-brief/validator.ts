import type { BriefRecord } from "./snapshot";

const forbidden = {
  causal: /به (?:دلیل|علت|خاطر|واسطه)|در (?:پی|نتیجه)|(?:باعث|موجب|منجر به) (?:شد|می شود|شده)|ناشی از/,
  prediction: /خواهد (?:رسید|یافت|کرد|شد|بود)|تا پایان (?:روز|هفته|ماه|سال)|پیش بینی|انتظار می رود|احتمال دارد/,
  advice: /(?:فرصت|زمان) (?:خرید|فروش)|(?:خرید|فروش|سرمایه گذاری) کنید|بخرید|بفروشید|نگه دارید|توصیه می|پیشنهاد می/,
};

export const comparison = {
  روزانه: "نسبت به روز گذشته",
  هفتگی: "نسبت به هفته گذشته",
  ماهانه: "نسبت به ماه گذشته",
} as const;

export const formatBriefNumber = (value: number) => new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 20,
}).format(value);

function normalize(text: string) {
  return text.normalize("NFKC")
    .replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) & 15))
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u0640\u064B-\u065F\u0670]/g, "")
    .replace(/[\u200C\u200D]/g, " ").replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ").trim();
}

function extractNumbers(text: string) {
  return [...text.matchAll(/[+−-]?(?:\d{1,3}(?:[,٬]\d{3})+(?!\d)|\d+)(?:[.٫]\d+)?(?:[eE][+-]?\d+)?/g)]
    .map(([token]) => Number(token.replace(/[,٬]/g, "").replace("٫", ".").replace("−", "-")));
}

function figures(row: BriefRecord) {
  return [row.value, row.changePct, row.competitionPct].filter((value): value is number =>
    typeof value === "number" && Number.isFinite(value));
}

export function validateSummary(draft: string, records: readonly BriefRecord[]) {
  const text = normalize(draft);
  const allowed = new Set(records.flatMap(figures));
  const issues = new Set<string>();
  if (!text) issues.add("empty");
  if (extractNumbers(text).some(number => !allowed.has(number))) issues.add("unknown_number");
  for (const [issue, pattern] of Object.entries(forbidden)) {
    if (pattern.test(text)) issues.add(issue);
  }

  const estimates = records.filter(row => row.status === "تخمینی");
  if (estimates.length) {
    const official = new Set(records.filter(row => row.status === "قطعی").flatMap(figures));
    const clauses = normalize(draft.replace(/\r?\n/g, "؛")).split(/[؛!?؟]|\.(?!\d)/);
    for (const clause of clauses) {
      const numbers = extractNumbers(clause);
      if (!numbers.length) continue;
      for (const row of estimates) {
        const name = normalize(row.name);
        const mentionsEstimate = clause.includes(name) || figures(row).some(value =>
          !official.has(value) && numbers.includes(value));
        if (mentionsEstimate && !clause.includes(name + " (تخمینی)")) issues.add("missing_label");
      }
    }
  }
  return [...issues];
}

export function resolveSummary(records: readonly BriefRecord[], draft?: string) {
  if (draft && validateSummary(draft, records).length === 0) return draft.trim().split(/\r?\n+/);

  return records.map(row => {
    const status = row.status === "تخمینی" ? " (تخمینی)" : "";
    const sign = row.changePct > 0 ? "+" : "";
    const change = sign + formatBriefNumber(row.changePct) + "٪ " + comparison[row.changePeriod ?? "روزانه"];
    const competition = row.competitionPct === undefined ? "" : " و رقابت " + formatBriefNumber(row.competitionPct) + "٪";
    return `${row.name}${status} در سطح ${formatBriefNumber(row.value)} ${row.unit} ثبت شد (${change}${competition}).`;
  });
}
