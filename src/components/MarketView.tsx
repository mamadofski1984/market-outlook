import { AppLink as Link } from "./AppLink";
import { notFound } from "next/navigation";
import { SeriesPanel } from "./SeriesPanel";
import { StatusCard, formatNumber } from "./StatusCard";
import { flowShare, isOfficial } from "../lib/market/calculations";
import { indicatorHref } from "../lib/market/navigation";
import { groupSeries } from "../lib/market/series";
import type { Ticker } from "../lib/market/json-repository";
import type { Observation } from "../types/market";
import { isVerifiedReal } from "../lib/market/provenance";
import { displayUnit, observationValue } from "../lib/market/units";
import { DataReadinessBadge } from "./DataReadinessBadge";
import { MarketCoverHeading, type MarketCoverName } from "./MarketCover";

export type MarketQuery = Partial<Record<"trade" | "entity" | "entity_id" | "indicator", string | string[]>>;

export interface MarketViewProps {
  market: string;
  title: string;
  allRows: readonly Observation[];
  tickers: readonly Ticker[];
  cover?: MarketCoverName;
}

function IndicatorStats({ rows }: { rows: readonly Observation[] }) {
  const official = rows.filter(isOfficial);
  const latest = official.at(-1);
  const prior = official.at(-2);
  const currentValue = latest && observationValue(latest);
  const priorValue = latest && prior ? observationValue(prior, latest.unit) : undefined;
  const delta = currentValue !== undefined && priorValue !== undefined ? currentValue - priorValue : undefined;
  return <dl className="panel indicator-stats" aria-label="آخرین مشاهدهٔ قطعی">
    <div><dt>آخرین مقدار قطعی</dt><dd>{latest ? <><bdi>{formatNumber(latest.value)}</bdi> <small>{displayUnit(latest)}</small></> : "در دسترس نیست"}</dd></div>
    <div><dt>دورهٔ آخرین مشاهدهٔ قطعی</dt><dd>{latest ? <bdi>{latest.date}</bdi> : "—"}</dd></div>
    <div><dt>تغییر نسبت به مشاهدهٔ قطعی قبل</dt><dd>{delta === undefined || !Number.isFinite(delta) ? "—" : <>
      <span className={"trend " + (delta > 0 ? "up" : delta < 0 ? "down" : "flat")} aria-hidden="true">{delta > 0 ? "↗" : delta < 0 ? "↘" : "→"}</span>
      <bdi>{delta > 0 ? "+" : ""}{formatNumber(delta)}</bdi> <small>{latest?.unit}</small>
    </>}</dd></div>
    <div><dt>منبع</dt><dd>{latest?.source_url ? <a href={latest.source_url}>{latest.source_name}</a> : latest?.source_name ?? "—"}</dd></div>
  </dl>;
}

export function MarketView({ market, title, allRows, tickers, cover, query, browserQuery = false }: MarketViewProps & {
  query: MarketQuery;
  browserQuery?: boolean;
}) {
  const { trade, entity, entity_id, indicator } = query;
  const path = "/markets/" + market;
  function missingIndicator() {
    if (!browserQuery) notFound();
    return <section className="panel stack"><h1>شاخص پیدا نشد</h1><Link href={path}>بازگشت به نمای کلی بازار</Link></section>;
  }
  if (Array.isArray(trade) || Array.isArray(entity) || Array.isArray(entity_id) || Array.isArray(indicator)) return missingIndicator();
  const tradeFilter = market === "equities" && trade ? trade : undefined;
  const rows = market === "equities" ? allRows.filter((row) => row.market === (tradeFilter ?? "equities")) : allRows;
  const groups = groupSeries(rows).sort(([a], [b]) => a.indicator.localeCompare(b.indicator, "fa") || a.entity.localeCompare(b.entity, "fa"));
  const uniqueGroups = [...new Map(groups.map((group) => [JSON.stringify([group[0].indicator, group[0].entity_id]), group])).values()];
  const hrefFor = (row: Observation) => indicatorHref(path, row.indicator, row.entity, tradeFilter, row.entity_id);
  const overviewHref = tradeFilter ? path + "?" + new URLSearchParams({ trade: tradeFilter, ...(entity ? { entity } : {}),
    ...(entity_id ? { entity_id } : {}) }) : path;
  const matchesEntity = (row: Observation) => entity_id ? row.entity_id === entity_id : entity === undefined || row.entity === entity;

  if (indicator !== undefined) {
    const selected = uniqueGroups.find(([row]) => row.indicator === indicator && matchesEntity(row));
    if (!selected) return missingIndicator();
    const first = selected[0];
    const depth = first.market === "money_flow" && first.indicator === "خالص جریان پول"
      ? new Map(allRows.filter((row) => row.market === "money_flow" && row.indicator === "ارزش معاملات" &&
        row.entity_type === first.entity_type && row.entity_id === first.entity_id)
        .map((row) => [row.date, row]))
      : undefined;
    const flowRatios = depth ? new Map(selected.map((flow) => {
      const denominator = depth.get(flow.date);
      return [flow.date, denominator ? flowShare(flow, denominator) : null] as const;
    })) : undefined;
    const heading = <h1 className="data-heading">{first.indicator} <small>({first.entity})</small>{!selected.some(isVerifiedReal) && <DataReadinessBadge />}</h1>;
    return <div className="stack">
      {cover && <MarketCoverHeading name={cover}>{heading}</MarketCoverHeading>}
      <header className="indicator-header">
        <div className="indicator-breadcrumb"><Link href={overviewHref}>{title}</Link><span aria-hidden="true">←</span><span>{first.indicator}</span></div>
        {!cover && heading}
        <nav className="indicator-switcher" aria-label="انتخاب شاخص بازار">
          {uniqueGroups.map(([row]) => <Link key={hrefFor(row)} href={hrefFor(row)}
            aria-current={row === first ? "page" : undefined}>{row.indicator} <small>· {row.entity}</small></Link>)}
        </nav>
      </header>
      <IndicatorStats rows={selected} />
      <SeriesPanel key={hrefFor(first)} rows={selected} timeframes flowRatios={flowRatios} />
    </div>;
  }

  const visibleGroups = tradeFilter && (entity || entity_id) ? uniqueGroups.filter(([row]) => matchesEntity(row)) : uniqueGroups;
  const pendingMarketIndicators = market === "equities" && !tradeFilter
    ? ["شاخص کل بورس", "شاخص هم‌وزن", "ارزش معاملات", "حجم معاملات"]
      .filter((label) => !visibleGroups.some(([row]) => row.indicator === label))
    : [];
  return <div className="stack">
    {cover ? <MarketCoverHeading name={cover}><h1>{title}</h1></MarketCoverHeading>
      : <div className="section-title"><h1>{title}</h1></div>}
    {!tradeFilter && tickers.length > 0 && <nav className="indicator-switcher" aria-label="نمادهای سهام">
      {tickers.map((ticker) => <Link href={"/markets/equities/" + ticker.id} key={ticker.id}>{ticker.entity}</Link>)}
    </nav>}
    {visibleGroups.length || pendingMarketIndicators.length ? <div className="market-card-grid">{visibleGroups.map((group) => {
      const first = group[0];
      const latest = group.findLast(isVerifiedReal);
      return <Link href={hrefFor(first)} key={hrefFor(first)} className="indicator-card-link"
        aria-label={first.indicator + "، " + first.entity + (latest ? "" : "، نیازمند داده واقعی")}>
        <StatusCard label={first.indicator + " · " + first.entity} observation={latest} linked />
      </Link>;
    })}{pendingMarketIndicators.map((label) => <StatusCard key={label} label={label} />)}</div> : <section className="panel"><p>{market === "scenarios" ? "هنوز سناریویی تعریف نشده است." : "مشاهده‌ای برای این بخش پیدا نشد."}</p></section>}
  </div>;
}
