import type { EquitiesCatalog } from "../../types/equities";
import type { Observation } from "../../types/market";

export const safeId = (value: string) => /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(value);

export function industryForObservation(row: Pick<Observation, "market" | "entity_type" | "entity_id" | "indicator">, catalog: EquitiesCatalog) {
  if (row.market !== "equities" || row.entity_type !== "market") return undefined;
  return catalog.industries.find(({ tsetmc_group_code, index_indicator }) =>
    tsetmc_group_code && index_indicator === row.indicator && tsetmc_group_code === row.entity_id);
}

export function isTsetmcSource(url: string): boolean {
  if (!url) return false;
  const host = new URL(url).hostname.toLowerCase();
  return host === "tsetmc.com" || host.endsWith(".tsetmc.com");
}

export function equityPartition(row: Pick<Observation, "market" | "entity_type" | "entity_id" | "indicator">, catalog: EquitiesCatalog) {
  if (row.market !== "equities") return undefined;
  if (row.entity_type === "company") {
    const company = catalog.companies.find(({ id }) => id === row.entity_id);
    if (company && safeId(company.id)) return "equities/companies/" + company.id + "/data.json";
  } else if (row.entity_type === "market") {
    const industry = industryForObservation(row, catalog);
    if (industry && safeId(industry.id)) return "equities/industries/" + industry.id + "/index.json";
  }
  return undefined;
}
