import { reportMatchesCompany } from "./source-validation";
import type { CompanyListing, CompanyProfile, IndicatorDefinition } from "../../types/equities";
import type { Observation } from "../../types/market";
import { parseObservation } from "./observation-schema";

interface FunFact {
  code: string;
  value: string | null;
  unit: string;
  status?: string;
}
interface FunStatement {
  isFixture: boolean;
  sourceId: string;
  periodEndJalali: string | null;
  periodMonths: number;
  consolidationScope: string;
  facts: FunFact[];
  ratios: FunFact[];
}
interface FunIssuer {
  issuerId: string;
  statements: FunStatement[];
  sources: { title?: string; id: string; archiveDate: string | null; url: string | null }[];
}

export function funIssuerId(input: unknown): string | undefined {
  if (!input || typeof input !== "object" || !("data" in input)) return undefined;
  const data = input.data;
  if (!data || typeof data !== "object" || !("issuerId" in data) || typeof data.issuerId !== "string") return undefined;
  return data.issuerId;
}

export function adaptFunStatements(input: unknown, company: CompanyListing, profile: CompanyProfile,
  definitions: readonly IndicatorDefinition[], verified: boolean): Observation[] {
  const issuerId = funIssuerId(input);
  if (!issuerId || issuerId !== profile.issuer_id) throw new Error("شناسهٔ ناشر خروجی فان داشبورد با پروندهٔ شرکت تطبیق ندارد");
  const { statements, sources } = (input as { data: FunIssuer }).data;
  if (!Array.isArray(statements) || !Array.isArray(sources)) throw new Error("ساختار صورت‌های مالی فان داشبورد نامعتبر است");
  const references = new Map(sources.map((source) => [source.id, source]));
  const mapping = new Map(definitions.flatMap((def) => def.source_code ? [[def.source_code, def.id] as const] : []));
  const rows = new Map<string, Observation>();
  for (const statement of statements) {
    const source = references.get(statement.sourceId);
    if (statement.isFixture !== false || !statement.periodEndJalali || !source?.archiveDate || !source.url ||
        !["standalone", "consolidated"].includes(statement.consolidationScope)) continue;
    if (source.title && !reportMatchesCompany(source.title, [company.name, company.ticker])) continue;
    for (const fact of [...statement.facts, ...statement.ratios]) {
      const indicator = mapping.get(fact.code);
      const unit = { IRR: "ریال", PCT: "درصد", DAYS: "روز", TIMES: "مرتبه" }[fact.unit];
      if (!indicator || !unit || typeof fact.value !== "string" || !/^-?\d+(?:\.\d+)?$/.test(fact.value) ||
          (fact.status !== undefined && fact.status !== "ok")) continue;
      const row = parseObservation({
        Market: "equities", Indicator: indicator, Entity: company.ticker, Entity_ID: company.id, Entity_Type: "company",
        Value: Number(fact.value), Unit: unit, Scale: 1, Date: statement.periodEndJalali,
        Frequency: statement.periodMonths === 12 ? "annual" : "quarterly", Source: "کدال", Source_URL: source.url,
        Publish_Date: source.archiveDate.split(/[ T]/)[0], Status: "قطعی", Period_Months: statement.periodMonths,
        Statement_Scope: statement.consolidationScope, Period_Basis: "cumulative", Issuer_ID: issuerId,
      }, { data_origin: "real", verification: verified ? "verified" : "pending" });
      const prior = rows.get(row.observation_id);
      if (prior?.publish_date === row.publish_date && prior.value !== row.value) {
        throw new Error("دو نسخهٔ مالی متعارض در یک تاریخ انتشار: " + indicator);
      }
      if (!prior || prior.publish_date < row.publish_date) rows.set(row.observation_id, row);
    }
  }
  if (!rows.size) throw new Error("خروجی فان داشبورد ردیف قابل انتساب با دوره و منبع روشن ندارد");
  return [...rows.values()];
}
