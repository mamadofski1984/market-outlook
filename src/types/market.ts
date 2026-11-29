declare const dateBrand: unique symbol;
export type JalaliDate = string & { readonly [dateBrand]: true };

export const markets = ["macro", "equities", "commodities", "energy", "gold_fx", "housing", "money_flow"] as const;
export type Market = (typeof markets)[number];
export const frequencies = ["daily", "weekly", "monthly", "quarterly", "annual"] as const;
export type Frequency = (typeof frequencies)[number];
export const statuses = ["قطعی", "تخمینی", "تأییدنشده", "demo"] as const;
export type ObservationStatus = (typeof statuses)[number];

export interface SeriesKey {
  readonly market: Market;
  readonly indicator: string;
  readonly entity: string;
  readonly entity_id: string;
  readonly entity_type: EntityType;
}

export const units = ["ریال", "تومان", "دلار", "درصد", "شاخص", "روز", "مرتبه"] as const;
export type Unit = (typeof units)[number];
export const scales = [1, "هزار", "میلیون", "میلیارد", "همت"] as const;
export type Scale = (typeof scales)[number];
export const entityTypes = ["macro", "market", "company"] as const;
export type EntityType = (typeof entityTypes)[number];
export const reportingPeriods = [3, 6, 9, 12] as const;
export type PeriodMonths = (typeof reportingPeriods)[number];
export const schemaVersion = "1.0.0" as const;

export interface Observation extends SeriesKey {
  readonly schema_version: typeof schemaVersion;
  readonly observation_id: string;
  readonly value: number;
  readonly unit: Unit;
  readonly scale: Scale;
  readonly code?: string;
  readonly tier?: number;
  readonly period_months?: PeriodMonths;
  readonly statement_scope?: "standalone" | "consolidated";
  readonly period_basis?: "cumulative" | "quarterly";
  readonly issuer_id?: string;
  readonly instrument_id?: string;
  readonly data_origin: "real" | "sample";
  readonly verification: "pending" | "verified";
  readonly date: JalaliDate;
  readonly frequency: Frequency;
  readonly source_name: string;
  readonly source_url: string;
  readonly publish_date: JalaliDate;
  readonly status: ObservationStatus;
  readonly notes: string;
}

export interface OfficialObservation extends Observation {
  readonly status: "قطعی";
  readonly data_origin: "real";
  readonly verification: "verified";
}

export interface ObservationQuery extends SeriesKey {
  readonly from?: JalaliDate;
  readonly to?: JalaliDate;
}

export interface ObservationRepository {
  list(query: ObservationQuery): Promise<readonly Observation[]>;
}
