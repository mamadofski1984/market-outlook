import type { JalaliDate, Observation } from "../types/market";
import { MarketChart } from "./MarketChart";
import { formatNumber, StatusBadge } from "./StatusCard";
import { DataReadinessBadge } from "./DataReadinessBadge";
import { isVerifiedReal } from "../lib/market/provenance";
import { displayUnit, observationValue, scaleMultiplier } from "../lib/market/units";

export function SeriesPanel({ rows, timeframes = false, flowRatios, fiscalMonth, historyOnly = false }: {
  rows: readonly Observation[];
  timeframes?: boolean;
  historyOnly?: boolean;
  fiscalMonth?: number | null;
  flowRatios?: ReadonlyMap<JalaliDate, number | null>;
}) {
  const first = rows[0];
  const scope = first.statement_scope === "consolidated" ? "تلفیقی" : first.statement_scope === "standalone" ? "جداگانه" : undefined;
  const basis = first.period_basis === "cumulative" ? "تجمعی" : first.period_basis === "quarterly" ? "فصل مستقل" : undefined;
  const months = first.period_months ? formatNumber(first.period_months) + " ماهه" : undefined;
  const title = [first.indicator, first.entity, months, scope, basis].filter(Boolean).join(" · ");
  const verified = rows.filter(isVerifiedReal);
  const unit = verified.at(-1)?.unit ?? first.unit;
  const companyMillions = Boolean(fiscalMonth && verified.length &&
    verified.every(row => row.unit === "ریال") && verified.some(row => row.scale === "میلیون"));
  const chartUnit = companyMillions ? "میلیون ریال" : unit;
  const points = verified.flatMap(({ date, status, ...row }) => {
    const value = companyMillions ? row.value * (scaleMultiplier(row.unit, row.scale) / 1e6) : observationValue(row, unit);
    return value === undefined ? [] : [{ date, status, value }];
  });
  return <section className="stack">
    {!historyOnly && <MarketChart title={title} note={verified.length ? "واحد: " + chartUnit + " · نقاط توخالی نشان‌دهندهٔ دادهٔ غیرقطعی‌اند." : "مشاهدهٔ واقعی تأییدشده در دسترس نیست."}
      mode={timeframes ? "history" : "value"} series={[{ label: first.indicator, points }]}/>}
    <section className="panel history-panel">
      <h2 className="data-heading">تاریخچهٔ مشاهدات {!verified.length && <DataReadinessBadge />}</h2>
      <div className="table-scroll"><table aria-label={title}><thead><tr>
        <th scope="col">دوره</th>{fiscalMonth && <th scope="col">سال مالی منتهی به</th>}<th scope="col">مقدار</th><th scope="col">تاریخ انتشار</th>
        <th scope="col">وضعیت</th><th scope="col">منبع</th>
        {flowRatios && <th scope="col">نسبت به ارزش معاملات روز</th>}
      </tr></thead><tbody>{!verified.length && <tr><td colSpan={flowRatios ? 6 : 5}>در انتظار دادهٔ واقعی تأییدشده</td></tr>}{[...verified].reverse().map((row) => {
        const ratio = flowRatios?.get(row.date);
        const [year, month] = row.date.split("/").map(Number);
        const fiscalYear = row.frequency === "annual" ? year : year + Number(month > (fiscalMonth ?? 12));
        return <tr key={row.observation_id}>
          <td><bdi>{row.date}</bdi></td>{fiscalMonth && <td>{formatNumber(fiscalYear)}</td>}<td>{formatNumber(row.value)} {displayUnit(row)}</td>
          <td><bdi>{row.publish_date}</bdi></td><td><StatusBadge status={row.status}/></td>
          <td>{row.source_url ? <a href={row.source_url}>{row.source_name}</a> : row.source_name}{fiscalMonth && row.notes && <p className="market-note">{row.notes}</p>}</td>
          {flowRatios && <td>{ratio == null ? "دادهٔ قطعی کافی نیست" : <bdi>{formatNumber(ratio)}٪</bdi>}</td>}
        </tr>;
      })}</tbody></table></div>
    </section>
  </section>;
}
