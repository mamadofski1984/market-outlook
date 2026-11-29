import { AppLink as Link } from "../../../../components/AppLink";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SeriesPanel } from "../../../../components/SeriesPanel";
import { getMarketRows, getTickers, groupSeries } from "../../../../lib/market/service";
import { readCommonIndicators, readCompanyObservations, readCompanyProfile, readEquitiesCatalog } from "../../../../lib/market/json-repository";
import { validateDefinitions } from "../../../../lib/equities/definitions";
import { isVerifiedReal } from "../../../../lib/market/provenance";
import { StatusCard, formatNumber } from "../../../../components/StatusCard";
import { DabalakFundamentals } from "../../../../components/DabalakFundamentals";
import { isOfficial } from "../../../../lib/market/calculations";
import { MarketCoverHeading } from "../../../../components/MarketCover";
import { EducationalBox } from "../../../../components/EducationalBox";
import { DailyMarketBrief } from "../../../../features/daily-market-brief/DailyMarketBrief";

const dabalakCodes: Record<string, string> = {
  revenue: "REV",
  "gross-profit": "GP",
  "operating-profit": "OP",
  "net-profit": "NI",
  "net-margin": "NM",
  "operating-cash-flow": "CFO",
  roe: "ROE",
  "pharma-gross-margin": "GM",
  "receivables-days": "DSO",
  "working-capital-financing": "DEBT_R",
};

export async function generateStaticParams() {
  if (process.env.NEXT_PUBLIC_PAGES_DEMO !== "1") return [];
  const [catalog, legacy] = await Promise.all([readEquitiesCatalog(), getTickers()]);
  return [...new Set([...catalog.companies, ...legacy].map(({ id }) => id))].map((ticker) => ({ ticker }));
}

async function CompanyDashboard({ ticker }: { ticker: string }) {
  const catalog = await readEquitiesCatalog();
  const listing = catalog.companies.find(({ id }) => id === ticker);
  if (!listing) return null;
  const [profile, rows, shared] = await Promise.all([
    readCompanyProfile(ticker), readCompanyObservations(ticker), readCommonIndicators(),
  ]);
  if (!profile) throw new Error("پروندهٔ شرکت در فهرست تعریف شده ولی فایل مشخصات ندارد: " + ticker);
  if (profile.entity_id !== listing.id) throw new Error("شناسهٔ پرونده با فهرست شرکت‌ها سازگار نیست: " + ticker);
  const industry = catalog.industries.find(({ id }) => id === listing.industry_id);
  const general = validateDefinitions(shared, "عمومی", 7);
  const specific = validateDefinitions(profile.indicators, "تخصصی", 3);
  const dabalak = ticker === "DBALK";
  return <div className="stack">
    {dabalak && <MarketCoverHeading name="pharma"><h1>{listing.name}</h1></MarketCoverHeading>}
    <header className="indicator-header">
      <div className="indicator-breadcrumb"><Link href="/markets/equities">سهام</Link>
        {industry && <><span aria-hidden="true">←</span><Link href={"/markets/equities/industry/" + industry.id}>{industry.name}</Link></>}
        <span aria-hidden="true">←</span>{listing.ticker}</div>
      {!dabalak && <h1>{listing.name}</h1>}
      {profile.description && <p>{profile.description}</p>}
    </header>
    {dabalak && <DabalakFundamentals rows={rows.filter(row => isOfficial(row) && row.code !== undefined)} />}
    {[general, specific].map((definitions) => <section key={definitions[0].importance_scope} className="stack">
      <h2>شاخص‌های {definitions[0].importance_scope}</h2>
      <div className="market-card-grid">{definitions.map(({ id, label, importance_pct }) => {
        const latest = rows.findLast((row) => dabalak
          ? row.code === dabalakCodes[id] && isOfficial(row)
          : (row.indicator === label || row.indicator === id) && isVerifiedReal(row));
        return <div className="stack" key={id}>
          <StatusCard label={label} observation={latest} />
          {importance_pct !== null && <p className="market-note">اهمیت {formatNumber(importance_pct)}٪</p>}
        </div>;
      })}</div>
    </section>)}
    {!dabalak && groupSeries(rows.filter(isVerifiedReal)).map((group) => <SeriesPanel key={group[0].observation_id} rows={group} />)}
    {dabalak && <><EducationalBox topic="pharma" /><DailyMarketBrief /></>}
  </div>;
}

export default async function TickerPage({ params }: { params: Promise<{ ticker: string }> }) {
  if (process.env.NEXT_PUBLIC_PAGES_DEMO !== "1") await connection();
  const { ticker } = await params;
  const company = await CompanyDashboard({ ticker });
  if (company) return company;
  const entry = (await getTickers()).find((item) => item.id === ticker);
  if (!entry) notFound();
  const rows = await getMarketRows("equities", entry.entity, entry.id);
  return <div className="stack">
    <div className="section-title"><h1>{entry.entity}</h1></div>
    {entry.tradeMarkets.length > 0 && <section className="panel"><h2>معاملات مرتبط</h2><ul>{entry.tradeMarkets.map((trade) =>
      <li key={trade}><Link href={"/markets/equities?" + new URLSearchParams({ trade, entity: entry.entity, entity_id: entry.id })}>
        {trade === "commodities" ? "بورس کالا" : "بورس انرژی"}
      </Link></li>)}</ul></section>}
    {groupSeries(rows).map((group) => <SeriesPanel rows={group} key={group[0].observation_id}/>)}
    {!rows.length && <section className="panel"><p>داده‌ای برای این نماد منتشر نشده است.</p></section>}
  </div>;
}
