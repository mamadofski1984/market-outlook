"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { Observation, Unit } from "../types/market";
import { isOfficial } from "../lib/market/calculations";
import { observationValue, scaleMultiplier } from "../lib/market/units";

export type FundamentalTab = { id: string; label: string; codes: readonly string[]; line?: string; unit?: Unit; content?: ReactNode; history?: ReactNode };

const dabalakTabs = [
  { id: "monthly", label: "فروش ماهانه", codes: ["REV_MONTHLY"] },
  { id: "income", label: "فروش و سود خالص", codes: ["REV", "NI"], line: "NI" },
  { id: "structure", label: "ساختار سود و زیان", codes: ["REV", "COGS", "OP", "NI"] },
  { id: "cash", label: "جریان نقد عملیاتی", codes: ["CFO", "CFI", "CFF", "FCF"], line: "FCF" },
  { id: "balance", label: "ترازنامه", codes: ["CA", "NCA", "TA", "CL", "NCL", "TL", "EQ"] },
  { id: "margin", label: "حاشیه سود ناخالص دارویی", codes: ["GM"], unit: "درصد" },
  { id: "receivables", label: "دوره وصول مطالبات", codes: ["DSO"], unit: "روز", line: "DSO" },
  { id: "roe", label: "بازده حقوق صاحبان سهام", codes: ["ROE"], unit: "درصد" },
  { id: "inventory", label: "دوره گردش موجودی (روز)", codes: ["DIO"], unit: "روز" },
] satisfies FundamentalTab[];

const months = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const colors = ["var(--chart-gold)", "var(--chart-blue)", "var(--accent)", "var(--chart-purple)", "var(--chart-orange)", "var(--red)", "var(--chart-slate)"];
const codeColors: Record<string, string> = { COGS: "var(--red)", NI: "var(--accent)", OP: "var(--chart-blue)" };
const number = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 2 });
const yearLabel = (year: number) => number.format(year).replace(/٬/g, "");
const monthIndex = (row: Observation) => Number(row.date.slice(5, 7)) - 1;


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

function chartData(input: readonly Observation[], tab: FundamentalTab, fiscalMonth: number, imported: boolean) {
  const fiscalYear = (row: Observation) => Number(row.date.slice(0, 4)) + Number(monthIndex(row) >= fiscalMonth);
  const monthly = tab.id === "monthly";
  const unit = tab.unit ?? (imported ? "ریال" : "تومان");
  const billionsRial = imported && unit === "ریال" && tab.id !== "EPS";
  const displayUnit = billionsRial ? "میلیارد ریال" : unit === "تومان" ? "میلیارد تومان" : unit === "درصد" ? "٪" : unit;
  const valueOf = (row: Observation) => {
    if (billionsRial && (row.unit === "ریال" || row.unit === "تومان")) {
      return row.value * (scaleMultiplier(row.unit, row.scale) / 1e9) * (row.unit === "تومان" ? 10 : 1);
    }
    const value = observationValue(row, unit);
    return value === undefined ? undefined : unit === "تومان" ? value / 1e9 : value;
  };
  const matching = input.filter(row => isOfficial(row) && tab.codes.includes(row.code ?? "") &&
    (imported || !tab.unit || (row.frequency === "annual" && row.period_months === 12)) && valueOf(row) !== undefined)
    .sort((a, b) => a.date.localeCompare(b.date) || a.publish_date.localeCompare(b.publish_date));
  const availableYears = [...new Set(matching.map(fiscalYear))];
  const recentYears = new Set(availableYears.slice(-3));
  const rows = imported && monthly ? matching.filter(row => recentYears.has(fiscalYear(row))) : matching;
  const latest = rows.at(-1);
  const keys = monthly ? [...new Set(rows.map(row => String(fiscalYear(row))))].sort() : tab.codes;
  const keyFor = (row: Observation) => monthly ? String(fiscalYear(row)) : row.code!;
  const bucketFor = (row: Observation) => monthly ? String(monthIndex(row)) : row.date + "/" + (row.period_months ?? "") + (imported ? "/" + (row.statement_scope ?? "") : "");
  const buckets = new Map<string, Map<string, Observation>>(monthly ? months.map((_, i) => [String((i + (imported ? fiscalMonth : 0)) % 12), new Map()]) : []);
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
      detail: monthly || !row ? "" : period(row) + " " + (imported && row.statement_scope ? (row.statement_scope === "consolidated" ? "تلفیقی" : "جداگانه") : audit(row)),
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

export function DabalakFundamentals({ rows, company, fiscalMonth = 9, tabs = dabalakTabs }: {
  rows: readonly Observation[];
  company?: string;
  fiscalMonth?: number;
  tabs?: readonly FundamentalTab[];
}) {
  if (!tabs.length) return null;
  return <FundamentalCharts rows={rows} company={company} fiscalMonth={fiscalMonth} tabs={tabs} />;
}

function FundamentalCharts({ rows, company, fiscalMonth, tabs }: {
  rows: readonly Observation[];
  company?: string;
  fiscalMonth: number;
  tabs: readonly FundamentalTab[];
}) {
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<{ index: number; left: number; top: number; width: number }>();
  const frame = useRef<HTMLElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => setFrameWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  const [showMore, setShowMore] = useState(false);
  const primaryCount = company ? Math.min(10, tabs.length) : tabs.length;
  const visibleTabs = showMore ? tabs : tabs.slice(0, primaryCount);
  const tab = tabs[active];
  const { groups, series, latest, reference, displayUnit } = chartData(rows, tab, fiscalMonth, Boolean(company));
  const values = groups.flatMap(group => group.entries.map(item => item.value));
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values, reference?.value ?? 0);
  const minimumStep = Math.max(tab.id === "monthly" ? 90 : 110, series.length * 15);
  const ticks = Array.from({ length: 5 }, (_, i) => min + i * (max - min) / 4);
  const axisWidth = Math.max(62, ...ticks.map(tick => number.format(tick).length * 9 + 18));
  const width = Math.max(frameWidth, axisWidth + 2 + groups.length * minimumStep);
  const step = (width - axisWidth - 2) / Math.max(1, groups.length);
  const top = 16;
  const bottom = 250;
  const y = (value: number) => bottom - (value - min) / (max - min || 1) * (bottom - top);
  const x = (index: number) => axisWidth + (index + .5) * step;
  const bars = series.filter(item => !item.line);
  const barWidth = Math.min(33, step * .8 / Math.max(bars.length, 1));
  const group = hover && groups[hover.index];

  function showPoint(index: number, target: SVGRectElement, clientY?: number) {
    const plot = target.ownerSVGElement?.parentElement;
    const viewport = plot?.parentElement;
    if (!plot || !viewport) return;
    const plotBounds = plot.getBoundingClientRect();
    const viewportBounds = viewport.getBoundingClientRect();
    const leftEdge = Math.max(0, viewportBounds.left - plotBounds.left);
    const rightEdge = Math.min(width, viewportBounds.right - plotBounds.left);
    const tooltipWidth = Math.min(270, rightEdge - leftEdge - 16);
    if (tooltipWidth <= 0) return;
    const anchor = x(index);
    const preferred = anchor + 12 + tooltipWidth <= rightEdge - 8 ? anchor + 12 : anchor - tooltipWidth - 12;
    setHover({
      index,
      left: Math.max(leftEdge + 8, Math.min(preferred, rightEdge - tooltipWidth - 8)),
      top: clientY === undefined ? 20 : Math.max(8, Math.min(clientY - plotBounds.top - 24, 88)),
      width: tooltipWidth,
    });
  }

  function select(index: number) {
    setActive(index);
    setHover(undefined);
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const length = visibleTabs.length;
    const target = { ArrowLeft: (index + 1) % length, ArrowRight: (index + length - 1) % length,
      Home: 0, End: length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    select(target);
    document.getElementById("dbalk-tab-" + tabs[target].id)?.focus();
  }

  return <section ref={frame} className="panel stack dbalk-hub" aria-labelledby="dbalk-heading">
    <h2 id="dbalk-heading">نمودارهای بنیادی {company ?? "دبالک"}</h2>
    <div className="dbalk-toolbar">
    <div className="dbalk-tabs" id="dbalk-tabs" role="tablist" aria-label="نمودارهای بنیادی">
      {visibleTabs.map((item, index) => <button type="button" role="tab" key={item.id} id={"dbalk-tab-" + item.id}
        aria-controls="dbalk-chart" aria-selected={index === active} tabIndex={index === active ? 0 : -1}
        onClick={() => select(index)} onKeyDown={event => navigate(event, index)}>{item.label}</button>)}
    </div>
    {tabs.length > primaryCount && <button className="dbalk-more" type="button" aria-expanded={showMore}
      aria-controls="dbalk-tabs" onClick={() => {
        if (showMore && active >= primaryCount) select(0);
        setShowMore(!showMore);
      }}><span aria-hidden="true">{showMore ? "−" : "+"}</span> {showMore ? "نمایش داده‌های کمتر" : "نمایش داده‌های بیشتر"}</button>}
    </div>
    <div className="stack dbalk-enter" key={tab.id} id="dbalk-chart" role="tabpanel" aria-labelledby={"dbalk-tab-" + tab.id}>
      {tab.content ?? (latest ? <>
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
        <div className="dbalk-scroll" dir="ltr" onScroll={() => setHover(undefined)}>
          <div className="dbalk-plot" style={{ width }} onMouseLeave={() => setHover(undefined)}>
            <svg width={width} height={315} viewBox={`0 0 ${width} 315`} aria-label={tab.label} role="group"
              style={{ "--dbalk-baseline": y(0) + "px" } as CSSProperties}>
              {ticks.map((tick, i) =>
                <g key={i}><line x1={axisWidth} x2={width} y1={y(tick)} y2={y(tick)} className="dbalk-grid" />
                  <text direction="ltr" x={axisWidth - 8} y={y(tick) + 4} textAnchor="end">{number.format(tick)}</text></g>)}
              <line x1={axisWidth} x2={width} y1={y(0)} y2={y(0)} className="dbalk-zero" />
              {reference && <line x1={axisWidth} x2={width} y1={y(reference.value)} y2={y(reference.value)} className="dbalk-average" />}
              {groups.map((bucket, index) => <g key={index}>
                {bucket.entries.filter(item => !item.line).map(item => <rect key={item.key} fill={item.color} rx={3}
                  className="dbalk-bar" style={{ animationDelay: Math.min(index, 12) * 24 + "ms" }}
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
                        className="dbalk-line" pathLength={1} fill="none" stroke={item.color} strokeWidth={3} />}
                      <circle className="dbalk-point" cx={x(index)} cy={y(point.value)} r={4} fill={item.color} />
                    </g>;
                  })}
                </g>;
              })}
              {groups.map((bucket, index) => <rect key={index} x={x(index) - step / 2} y={top} width={step}
                height={294 - top} className="dbalk-hit" fill={hover?.index === index ? "var(--accent-soft)" : "transparent"} fillOpacity={hover?.index === index ? .28 : 1}
                tabIndex={bucket.entries.length ? 0 : undefined} aria-label={[bucket.label, bucket.detail, ...bucket.entries.map(item => item.label + " " + number.format(item.value) + " " + displayUnit)].join("، ")}
                onPointerEnter={event => showPoint(index, event.currentTarget, event.clientY)}
                onFocus={event => showPoint(index, event.currentTarget)} onBlur={() => setHover(undefined)}
                onClick={event => showPoint(index, event.currentTarget, event.clientY)} />)}
            </svg>
            {group && hover && <div className="dbalk-tooltip" role="tooltip" dir="rtl"
              style={{ left: hover.left, top: hover.top, width: hover.width }}>
              <strong>{group.label} {group.detail}</strong>
              {group.entries.length ? group.entries.map(item => <div key={item.key}>
                <i style={{ background: item.color }} /> {item.label} · {number.format(item.value)} {displayUnit}
                <small><bdi>{item.row.date}</bdi> · {period(item.row)} · {audit(item.row)}</small>
              </div>) : <div>دادهٔ قطعی موجود نیست</div>}
            </div>}
          </div>
        </div>
        {tab.history}
      </> : <p>دادهٔ قطعی برای این نمودار موجود نیست.</p>)}
    </div>
  </section>;
}
