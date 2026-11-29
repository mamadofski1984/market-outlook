import type { JalaliDate, Observation, OfficialObservation } from "../../types/market";
import { isVerifiedReal } from "./provenance";
import { observationValue } from "./units";

export function isOfficial(row: Observation): row is OfficialObservation {
  return row.status === "قطعی" && isVerifiedReal(row) && observationValue(row) !== undefined;
}

type GrowthInput = Pick<Observation, "date" | "value" | "status" | "data_origin" | "verification">;

export function percentageGrowth(rows: readonly GrowthInput[], start: JalaliDate, end: JalaliDate) {
  if (start >= end) return [];
  const official = rows.filter((row) => row.status === "قطعی" && row.data_origin === "real" && row.verification === "verified" && Number.isFinite(row.value))
    .sort((a, b) => a.date.localeCompare(b.date));
  const base = official.findLast((row) => row.date <= start)
    ?? official.find((row) => row.date <= end && row.date >= start);
  if (!base || base.value === 0) return [];

  const later = official.filter((row) => row.date > base.date && row.date >= start && row.date <= end)
    .flatMap((row) => {
      const value = (row.value / base.value - 1) * 100;
      return Number.isFinite(value) ? [{ date: row.date, value }] : [];
    });
  if (!later.length) return [];

  // A prior observation supplies the denominator, but its original date stays visible in the tooltip.
  return [{ date: base.date < start ? start : base.date, value: 0, baselineDate: base.date }, ...later];
}

export function flowShare(flow: Observation, depth: Observation): number | null {
  if (!isOfficial(flow) || !isOfficial(depth) || flow.date !== depth.date ||
      flow.market !== depth.market || flow.entity_type !== depth.entity_type || flow.entity_id !== depth.entity_id ||
      flow.frequency !== "daily" || depth.frequency !== "daily") return null;
  const numerator = observationValue(flow, depth.unit);
  const denominator = observationValue(depth);
  if (numerator === undefined || denominator === undefined || denominator <= 0) return null;
  const percent = (numerator / denominator) * 100;
  return Number.isFinite(percent) ? percent : null;
}
