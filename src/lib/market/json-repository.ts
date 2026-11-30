import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parsePublishedObservation, tickerId } from "../ingest/observation-schema";
import { equityPartition, safeId } from "../equities/partitions";
import type { CompanyProfile, EquitiesCatalog, IndicatorDefinition } from "../../types/equities";
import type { Market, Observation, ObservationRepository } from "../../types/market";
import { compareJalaliDates } from "../dates/jalali";

const root = join(process.cwd(), "data", "published");

async function read<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(join(root, file), "utf8")) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw error;
  }
}

export interface Ticker {
  id: string;
  entity: string;
  tradeMarkets: readonly ("commodities" | "energy")[];
}

export const listTickers = () => read<readonly Ticker[]>("equities/index.json", []);
export const readEquitiesCatalog = () => read<EquitiesCatalog>("equities/catalog.json", { industries: [], companies: [] });
export const readCommonIndicators = () => read<IndicatorDefinition[]>("equities/common/indicators.json", []);
export const readCompanyProfile = (id: string) => safeId(id)
  ? read<CompanyProfile | null>("equities/companies/" + id + "/profile.json", null) : Promise.resolve(null);

export async function readObservations(file: string, legacy = false): Promise<Observation[]> {
  const rows = await read<unknown[]>(file, []);
  return rows.map((row, index) => {
    try {
      return parsePublishedObservation(row, legacy);
    } catch (error) {
      throw new Error(file + "، ردیف " + (index + 1) + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }).sort((a, b) => compareJalaliDates(a.date, b.date));
}

export const readCompanyObservations = (id: string) => safeId(id)
  ? readObservations("equities/companies/" + id + "/data.json") : Promise.resolve([]);

export const readIndustryObservations = (id: string) => safeId(id)
  ? readObservations("equities/industries/" + id + "/index.json") : Promise.resolve([]);

export async function readMarket(market: Market, entity?: string, entityId?: string): Promise<readonly Observation[]> {
  if (market !== "equities") return readObservations(market + ".json", true);
  if (!entity && !entityId) return [];
  const catalog = await readEquitiesCatalog();
  const company = catalog.companies.find(({ id, ticker }) => entityId ? id === entityId : id === entity || ticker === entity);
  if (company) return readCompanyObservations(company.id);
  const id = entityId ?? (await listTickers()).find((entry) => entry.entity === entity || entry.id === entity)?.id ??
    (entity ? tickerId(entity) : "");
  if (!safeId(id)) return [];
  return readObservations("equities/" + id + ".json", true);
}

export const jsonRepository: ObservationRepository = {
  async list(query) {
    const path = query.market === "equities" ? equityPartition(query, await readEquitiesCatalog()) : undefined;
    const rows = path ? await readObservations(path) : await readMarket(query.market, query.entity, query.entity_id);
    return rows.filter((row) => row.indicator === query.indicator && row.entity_id === query.entity_id &&
      row.entity_type === query.entity_type &&
      (!query.from || row.date >= query.from) && (!query.to || row.date <= query.to))
      .sort((a, b) => compareJalaliDates(a.date, b.date));
  },
};
export interface CodalReport {
  source_name: string;
  source_url: string;
  publish_date: string;
  title: string;
  tracing_no: string;
  correction: boolean;
}

export const readCompanyReports = (id: string) => safeId(id)
  ? read<CodalReport[]>("equities/companies/" + id + "/reports.json", []) : Promise.resolve([]);
