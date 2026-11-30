export interface Industry {
  id: string;
  name: string;
  tsetmc_group_code?: string;
  source_name?: string;
  source_url?: string;
  index_indicator?: string;
  source_entity: string;
}

export interface CompanyListing {
  id: string;
  ticker: string;
  name: string;
  industry_id: string;
}

export interface EquitiesCatalog {
  industries: Industry[];
  companies: CompanyListing[];
}

export interface IndicatorDefinition {
  id: string;
  label: string;
  importance_scope: "عمومی" | "تخصصی";
  importance_pct: number | null;
  source_code?: string;
}

export interface CompanyProfile {
  entity_id: string;
  fiscal_year_end_month?: number | null;
  issuer_id: string | null;
  instrument_id: string | null;
  description: string | null;
  qualitative?: Readonly<Record<string, string | readonly string[] | null>>;
  indicators: IndicatorDefinition[];
}
