import type { Observation, Scale, Unit } from "../../types/market";

const multipliers = { "1": 1, "هزار": 1e3, "میلیون": 1e6, "میلیارد": 1e9 } as const;

export function scaleMultiplier(unit: Unit, scale: Scale): number {
  if (scale !== "همت") return multipliers[scale];
  if (unit === "ریال") return 1e13;
  if (unit === "تومان") return 1e12;
  throw new Error("مقیاس همت فقط برای ریال و تومان معتبر است");
}

export function observationValue(row: Pick<Observation, "value" | "scale" | "unit">, target = row.unit): number | undefined {
  let factor = 1;
  if (row.unit !== target) {
    if (row.unit === "تومان" && target === "ریال") factor = 10;
    else if (row.unit === "ریال" && target === "تومان") factor = 0.1;
    else return undefined;
  }
  const base = row.value * scaleMultiplier(row.unit, row.scale);
  const value = base * factor;
  return Number.isFinite(value) && Math.abs(base) <= Number.MAX_SAFE_INTEGER && Math.abs(value) <= Number.MAX_SAFE_INTEGER
    ? value : undefined;
}

export function displayUnit(row: Pick<Observation, "scale" | "unit">): string {
  if (row.scale === 1) return row.unit;
  return row.scale === "همت" ? "همت" : row.scale + " " + row.unit;
}
