import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AppLink as Link } from "../../../../../components/AppLink";
import { DataReadinessBadge } from "../../../../../components/DataReadinessBadge";
import { MarketChart } from "../../../../../components/MarketChart";
import { readEquitiesCatalog, readIndustryObservations } from "../../../../../lib/market/json-repository";
import { isVerifiedReal } from "../../../../../lib/market/provenance";
import { growthPoints } from "../../../../../lib/market/service";
import { industryForObservation, isTsetmcSource } from "../../../../../lib/equities/partitions";
import { MarketCoverHeading } from "../../../../../components/MarketCover";
import { EducationalBox } from "../../../../../components/EducationalBox";
import { DailyMarketBrief } from "../../../../../features/daily-market-brief/DailyMarketBrief";

export async function generateStaticParams() {
  return process.env.NEXT_PUBLIC_PAGES_DEMO === "1"
    ? (await readEquitiesCatalog()).industries.map(({ id }) => ({ industry: id })) : [];
}

export default async function IndustryPage({ params }: { params: Promise<{ industry: string }> }) {
  if (process.env.NEXT_PUBLIC_PAGES_DEMO !== "1") await connection();
  const { industry } = await params;
  const catalog = await readEquitiesCatalog();
  const entry = catalog.industries.find(({ id }) => id === industry);
  if (!entry) notFound();

  const rows = (await readIndustryObservations(entry.id)).filter((row) =>
    industryForObservation(row, catalog)?.id === entry.id && isTsetmcSource(row.source_url));
  const real = rows.filter(isVerifiedReal);
  const source = real.at(-1);
  const points = growthPoints(rows);
  const companies = catalog.companies.filter(({ industry_id }) => industry_id === entry.id);
  return <div className="stack">
    {entry.id === "pharma" && <MarketCoverHeading name="pharma"><h1>صنعت {entry.name}</h1></MarketCoverHeading>}
    <header className="indicator-header">
      <div className="indicator-breadcrumb"><Link href="/markets/equities">سهام</Link><span aria-hidden="true">←</span>{entry.name}</div>
      {entry.id !== "pharma" && <h1>صنعت {entry.name}</h1>}
    </header>
    {entry.index_indicator && <section className="panel stack">
      <h2 className="data-heading">{entry.index_indicator}{!real.length && <DataReadinessBadge />}</h2>
      <p>{source ? <>منبع آخرین داده <a href={source.source_url}>{source.source_name}</a></> : <>مرجع مورد انتظار <a href={entry.source_url}>{entry.source_name}</a></>} · گروه <bdi>{entry.tsetmc_group_code}</bdi></p>
      {points.length ? <MarketChart title="رشد شاخص صنعت" series={[{ label: entry.index_indicator, points }]} mode="growth" fiveYear
        note={"پوشش داده از " + points[0].date + " تا " + points.at(-1)!.date} />
        : <p>تاریخچهٔ قطعی تأییدشده برای نمودار در دسترس نیست.</p>}
    </section>}
    <section className="panel stack">
      <h2>نمادهای صنعت {entry.name}</h2>
      <nav className="indicator-switcher" aria-label="نمادهای صنعت">
        {companies.map(({ id, ticker }) => <Link href={"/markets/equities/" + id} key={id}>{ticker}</Link>)}
      </nav>
    </section>
    <EducationalBox topic={entry.id === "pharma" ? "pharma" : "equities"} />
    {entry.id === "pharma" && <DailyMarketBrief />}
  </div>;
}
