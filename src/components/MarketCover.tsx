import Image from "next/image";
import type { ReactNode } from "react";

const covers = {
  home: ["home-command-center", "جلسه تحلیلگران بازار با چشم‌انداز تهران و البرز"],
  macro: ["domestic-iran-economy", "میز پژوهش اقتصاد ایران با گزارش‌ها و نمودارهای اقتصادی"],
  global: ["global-trade", "بندر تجاری و کشتی کانتینری در حال بارگیری"],
  gold: ["investment-gold-bullion", "شمش، سکه و ترازوی طلا"],
  silver: ["fine-silver-bullion", "شمش و دانه‌های نقره کنار کولیس"],
  equities: ["stock-exchange-building", "نمای داخلی سالن بورس با تابلوی معاملات"],
  commodities: ["industrial-metals", "مس، آلومینیوم و کلاف فولاد در محوطه بارگیری"],
  oil: ["brent-oil", "سکوی نفتی و نفتکش در دریای شمال"],
  housing: ["real-estate-housing", "محله مسکونی تهران با چشم‌انداز البرز"],
  pharma: ["pharma-dabalak", "تصویر مفهومی خط تولید دارو از پشت شیشه"],
} as const;

export type MarketCoverName = keyof typeof covers;

export function MarketCover({ name, eager = false }: { name: MarketCoverName; eager?: boolean }) {
  const [filename, alt] = covers[name];
  const prefix = process.env.NEXT_PUBLIC_PAGES_DEMO === "1" ? "/market-outlook" : "";
  return <div className="market-cover">
    <Image src={prefix + "/images/market-outlook-core-" + filename + "-16x9.webp"} alt={alt}
      width={1360} height={765} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />
  </div>;
}

export function MarketCoverHeading({ name, children }: { name: MarketCoverName; children: ReactNode }) {
  return <div className="market-banner market-visual">
    <MarketCover name={name} eager />
    <div className="market-banner-copy">{children}</div>
  </div>;
}
