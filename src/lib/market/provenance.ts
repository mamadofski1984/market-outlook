import type { Observation } from "../../types/market";

export function isVerifiedReal(row: Observation): boolean {
  return row.status !== "demo" && row.data_origin === "real" && row.verification === "verified" && Boolean(row.source_url);
}
