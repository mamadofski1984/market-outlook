import { cache } from "react";
import { jsonRepository, listTickers, readMarket } from "./json-repository";
import { isOfficial } from "./calculations";
import { isVerifiedReal } from "./provenance";
import { observationValue } from "./units";
import type { Market, Observation, ObservationQuery, SeriesKey } from "../../types/market";

const overview: readonly SeriesKey[] = [
  { market: "macro", indicator: "شاخص قیمت مصرف‌کننده", entity: "کل کشور", entity_id: "IR", entity_type: "macro" },
  { market: "equities", indicator: "شاخص کل بورس", entity: "کل بازار", entity_id: "TSE", entity_type: "market" },
  { market: "money_flow", indicator: "میانگین نرخ اخزا", entity: "اخزا", entity_id: "AKHZA", entity_type: "market" },
  { market: "gold_fx", indicator: "قیمت طلای ۱۸ عیار", entity: "ایران", entity_id: "IR", entity_type: "market" },
  { market: "gold_fx", indicator: "دلار بازار آزاد", entity: "USD", entity_id: "USD", entity_type: "market" },
  { market: "housing", indicator: "میانگین قیمت هر مترمربع", entity: "تهران", entity_id: "TEHRAN", entity_type: "market" },
];

const globalCommodities: readonly SeriesKey[] = [
  { market: "gold_fx", indicator: "انس جهانی طلا", entity: "جهان", entity_id: "WORLD", entity_type: "market" },
  { market: "commodities", indicator: "انس جهانی نقره", entity: "جهان", entity_id: "WORLD", entity_type: "market" },
  { market: "commodities", indicator: "انس جهانی مس", entity: "جهان", entity_id: "WORLD", entity_type: "market" },
  { market: "energy", indicator: "نفت برنت", entity: "جهان", entity_id: "WORLD", entity_type: "market" },
  { market: "commodities", indicator: "شاخص کامودیتی‌ها", entity: "جهان", entity_id: "WORLD", entity_type: "market" },
];

const globalMacro: readonly SeriesKey[] = [
  { market: "macro", indicator: "نرخ بهره بین بانکی آمریکا", entity: "آمریکا", entity_id: "US", entity_type: "macro" },
  { market: "macro", indicator: "بازده اوراق ۱۰ ساله", entity: "آمریکا", entity_id: "US", entity_type: "macro" },
  { market: "macro", indicator: "نرخ CPI آمریکا", entity: "آمریکا", entity_id: "US", entity_type: "macro" },
];

export const getObservations = (query: ObservationQuery) => jsonRepository.list(query);
export const getTickers = listTickers;
export const getMarketRows = (market: Market, entity?: string, entityId?: string) => readMarket(market, entity, entityId);

export { groupSeries } from "./series";

export const marketRoutes = {
  macro: { title: "کلان", domains: ["macro"] },
  "data-charts": { title: "داده‌ها و نمودارها", domains: ["macro", "housing", "gold_fx", "commodities", "energy", "money_flow", "equities"] },
  "gold-fx": { title: "طلا، ارز و کامودیتی", domains: ["gold_fx", "commodities"] },
  gold: { title: "طلا", domains: ["gold_fx"], indicators: ["قیمت طلای ۱۸ عیار", "انس جهانی طلا"] },
  silver: { title: "نقره", domains: ["commodities"], indicators: ["انس جهانی نقره"] },
  commodities: { title: "کالا و فلزات صنعتی", domains: ["commodities"] },
  oil: { title: "نفت برنت", domains: ["energy"], indicators: ["نفت برنت"] },
  "money-flow": { title: "جریان پول", domains: ["money_flow"] },
  equities: { title: "سهام، کالا و انرژی", domains: ["equities", "commodities", "energy"] },
  housing: { title: "مسکن", domains: ["housing"] },
  scenarios: { title: "سناریوها", domains: [] },
} as const satisfies Record<string, { title: string; domains: readonly Market[]; indicators?: readonly string[] }>;

export type MarketRoute = keyof typeof marketRoutes;
export type IndicatorLink = Pick<SeriesKey, "indicator" | "entity" | "entity_id">;
export type SidebarCatalog = Readonly<Record<string, readonly IndicatorLink[]>>;

const readDomain = cache((market: Market) => getMarketRows(market, undefined, market === "equities" ? "TSE" : undefined));

export async function getRouteRows(route: MarketRoute): Promise<readonly Observation[]> {
  const definition = marketRoutes[route];
  const rows = (await Promise.all(definition.domains.map(readDomain))).flat();
  if (!("indicators" in definition)) return rows;
  const indicators = new Set<string>(definition.indicators);
  return rows.filter(({ indicator }) => indicators.has(indicator));
}

export async function getSidebarCatalog(): Promise<SidebarCatalog> {
  const entries = await Promise.all((Object.keys(marketRoutes) as MarketRoute[]).map(async (route) => {
    if (route === "equities") return ["/markets/equities", []] as const;
    const rows = await getRouteRows(route);
    const indicators = new Map<string, IndicatorLink>();
    for (const { indicator, entity, entity_id } of rows) indicators.set(JSON.stringify([indicator, entity_id]), { indicator, entity, entity_id });
    const links = [...indicators.values()].sort((a, b) => a.indicator.localeCompare(b.indicator, "fa") || a.entity.localeCompare(b.entity, "fa"));
    return ["/markets/" + route, links] as const;
  }));
  return Object.fromEntries(entries);
}

async function getComparisonGroup(keys: readonly SeriesKey[]) {
  const series = await Promise.all(keys.map(getObservations));
  return {
    cards: keys.map((key, index) => ({ key, latest: series[index].findLast(isVerifiedReal) })),
    comparison: keys.map(({ indicator }, index) => ({
      label: indicator,
      points: growthPoints(series[index]),
    })),
  };
}

export function growthPoints(rows: readonly Observation[]) {
  const official = rows.filter(isOfficial);
  const unit = official.at(-1)?.unit;
  return official.flatMap((row) => {
    const value = observationValue(row, unit);
    return value === undefined ? [] : [{ date: row.date, value, status: row.status,
      data_origin: row.data_origin, verification: row.verification }];
  });
}

export async function getOverview() {
  const [domestic, global, macroCards] = await Promise.all([
    getComparisonGroup(overview),
    getComparisonGroup(globalCommodities),
    Promise.all(globalMacro.map(async (key) => ({ key, latest: (await getObservations(key)).findLast(isVerifiedReal) }))),
  ]);
  return { ...domestic, global, macroCards };
}
