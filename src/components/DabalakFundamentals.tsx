"use client";

import { useState, type KeyboardEvent } from "react";
import type { Observation, Unit } from "../types/market";
import { isOfficial } from "../lib/market/calculations";
import { observationValue } from "../lib/market/units";

const tabs = [
  { id: "monthly", label: "فروش ماهانه", codes: ["REV_MONTHLY"] },
  { id: "income", label: "فروش و سود خالص", codes: ["REV", "NI"], line: "NI" },
  { id: "structure", label: "ساختار سود و زیان", codes: ["REV", "COGS", "OP", "NI"] },
  { id: "cash", label: "جریان نقد عملیاتی", codes: ["CFO", "CFI", "CFF", "FCF"], line: "FCF" },
  { id: "balance", label: "ترازنامه", codes: ["CA", "NCA", "TA", "CL", "NCL", "TL", "EQ"] },
  { id: "margin", label: "حاشیه سود ناخالص دارویی", codes: ["GM"], unit: "درصد" },
  { id: "receivables", label: "دوره وصول مطالبات", codes: ["DSO"], unit: "روز", line: "DSO" },
  { id: "roe", label: "بازده حقوق صاحبان سهام", codes: ["ROE"], unit: "درصد" },
  { id: "inventory", label: "دوره گردش موجودی (روز)", codes: ["DIO"], unit: "روز" },
] satisfies { id: string; label: string; codes: string[]; line?: string; unit?: Unit }[];

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const colors = ["var(--chart-gold)", "var(--chart-blue)", "var(--accent)", "var(--chart-purple)", "var(--chart-orange)", "var(--red)", "var(--chart-slate)"];
const codeColors: Record<string, string> = { COGS: "var(--red)", NI: "var(--accent)", OP: "var(--chart-blue)" };
const number = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
const yearLabel = (year: number) => number.format(year).replace(/٬/g, "");
const monthIndex = (row: Observation) => Number(row.date.slice(5, 7)) - 1;
const fiscalYear = (row: Observation) => Number(row.date.slice(0, 4)) + Number(monthIndex(row) >= 9);

function audit(row: Observation) {
  if (row.notes.includes("حسابرسی‌شده: بله")) return "حسابرسی‌شده";
  if (row.notes.includes("حسابرسی‌شده: خیر")) return "حسابرسی‌نشده";
  return "وضعیت حسابرسی نامشخص";
}

function period(row: Observation) {
  if (row.frequency === "monthly") return months[monthIndex(row)] + " " + yearLabel(Number(row.date.slice(0, 4)));
  if (row.period_months) return number.format(row.period_months) + " ماهه";
  return row.frequency === "annual" ? "سالانه" : months[monthIndex(row)];
}

function chartData(input: readonly Observation[], tab: (typeof tabs)[number]) {
  const monthly = tab.id === "monthly";
  const unit = tab.unit ?? "تومان";
  const displayUnit = unit === "تومان" ? "میلیارد تومان" : unit === "درصد" ? "٪" : unit;
  const valueOf = (row: Observation) => {
    const value = observationValue(row, unit);
    return value === undefined ? undefined : unit === "تومان" ? value / 1e9 : value;
  };
  const rows = input.filter(row => isOfficial(row) && tab.codes.includes(row.code ?? "") &&
    (!tab.unit || (row.frequency === "annual" && row.period_months === 12)) && valueOf(row) !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date) || a.publish_date.localeCompare(b.publish_date));
  const latest = rows.at(-1);
  const keys = monthly ? [...new Set(rows.map(row => String(fiscalYear(row))))].sort() : tab.codes;
  const keyFor = (row: Observation) => monthly ? String(fiscalYear(row)) : row.code!;
  const bucketFor = (row: Observation) => monthly ? String(monthIndex(row)) : row.date + "/" + (row.period_months ?? "");
  const buckets = new Map<string, Map<string, Observation>>(monthly ? months.map((_, i) => [String(i), new Map()]) : []);
  for (const row of rows) {
    const bucket = bucketFor(row);
    if (!buckets.has(bucket)) buckets.set(bucket, new Map());
    buckets.get(bucket)!.set(keyFor(row), row);
  }
  const series = keys.flatMap((key, i) => {
    const row = rows.find(item => keyFor(item) === key);
    return row ? [{ key, label: monthly ? yearLabel(Number(key)) : row.indicator,
      color: monthly ? colors[i % colors.length] : codeColors[key] ?? colors[i % colors.length], line: key === tab.line }] : [];
  });
  const groups = [...buckets].map(([key, entries]) => {
    const row = entries.get(tab.codes[0]) ?? entries.values().next().value;
    return {
      label: monthly ? months[Number(key)] : yearLabel(fiscalYear(row!)),
      detail: monthly || !row ? "" : period(row) + " " + audit(row),
      entries: series.flatMap(item => {
        const observation = entries.get(item.key);
        return observation ? [{ ...item, row: observation, value: valueOf(observation)! }] : [];
      }),
    };
  });
  const referenceYear = latest && fiscalYear(latest) - 1;
  const referencePoints = groups.flatMap(group => group.entries.filter(item => Number(item.key) === referenceYear));
  const reference = monthly && referencePoints.length === 12
    ? { value: referencePoints.reduce((sum, item) => sum + item.value, 0) / 12,
        label: "میانگین ماهانه سال مالی " + yearLabel(referenceYear!) }
    : undefined;
  return { groups, series, latest, reference, displayUnit };
}

export function DabalakFundamentals({ rows }: { rows: readonly Observation[] }) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number>();
  const tab = tabs[active];
  const { groups, series, latest, reference, displayUnit } = chartData(rows, tab);
  const values = groups.flatMap(group => group.entries.map(item => item.value));
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values, reference?.value ?? 0);
  const step = Math.max(tab.id === "monthly" ? 90 : 110, series.length * 15);
  const width = 64 + groups.length * step;
  const top = 16;
  const bottom = 250;
  const y = (value: number) => bottom - (value - min) / (max - min || 1) * (bottom - top);
  const x = (index: number) => 62 + (index + .5) * step;
  const bars = series.filter(item => !item.line);
  const barWidth = Math.min(33, step * .8 / Math.max(bars.length, 1));
  const group = hover === undefined ? undefined : groups[hover];

  function select(index: number) {
    setActive(index);
    setHover(undefined);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = { ArrowLeft: (index + 1) % tabs.length, ArrowRight: (index + tabs.length - 1) % tabs.length,
      Home: 0, End: tabs.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
    document.getElementById("dbalk-tab-" + tabs[target].id)?.focus();
  }

  return <section className="panel stack dbalk-hub" aria-labelledby="dbalk-heading">
    <h2 id="dbalk-heading">نمودارهای بنیادی دبالک</h2>
    <div className="dbalk-tabs" role="tablist" aria-label="نمودارهای بنیادی">
      {tabs.map((item, index) => <button type="button" role="tab" key={item.id} id={"dbalk-tab-" + item.id}
        aria-controls="dbalk-chart" aria-selected={index === active} tabIndex={index === active ? 0 : -1}
        onClick={() => select(index)} onKeyDown={event => navigate(event, index)}>{item.label}</button>)}
    </div>
    <div className="stack" id="dbalk-chart" role="tabpanel" aria-labelledby={"dbalk-tab-" + tab.id}>
      {latest ? <>
        <div className="dbalk-callout">
          <div><strong>آخرین دورهٔ قطعی</strong><br />
            {period(latest)} · {audit(latest)} · <bdi>{latest.date}</bdi></div>
          <a href={latest.source_url}>گزارش کدال ↗</a>
        </div>
        <div className="dbalk-legend">
          <strong>{displayUnit}</strong>
          {series.map(item => <span key={item.key}><i style={{ background: item.color }} />{item.label}</span>)}
          {reference && <span><i className="dbalk-dash" />{reference.label} ({number.format(reference.value)})</span>}
        </div>
        <div className="dbalk-scroll" key={tab.id} dir="ltr">
          <div className="dbalk-plot" style={{ minWidth: width }} onMouseLeave={() => setHover(undefined)}>
            <svg viewBox={`0 0 ${width} 315`} aria-label={tab.label} role="group">
              {Array.from({ length: 5 }, (_, i) => min + i * (max - min) / 4).map((tick, i) =>
                <g key={i}><line x1={62} x2={width} y1={y(tick)} y2={y(tick)} className="dbalk-grid" />
                  <text x={55} y={y(tick) + 4} textAnchor="end">{number.format(tick)}</text></g>)}
              <line x1={62} x2={width} y1={y(0)} y2={y(0)} className="dbalk-zero" />
              {reference && <line x1={62} x2={width} y1={y(reference.value)} y2={y(reference.value)} className="dbalk-average" />}
              {groups.map((bucket, index) => <g key={index}>
                {bucket.entries.filter(item => !item.line).map(item => <rect key={item.key} fill={item.color} rx={3}
                  x={x(index) + (bars.findIndex(bar => bar.key === item.key) - bars.length / 2) * barWidth + 1}
                  y={Math.min(y(item.value), y(0))} width={barWidth - 2} height={Math.abs(y(item.value) - y(0))} />)}
                <text x={x(index)} y={272} textAnchor="middle">{bucket.label}</text>
                {bucket.detail && <text x={x(index)} y={292} textAnchor="middle" direction="rtl" className="dbalk-period">{bucket.detail}</text>}
              </g>)}
              {series.filter(item => item.line).map(item => {
                const points = groups.map((bucket, index) => ({ index, point: bucket.entries.find(entry => entry.key === item.key) }));
                return <g key={item.key}>
                  {points.map(({ index, point }) => {
                    if (!point) return null;
                    const previous = points[index - 1]?.point;
                    const mid = x(index) - step / 2;
                    return <g key={index}>
                      {previous && <path d={`M ${x(index - 1)} ${y(previous.value)} C ${mid} ${y(previous.value)}, ${mid} ${y(point.value)}, ${x(index)} ${y(point.value)}`}
                        fill="none" stroke={item.color} strokeWidth={3} />}
                      <circle cx={x(index)} cy={y(point.value)} r={4} fill={item.color} />
                    </g>;
                  })}
                </g>;
              })}
              {groups.map((bucket, index) => <rect key={index} x={x(index) - step / 2} y={top} width={step}
                height={294 - top} fill={hover === index ? "var(--accent-soft)" : "transparent"} fillOpacity={hover === index ? .28 : 1}
                tabIndex={bucket.entries.length ? 0 : undefined} aria-label={[bucket.label, bucket.detail, ...bucket.entries.map(item => item.label + " " + number.format(item.value) + " " + displayUnit)].join("، ")}
                onMouseEnter={() => setHover(index)} onFocus={() => setHover(index)} onBlur={() => setHover(undefined)}
                onClick={() => setHover(index)} />)}
            </svg>
            {group && hover !== undefined && <div className="dbalk-tooltip" role="tooltip" dir="rtl"
              style={{ left: Math.max(1, Math.min(99, 100 * x(hover) / width)), transform: `translateX(-${100 * x(hover) / width}%)` }}>
              <strong>{group.label} {group.detail}</strong>
              {group.entries.length ? group.entries.map(item => <div key={item.key}>
                <i style={{ background: item.color }} /> {item.label} · {number.format(item.value)} {displayUnit}
                <small><bdi>{item.row.date}</bdi> · {period(item.row)} · {audit(item.row)}</small>
              </div>) : <div>دادهٔ قطعی موجود نیست</div>}
            </div>}
          </div>
        </div>
      </> : <p>دادهٔ قطعی برای این نمودار موجود نیست.</p>}
    </div>
  </section>;
}
