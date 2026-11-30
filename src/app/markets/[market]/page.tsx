import { Suspense } from "react";
import { notFound } from "next/navigation";
import { MarketView, type MarketQuery } from "../../../components/MarketView";
import { StaticMarketView } from "../../../components/StaticMarketView";
import { getRouteRows, getTickers, marketRoutes, type MarketRoute } from "../../../lib/market/service";
import type { MarketCoverName } from "../../../components/MarketCover";
import { EducationalBox, type Lesson } from "../../../components/EducationalBox";
import { DailyMarketBrief } from "../../../features/daily-market-brief/DailyMarketBrief";

const sections: Partial<Record<MarketRoute, { lesson: Lesson; cover?: MarketCoverName }>> = {
  "data-charts": { lesson: "data-charts" },
  scenarios: { lesson: "scenarios" },
  macro: { cover: "macro", lesson: "macro" },
  "gold-fx": { cover: "gold", lesson: "gold-fx" },
  gold: { cover: "gold", lesson: "gold" },
  silver: { cover: "silver", lesson: "silver" },
  commodities: { cover: "commodities", lesson: "commodities" },
  oil: { cover: "oil", lesson: "oil" },
  housing: { cover: "housing", lesson: "housing" },
  "money-flow": { lesson: "money-flow" },
};

export function generateStaticParams() {
  return process.env.NEXT_PUBLIC_PAGES_DEMO === "1" ? Object.keys(marketRoutes).filter((market) => market !== "equities").map((market) => ({ market })) : [];
}

export default async function MarketPage({ params, searchParams }: {
  params: Promise<{ market: string }>;
  searchParams: Promise<MarketQuery>;
}) {
  const { market } = await params;
  if (!Object.hasOwn(marketRoutes, market)) notFound();
  const route = marketRoutes[market as MarketRoute];
  const [allRows, tickers] = await Promise.all([getRouteRows(market as MarketRoute), market === "equities" ? getTickers() : []]);
  const section = sections[market as MarketRoute];
  const props = { market, title: route.title, allRows, tickers, cover: section?.cover };
  const view = process.env.NEXT_PUBLIC_PAGES_DEMO === "1"
    ? <Suspense fallback={<MarketView {...props} query={{}} browserQuery />}>
      <StaticMarketView {...props} />
    </Suspense>
    : <MarketView {...props} query={await searchParams} />;
  return <div className="stack">
    {view}
    {section && <><EducationalBox topic={section.lesson} indicators={[...new Set(allRows.map(row => row.indicator))]} /><DailyMarketBrief /></>}
  </div>;
}
