export type ChangePeriod = "روزانه" | "هفتگی" | "ماهانه";

export interface BriefRecord {
  readonly name: string;
  readonly value: number;
  readonly unit: string;
  readonly changePct: number;
  readonly changePeriod?: ChangePeriod;
  readonly competitionPct?: number;
  readonly status: "قطعی" | "تخمینی";
  readonly note?: string;
}

export const snapshot = {
  date: "2026-11-29",
  referenceLabel: "یکشنبه ۹ آذر ۱۴۰۵",
  records: [
    { name: "شاخص کل بورس", value: 9068860, unit: "واحد", changePct: 1.9, changePeriod: "روزانه", status: "قطعی" },
    { name: "شاخص هم‌وزن", value: 2698646, unit: "واحد", changePct: 1.11, changePeriod: "روزانه", status: "قطعی" },
    { name: "گواهی سپرده سکه طلا", value: 2676085500, unit: "تومان", changePct: 0.6, changePeriod: "روزانه", status: "قطعی" },
    { name: "دلار مرکز مبادله", value: 1967528, unit: "ریال", changePct: 0.2, changePeriod: "روزانه", status: "قطعی" },
    { name: "انس جهانی طلا", value: 3652.8, unit: "دلار", changePct: 0, changePeriod: "روزانه", status: "قطعی", note: "بازارهای جهانی در روز یکشنبه تعطیل بودند." },
    { name: "نفت برنت", value: 94.08, unit: "دلار", changePct: 0, changePeriod: "روزانه", status: "قطعی", note: "بازارهای جهانی در روز یکشنبه تعطیل بودند." },
    { name: "شمش فولاد بورس کالا", value: 1009060, unit: "ریال", changePct: 10.6, changePeriod: "هفتگی", competitionPct: 37, status: "قطعی" },
    { name: "تورم نقطه‌به‌نقطه", value: 85.8, unit: "درصد", changePct: 0, changePeriod: "ماهانه", status: "قطعی" },
  ] satisfies readonly BriefRecord[],
  // This supplied editorial copy is fixed to this snapshot and never received from a generator.
  publishedText: [
    "در معاملات امروز بورس تهران، شاخص کل با رشد ۱٫۹ درصدی به ۹,۰۶۸,۸۶۰ واحد رسید و شاخص هم‌وزن نیز ۱٫۱۱ درصد افزایش یافت و در سطح ۲,۶۹۸,۶۴۶ واحد ایستاد.",
    "در بازارهای داخلی ارز، طلا و کالا، گواهی سپرده سکه طلا با ۰٫۶ درصد رشد به ۲,۶۷۶,۰۸۵,۵۰۰ تومان و نرخ دلار مرکز مبادله با ۰٫۲ درصد افزایش به ۱,۹۶۷,۵۲۸ ریال رسید. در بورس کالا، شمش فولاد در سطح ۱,۰۰۹,۰۶۰ ریال معامله شد که نسبت به هفته‌ی گذشته ۱۰٫۶ درصد رشد داشته و میزان رقابت برای این محصول در معاملات امروز ۳۷ درصد ثبت شد.",
    "در بازارهای جهانی، به دلیل تعطیلی روز یکشنبه، انس جهانی طلا در ۳,۶۵۲٫۸ دلار و نفت برنت در ۹۴٫۰۸ دلار بدون تغییر (۰٫۰۰ درصد) باقی ماندند. همچنین آخرین نرخ قطعی تورم نقطه‌به‌نقطه ۸۵٫۸ درصد (بدون تغییر، ۰٫۰۰ درصد) است.",
  ],
};
