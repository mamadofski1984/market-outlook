import { externalUrl } from "../lib/ingest/source-validation";
import type { CodalReport } from "../lib/market/json-repository";
import type { Observation } from "../types/market";
import { StatusBadge } from "./StatusCard";

export function CodalSources({ rows, reports }: { rows: readonly Observation[]; reports: readonly CodalReport[] }) {
  const byUrl = new Map(reports.map(report => [report.source_url, report]));
  const entries = new Map<string, { date: string; period: string; url: string; source: string;
    report?: CodalReport; notes: Set<string>; pending: boolean }>();
  const linked = new Set<string>();
  for (const row of rows) {
    const url = externalUrl(row.source_url);
    if (!url || row.code === "CLOSE_PRICE") continue;
    const host = new URL(url).hostname;
    if (!/(^|\.)codal\.ir$/.test(host) && !(/(^|\.)tsetmc\.com$/.test(host) && /\/codal\//i.test(new URL(url).pathname))) continue;
    const key = JSON.stringify([url, row.date, row.publish_date, row.verification]);
    const entry = entries.get(key) ?? { date: row.publish_date, period: row.date, url, source: row.source_name,
      report: byUrl.get(url), notes: new Set<string>(), pending: row.verification === "pending" };
    if (row.notes) entry.notes.add(row.notes);
    entries.set(key, entry);
    linked.add(url);
  }
  for (const report of reports) {
    const url = externalUrl(report.source_url);
    if (!url || !/(^|\.)codal\.ir$/.test(new URL(url).hostname) || linked.has(url)) continue;
    entries.set(url, { date: report.publish_date, period: "—", url, source: report.source_name, report,
      notes: new Set(), pending: false });
  }
  if (!entries.size) return null;
  return <details className="panel educational-box"><summary>گزارش‌ها و اسناد مرجع کدال
    {" · "}{entries.size.toLocaleString("fa-IR")}</summary>
    <div className="table-scroll"><table><thead><tr>
      <th>دورهٔ مشاهده</th><th>تاریخ انتشار</th><th>منبع</th><th>شرح سند و سابقهٔ داده</th>
    </tr></thead><tbody>{[...entries].sort(([,a],[,b]) => b.date.localeCompare(a.date)).map(([key, entry]) =>
      <tr key={key}><td><bdi>{entry.period}</bdi></td><td><bdi>{entry.date}</bdi></td>
        <td><a href={entry.url}>{entry.source}</a></td><td>
          {entry.report && <p>{entry.report.title} · رهگیری {entry.report.tracing_no}
            {entry.report.correction && " · اصلاحیه"}</p>}
          {entry.pending && <StatusBadge status="تأییدنشده" />}
          {[...entry.notes].map(note => <p key={note}>{note}</p>)}
        </td></tr>)}</tbody></table></div>
  </details>;
}
