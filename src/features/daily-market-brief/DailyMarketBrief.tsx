import { Icon } from "../../components/Icon";
import { snapshot, type BriefRecord } from "./snapshot";
import { comparison, formatBriefNumber, resolveSummary } from "./validator";

export function DailyMarketBrief({ generatedDraft }: { generatedDraft?: string }) {
  const records: readonly BriefRecord[] = snapshot.records;
  const paragraphs = generatedDraft === undefined ? snapshot.publishedText : resolveSummary(records, generatedDraft);
  const status = records.every(row => row.status === "قطعی") ? "قطعی" : "شامل دادهٔ تخمینی";

  return <section className="panel" aria-labelledby="daily-market-brief-title">
    <div className="panel-heading">
      <span className="panel-icon"><Icon name="logo" /></span>
      <h2 id="daily-market-brief-title">خلاصهٔ هوشمند بازار</h2>
    </div>
    {paragraphs.map((paragraph, index) => <p className="brief-copy" key={index}>{paragraph}</p>)}
    <div className="table-scroll brief-copy">
      <table aria-label="داده‌های خلاصهٔ بازار">
        <thead><tr><th scope="col">شاخص</th><th scope="col">مقدار</th><th scope="col">تغییر</th></tr></thead>
        <tbody>{records.map(row => {
          const period = row.changePeriod ?? "روزانه";
          const change = row.changePct === 0 ? "۰٫۰۰" : formatBriefNumber(row.changePct);
          return <tr key={row.name}>
            <th scope="row">{row.name}{row.status === "تخمینی" && <small> (تخمینی)</small>}
              {row.note && <small style={{ display: "block" }}>{row.note}</small>}</th>
            <td><bdi>{formatBriefNumber(row.value)}</bdi> {row.unit}</td>
            <td aria-label={comparison[period]}>
              <span dir="rtl"><bdi dir="rtl">{change}٪{row.changePct > 0 ? "+" : ""}</bdi> {period}
                {row.competitionPct !== undefined && <> | رقابت {formatBriefNumber(row.competitionPct)}٪</>}
              </span>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <footer className="market-note brief-copy">
      وضعیت داده‌ها: {status} | تاریخ مرجع: <time dateTime={snapshot.date}>{snapshot.referenceLabel}</time> | این خلاصه صرفاً بازتاب داده‌های ثبت‌شده است و توصیه‌ی سرمایه‌گذاری محسوب نمی‌شود.
    </footer>
  </section>;
}
