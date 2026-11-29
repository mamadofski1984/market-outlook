import ExcelJS from "exceljs";
import { fields, metadataFields, parseObservation, type InputRow } from "./observation-schema";
import type { Observation } from "../../types/market";
import { normalizeDigits } from "../dates/jalali";

export async function readWorkbook(path: string, verified = false): Promise<Observation[]> {
  const csv = /\.csv$/i.test(path);
  if (!csv && !/\.xlsx$/i.test(path)) throw new Error("فایل باید پسوند xlsx یا csv داشته باشد");
  const workbook = new ExcelJS.Workbook();
  if (csv) await workbook.csv.readFile(path, { map: (value: string) => value });
  else await workbook.xlsx.readFile(path);
  const sheet = workbook.getWorksheet("داده‌ها") ?? workbook.worksheets[0];
  if (!sheet) throw new Error("برگهٔ داده پیدا نشد");
  const available = [...fields, ...metadataFields];
  function columns(number: number) {
    const result = new Map<(typeof available)[number], number>();
    sheet.getRow(number).eachCell((cell, index) => {
      const raw = cell.text.replace(/^\uFEFF/, "").trim();
      const name = (raw.match(/\(([^()]+)\)$/)?.[1] ?? raw).trim().replace(/\s+/g, "_").toLowerCase();
      if (name === "schema_version") throw new Error("Schema_Version فقط در خروجی JSON تولید می‌شود");
      const field = available.find((item) => item.toLowerCase() === name);
      if (!field) return;
      if (result.has(field)) throw new Error("سرستون تکراری: " + field);
      result.set(field, index);
    });
    return fields.every((field) => result.has(field)) ? result : undefined;
  }
  const first = columns(1);
  const header = first ?? columns(4);
  if (!header) throw new Error("سرستون‌های قالب ۱۶ ستونی معتبر نیست");
  const result: Observation[] = [];
  const errors: string[] = [];
  sheet.eachRow((row, number) => {
    if (number < (first ? 2 : 6)) return;
    try {
      const input: InputRow = {};
      header.forEach((index, field) => {
        const value = row.getCell(index).value;
        if (value && typeof value === "object" && "richText" in value) {
          input[field] = value.richText.map(({ text }) => text).join("");
        } else if (field === "Source_URL" && value && typeof value === "object" && "hyperlink" in value) {
          input[field] = value.hyperlink;
        } else {
          input[field] = value;
        }
      });
      if (Object.values(input).every((value) => value == null || value === "")) return;
      if (csv && typeof input.Value === "string") {
        const numeric = normalizeDigits(input.Value.trim());
        if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(numeric)) input.Value = Number(numeric);
      }
      result.push(parseObservation(input, { data_origin: "real", verification: verified ? "verified" : "pending" }));
    } catch (error) {
      errors.push("ردیف " + number + ": " + (error instanceof Error ? error.message : String(error)));
    }
  });
  if (errors.length) throw new Error(errors.join("\n"));
  if (!result.length) throw new Error("ردیف داده‌ای برای انتشار وجود ندارد");
  return result;
}
