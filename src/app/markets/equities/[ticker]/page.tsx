import { MarketChart } from "../../../../components/MarketChart";
import { CodalSources } from "../../../../components/CodalSources";
import { safeId } from "../../../../lib/equities/partitions";
import { AppLink as Link } from "../../../../components/AppLink";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { SeriesPanel } from "../../../../components/SeriesPanel";
import { getMarketRows, getTickers, groupSeries } from "../../../../lib/market/service";
import { readCompanyReports, readCommonIndicators, readCompanyObservations, readCompanyProfile, readEquitiesCatalog } from "../../../../lib/market/json-repository";
import { validateDefinitions } from "../../../../lib/equities/definitions";
import { StatusCard, formatNumber } from "../../../../components/StatusCard";
import { DabalakFundamentals, type FundamentalTab } from "../../../../components/DabalakFundamentals";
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
  const [profile, rows, shared, reports] = await Promise.all([
    readCompanyProfile(ticker), readCompanyObservations(ticker), readCommonIndicators(), readCompanyReports(ticker),
  ]);
  if (!profile) throw new Error("پروندهٔ شرکت در فهرست تعریف شده ولی فایل مشخصات ندارد: " + ticker);
  if (profile.entity_id !== listing.id) throw new Error("شناسهٔ پرونده با فهرست شرکت‌ها سازگار نیست: " + ticker);
  const industry = catalog.industries.find(({ id }) => id === listing.industry_id);
  const dabalak = ticker === "DBALK";
  const general = dabalak ? validateDefinitions(shared, "عمومی", 7) : [];
  const specific = dabalak ? validateDefinitions(profile.indicators, "تخصصی", 3) : [];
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
    {dabalak && [general, specific].map((definitions) => <section key={definitions[0].importance_scope} className="stack">
      <h2>شاخص‌های {definitions[0].importance_scope}</h2>
      <div className="market-card-grid">{definitions.map(({ id, label, importance_pct }) => {
        const latest = rows.findLast((row) => dabalak
          ? row.code === dabalakCodes[id] && isOfficial(row)
          : (row.indicator === label || row.indicator === id) && isOfficial(row));
        return <div className="stack" key={id}>
          <StatusCard label={label} observation={latest} />
          {importance_pct !== null && <p className="market-note">اهمیت {formatNumber(importance_pct)}٪</p>}
        </div>;
      })}</div>
    </section>)}
    {!dabalak && <ImportedCompanyDashboard company={listing.ticker} rows={rows} fiscalMonth={profile.fiscal_year_end_month} />}
    <CodalSources rows={rows} reports={reports} />
    {dabalak && <><EducationalBox topic="dbalk" /><DailyMarketBrief /></>}
  </div>;
}

export default async function TickerPage({ params }: { params: Promise<{ ticker: string }> }) {
  if (process.env.NEXT_PUBLIC_PAGES_DEMO !== "1") await connection();
  const { ticker } = await params;
  if (!safeId(ticker)) notFound();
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
    <EducationalBox topic="company" indicators={rows.map(row => row.indicator)} />
    {!rows.length && <section className="panel"><p>داده‌ای برای این نماد منتشر نشده است.</p></section>}
  </div>;
}

const companyChartGroups: FundamentalTab[] = [
  { id: "monthly", label: "فروش ماهانه", codes: ["SALES"] },
  { id: "income", label: "فروش و سود خالص", codes: ["REVENUE", "NET_PROFIT"], line: "NET_PROFIT" },
  { id: "structure", label: "ساختار سود و زیان", codes: ["REVENUE", "COST_OF_REVENUE", "OPERATING_PROFIT", "NET_PROFIT", "GROSS_PROFIT", "FINANCIAL_EXPENSE"] },
  { id: "cash", label: "جریان نقد عملیاتی", codes: ["OPERATING_CASH_FLOW"] },
  { id: "balance", label: "ترازنامه", codes: ["CURRENT_ASSETS", "NON_CURRENT_ASSETS", "TOTAL_ASSETS",
    "CURRENT_LIABILITIES", "NON_CURRENT_LIABILITIES", "TOTAL_LIABILITIES", "TOTAL_EQUITY"] },
];

const fiscalMonths = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const preferredRatios = ["GROSS_MARGIN", "NET_MARGIN", "OPERATING_MARGIN", "ROE", "PE", "PB",
  "EQUITY_TO_ASSETS", "LIABILITIES_TO_ASSETS", "COST_TO_REVENUE", "BANK_COST_TO_INCOME"];

function ImportedCompanyDashboard({ company, rows, fiscalMonth }: {
  company: string;
  rows: Parameters<typeof groupSeries>[0];
  fiscalMonth?: number | null;
}) {
  const verified = rows.filter(row => isOfficial(row) && row.code);
  const byCode = new Map(verified.map(row => [row.code!, row]));
  const groupedCodes = new Set(companyChartGroups.flatMap(tab => tab.codes));
  const orderedCodes = [...new Set([...preferredRatios, ...byCode.keys()])];
  const tabs: FundamentalTab[] = [...companyChartGroups, ...orderedCodes.flatMap(code => {
    const row = byCode.get(code);
    return !row || groupedCodes.has(code) ? [] : [{ id: code, label: row.indicator, codes: [code], unit: row.unit }];
  })]
    .flatMap(tab => {
      const matching = verified.filter(row => tab.codes.includes(row.code!));
      if (!matching.length) return [];
      return [{ ...tab, history: <details className="stack">
        <summary>تاریخچهٔ مشاهدات</summary>
        {groupSeries(matching).map(group => <SeriesPanel key={group[0].observation_id}
          rows={group} fiscalMonth={fiscalMonth} historyOnly />)}
      </details> }];
    });
  const prices = rows.filter(row => row.code === "CLOSE_PRICE" && row.data_origin === "real");
  if (prices.length) {
    tabs.push({ id: "close-price", label: "قیمت پایانی", codes: [], content: <div className="stack">
      <MarketChart title="قیمت پایانی روزانه" mode="history"
        note="واحد در فایل استخراجی ریال است. واحد در آرشیو TSETMC نیازمند بازبینی و وضعیت تعدیل نامشخص است."
        series={[{ label: "قیمت پایانی", points: prices.map(({ date, value, status }) => ({ date, value, status })) }]} />
      <p><a href={prices[prices.length - 1].source_url}>منبع قیمت پایانی در TSETMC</a></p>
    </div> });
  }
  return <>
    {fiscalMonth && <p className="market-note">پایان سال مالی در {fiscalMonths[fiscalMonth - 1]}</p>}
    <DabalakFundamentals rows={verified} company={company} fiscalMonth={fiscalMonth ?? 12} tabs={tabs} />
    <EducationalBox topic="company" indicators={[...new Set(verified.map(row => row.indicator))]} />
  </>;
}
