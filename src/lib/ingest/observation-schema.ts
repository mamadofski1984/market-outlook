import { externalUrl } from "./source-validation";
import { createHash } from "node:crypto";
import { normalizeDigits, parseJalaliDate } from "../dates/jalali";
import { entityTypes, frequencies, markets, reportingPeriods, scales, schemaVersion, statuses, units, type Observation } from "../../types/market";
import { observationValue } from "../market/units";

export const fields = [
  "Market", "Indicator", "Entity", "Value", "Unit", "Date", "Frequency",
  "Source", "Source_URL", "Publish_Date", "Status", "Notes", "Scale", "Entity_Type", "Period_Months", "Entity_ID",
] as const;
export const metadataFields = ["Statement_Scope", "Period_Basis", "Issuer_ID", "Instrument_ID"] as const;
export type InputRow = Partial<Record<(typeof fields)[number] | (typeof metadataFields)[number], unknown>>;
type Provenance = Pick<Observation, "data_origin" | "verification">;
const pending: Provenance = { data_origin: "real", verification: "pending" };

const marketLabels: Record<string, string> = {
  "اقتصاد کلان": "macro", "کلان": "macro", "بازار بورس": "equities", "بورس": "equities",
  "بازار مسکن": "housing", "مسکن": "housing", "طلا و ارز": "gold_fx", "بورس کالا": "commodities",
  "بورس انرژی": "energy", "جریان پول": "money_flow",
};
const frequencyLabels: Record<string, string> = {
  "روزانه": "daily", "هفتگی": "weekly", "ماهانه": "monthly",
  "فصلی": "quarterly", "سالانه": "annual",
};

function label(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(field + " باید متن غیرخالی باشد");
  return value.normalize("NFC").replace(/ي/g, "ی").replace(/ك/g, "ک").trim();
}

function choice<T extends string | number>(values: readonly T[], value: unknown, field: string): T {
  const result = values.find((entry) => entry === value);
  if (!result) throw new Error(field + " نامعتبر است: " + value);
  return result;
}

const blank = (value: unknown) => value == null || (typeof value === "string" && !value.trim());
const digitValue = (value: unknown) => typeof value === "string" ? normalizeDigits(value.trim()) : value;
function optionalId(value: unknown, field: string) {
  if (blank(value)) return undefined;
  const id = normalizeDigits(label(value, field));
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) throw new Error(field + " نامعتبر است");
  return id;
}

const legacyIds: Readonly<Record<string, string>> = {
  "کل کشور": "IR", "ایران": "IR", "آمریکا": "US", "جهان": "WORLD",
  "کل بازار": "TSE", "تهران": "TEHRAN", "اخزا": "AKHZA", "سهام": "TSE",
  "صندوق‌های طلا": "GOLD_FUNDS", "نماد نمونه": "7f60e38feda74bec8d797a2e", "USD": "USD",
  "دبالک": "DBALK", "مواد و محصولات دارویی": "43", "دارو": "43",
};

export function parseObservation(row: InputRow, provenance: Provenance = pending, dabalakCsv = false): Observation {
  const marketInput = label(row.Market, "Market");
  const frequencyInput = label(row.Frequency, "Frequency");
  const market = choice(markets, marketLabels[marketInput] ?? marketInput, "Market");
  const indicator = label(row.Indicator, "Indicator");
  const entity = label(row.Entity, "Entity");
  const entity_id = optionalId(typeof row.Entity_ID === "number" && Number.isSafeInteger(row.Entity_ID)
    ? String(row.Entity_ID) : row.Entity_ID, "Entity_ID");
  if (!entity_id) throw new Error("Entity_ID الزامی است");
  const status = choice(statuses, label(row.Status, "Status"), "Status");
  if (status === "demo") provenance = { data_origin: "sample", verification: "pending" };
  const date = parseJalaliDate(row.Date);
  const publish_date = parseJalaliDate(row.Publish_Date);
  const unit = choice(units, label(row.Unit, "Unit"), "Unit");
  const inputScale = digitValue(row.Scale);
  const scale = choice(scales, inputScale === "1" ? 1 : inputScale, "Scale");
  const entity_type = choice(entityTypes, label(row.Entity_Type, "Entity_Type"), "Entity_Type");
  const months = digitValue(row.Period_Months);
  const period_months = blank(months) ? undefined : choice(reportingPeriods, Number(months), "Period_Months");
  const statement_scope = blank(row.Statement_Scope) ? undefined :
    choice(["standalone", "consolidated"] as const, row.Statement_Scope, "Statement_Scope");
  const period_basis = blank(row.Period_Basis) ? undefined :
    choice(["cumulative", "quarterly"] as const, row.Period_Basis, "Period_Basis");
  const issuer_id = optionalId(row.Issuer_ID, "Issuer_ID");
  const instrument_id = optionalId(row.Instrument_ID, "Instrument_ID");
  if ((period_months || statement_scope || period_basis || issuer_id || instrument_id) && entity_type !== "company") {
    throw new Error("دوره و دامنهٔ صورت مالی فقط برای شرکت معتبر است");
  }
  if (period_basis === "quarterly" && period_months !== 3) {
    throw new Error("مقدار مستقل فصلی باید دورهٔ ۳ ماهه داشته باشد");
  }
  if (period_basis === "cumulative" && !period_months) {
    throw new Error("برای صورت مالی تجمعی، طول دوره را مشخص کنید");
  }
  if (instrument_id && (issuer_id || period_months || statement_scope || period_basis)) {
    throw new Error("شناسهٔ ابزار معاملاتی در ردیف صورت مالی مجاز نیست");
  }
  if (typeof row.Value !== "number" || !Number.isFinite(row.Value)) {
    throw new Error("Value باید یک سلول عددی متناهی باشد");
  }
  // Estimates can be published before the close of their reference period.
  const source_url = row.Source_URL == null || row.Source_URL === "" ? "" : label(row.Source_URL, "Source_URL");
  if (source_url && !externalUrl(source_url)) {
    throw new Error("Source_URL باید http یا https باشد");
  }
  if (provenance.verification === "verified" && (provenance.data_origin !== "real" || !source_url)) {
    throw new Error("دادهٔ تأییدشده باید واقعی و دارای نشانی منبع باشد");
  }
  if (provenance.verification === "verified" && period_months && (!statement_scope || !period_basis) && !dabalakCsv) {
    throw new Error("برای صورت مالی تأییدشده، دامنهٔ گزارش و مبنای دوره را مشخص کنید");
  }
  // Large company balances can be represented exactly as whole millions of rials.
  const exactCompanyMillions = entity_type === "company" && unit === "ریال" &&
    scale === "میلیون" && Number.isSafeInteger(row.Value);
  if (!exactCompanyMillions && observationValue({ value: row.Value, unit, scale }) === undefined) {
    throw new Error("مقدار پس از اعمال مقیاس از محدودهٔ دقت امن خارج است");
  }
  const identity: unknown[] = [market, indicator, entity_type, entity_id, date];
  if (period_months || statement_scope || period_basis) identity.push(period_months, statement_scope, period_basis);
  if (instrument_id) identity.push(instrument_id);
  return {
    schema_version: schemaVersion,
    observation_id: createHash("sha256").update(JSON.stringify(identity)).digest("hex"),
    market, indicator, entity, entity_id, date, publish_date, value: row.Value,
    unit, scale, entity_type, period_months, statement_scope, period_basis, issuer_id, instrument_id, ...provenance,
    source_name: status === "demo" && blank(row.Source) ? "دادهٔ نمونه" : label(row.Source, "Source"), source_url,
    frequency: choice(frequencies, frequencyLabels[frequencyInput] ?? frequencyInput, "Frequency"),
    status,
    notes: row.Notes == null || row.Notes === "" ? "" : label(row.Notes, "Notes"),
  };
}

export function tickerId(entity: string): string {
  return createHash("sha256").update(entity).digest("hex").slice(0, 24);
}

export function parsePublishedObservation(input: unknown, legacy = false, override?: Provenance): Observation {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("رکورد داده نامعتبر است");
  const row = input as Record<string, unknown>;
  const companySchema121 = row.schema_version === "1.2.1" && row.market === "بورس سهام" && row.entity_type === "company";
  if (row.schema_version !== undefined && row.schema_version !== schemaVersion && !companySchema121) {
    throw new Error("نسخهٔ قرارداد JSON پشتیبانی نمی‌شود: " + String(row.schema_version));
  }
  let unit = row.unit;
  let scale = row.scale;
  let entityType = row.entity_type;
  const isLegacy = legacy && row.scale === undefined && row.entity_type === undefined &&
    row.data_origin === undefined && row.verification === undefined;
  if (isLegacy) {
    const original = typeof unit === "string" ? unit : "";
    const prefixed = /^(هزار|میلیون|میلیارد) (تومان|ریال)$/.exec(original);
    unit = prefixed?.[2] ?? (original.startsWith("دلار بر ") ? "دلار" : original === "واحد شاخص" ? "شاخص" : unit);
    scale = prefixed?.[1] ?? 1;
    entityType = row.market === "macro" ? "macro" : row.market === "equities" && row.entity !== "کل بازار" ? "company" : "market";
  }
  const isDemo = row.status === "demo" || row.data_origin === "sample" || isLegacy;
  const provenance = isDemo ? { data_origin: "sample", verification: "pending" } as const : (override ?? {
    data_origin: choice(["sample", "real"] as const, row.data_origin, "data_origin"),
    verification: choice(["pending", "verified"] as const, row.verification, "verification"),
  });
  const legacyEntity = legacy && row.schema_version === undefined && row.entity_id === undefined && typeof row.entity === "string"
    ? Object.hasOwn(legacyIds, row.entity) ? legacyIds[row.entity] : tickerId(row.entity) : undefined;
  const code = optionalId(row.code, "Code");
  const tier = blank(row.tier) ? undefined : choice([1, 2, 3] as const, row.tier, "Tier");
  // The verified DBALK extract supplies reporting length but no statement scope or basis.
  const dabalakCsv = row.entity_id === "DBALK" && row.entity_type === "company" && code !== undefined && tier !== undefined;
  const observation = parseObservation({
    Market: companySchema121 ? "equities" : row.market, Indicator: row.indicator, Entity: row.entity, Entity_ID: row.entity_id ?? legacyEntity,
    Value: row.value, Unit: unit, Scale: scale,
    Entity_Type: entityType, Date: row.date, Frequency: row.frequency, Source: row.source_name, Source_URL: row.source_url,
    Publish_Date: row.publish_date, Status: isDemo ? "demo" : row.status, Notes: row.notes, Period_Months: row.period_months,
    Statement_Scope: row.statement_scope, Period_Basis: row.period_basis, Issuer_ID: row.issuer_id, Instrument_ID: row.instrument_id,
  }, provenance, dabalakCsv);
  return { ...observation, code, tier, notes: dabalakCsv && typeof row.notes === "string" ? row.notes : observation.notes };
}
