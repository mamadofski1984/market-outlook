import type { Observation, ObservationStatus } from "../types/market";
import { isVerifiedReal } from "../lib/market/provenance";
import { displayUnit } from "../lib/market/units";
import { DataReadinessBadge } from "./DataReadinessBadge";

const formatter = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
export const formatNumber = (value: number) => formatter.format(value);

export function StatusBadge({ status }: { status: ObservationStatus }) {
  const labels = { "قطعی": "رسمی", "تخمینی": "برآورد هوش مصنوعی", "تأییدنشده": "تأییدنشده", demo: "دادهٔ نمونه" };
  return <span className={"badge " + (status === "قطعی" ? "official" : status === "تخمینی" ? "pending" : "unverified")}>{labels[status]}</span>;
}

export function StatusCard({ label, observation, trend, linked = false }: {
  label: string; observation?: Observation; trend?: "up" | "down" | "flat"; linked?: boolean;
}) {
  const verified = observation && isVerifiedReal(observation) ? observation : undefined;
  return <article className="panel kpi">
    <div className="kpi-header"><h3>{label}</h3>{!verified && <DataReadinessBadge focusable={!linked} />}{verified && trend && <span className={"trend " + trend}
      aria-label={trend === "up" ? "افزایش نسبت به مشاهدهٔ قطعی قبل" : trend === "down" ? "کاهش نسبت به مشاهدهٔ قطعی قبل" : "بدون تغییر"}>{trend === "up" ? "↗" : trend === "down" ? "↘" : "→"}</span>}</div>
    {verified ? <>
      <div className="kpi-number"><bdi>{formatNumber(verified.value)}</bdi> <small>{displayUnit(verified)}</small></div>
      <footer><StatusBadge status={verified.status} /><time dir="ltr">{verified.date}</time></footer>
    </> : <p>داده در دسترس نیست</p>}
  </article>;
}
