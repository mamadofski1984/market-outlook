import { Suspense } from "react";
import { AppLink as Link } from "../../../components/AppLink";
import { MarketView, type MarketQuery } from "../../../components/MarketView";
import { StaticMarketView } from "../../../components/StaticMarketView";
import { readEquitiesCatalog } from "../../../lib/market/json-repository";
import { getRouteRows } from "../../../lib/market/service";
import { MarketCoverHeading } from "../../../components/MarketCover";
import { EducationalBox } from "../../../components/EducationalBox";
import { DailyMarketBrief } from "../../../features/daily-market-brief/DailyMarketBrief";

export default async function EquitiesPage({ searchParams }: { searchParams: Promise<MarketQuery> }) {
  const [catalog, allRows] = await Promise.all([readEquitiesCatalog(), getRouteRows("equities")]);
  const props = { market: "equities", title: "شاخص‌های بازار سهام", allRows, tickers: [] };
  const industries = <section className="panel industry-directory"><h2>صنایع و نمادها</h2><div className="industry-grid">
    {catalog.industries.map(industry => <section key={industry.id} className="stack">
      <h3><Link href={"/markets/equities/industry/" + industry.id}>{industry.name}</Link></h3>
      <nav className="indicator-switcher" aria-label={"نمادهای " + industry.name}>
        {catalog.companies.filter(company => company.industry_id === industry.id).map(company =>
          <Link href={"/markets/equities/" + company.id} key={company.id}>{company.ticker}</Link>)}
      </nav>
    </section>)}</div>
  </section>;

  const view = process.env.NEXT_PUBLIC_PAGES_DEMO === "1"
    ? <Suspense fallback={<MarketView {...props} query={{}} browserQuery />}>
      <StaticMarketView {...props} />
    </Suspense>
    : <MarketView {...props} query={await searchParams} />;
  return <div className="stack">
    <MarketCoverHeading name="equities"><h2>بازار سهام</h2></MarketCoverHeading>
    {industries}
    {view}
    <EducationalBox topic="equities" />
    <DailyMarketBrief />
  </div>;
}
