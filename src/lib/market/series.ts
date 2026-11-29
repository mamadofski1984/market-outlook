import type { Observation } from "../../types/market";

export function seriesId(row: Observation): string {
  return JSON.stringify([row.market, row.indicator, row.entity_type, row.entity_id, row.period_months, row.statement_scope, row.period_basis, row.instrument_id]);
}

export function groupSeries(rows: readonly Observation[]) {
  const groups = new Map<string, Observation[]>();
  for (const row of rows) {
    const key = seriesId(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  return [...groups.values()].map((group) => group.sort((a, b) => a.date.localeCompare(b.date)));
}
