import type { IndicatorDefinition } from "../../types/equities";

export function validateDefinitions(rows: readonly IndicatorDefinition[], scope: IndicatorDefinition["importance_scope"], count: number) {
  const ids = new Set<string>();
  if (rows.length !== count) throw new Error("تعداد تعریف شاخص‌های " + scope + " باید " + count + " باشد");
  for (const { id, label, importance_scope, importance_pct } of rows) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || !label.trim() || importance_scope !== scope || ids.has(id) ||
      (importance_pct !== null && (!Number.isFinite(importance_pct) || importance_pct < 0 || importance_pct > 100))) {
      throw new Error("تعریف شاخص نامعتبر یا تکراری است: " + id);
    }
    ids.add(id);
  }
  return rows;
}
