import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";
import { readWorkbook } from "../src/lib/ingest/xlsx";
import { parsePublishedObservation } from "../src/lib/ingest/observation-schema";
import { schemaVersion } from "../src/types/market";
import { seriesId } from "../src/lib/market/series";
import { isOfficial } from "../src/lib/market/calculations";
import { isVerifiedReal } from "../src/lib/market/provenance";
import { equityPartition, industryForObservation, isTsetmcSource, safeId } from "../src/lib/equities/partitions";
import { adaptFunStatements, funIssuerId } from "../src/lib/ingest/fun-snapshot";
import { validateDefinitions } from "../src/lib/equities/definitions";
import { compareJalaliDates } from "../src/lib/dates/jalali";
import type { Observation } from "../src/types/market";
import type { Ticker } from "../src/lib/market/json-repository";
import type { CompanyProfile, EquitiesCatalog, IndicatorDefinition } from "../src/types/equities";

async function readImport(path: string, verified: boolean, catalog: EquitiesCatalog, root: string): Promise<Observation[]> {
  if (!/\.json$/i.test(path)) return readWorkbook(path, verified);
  const input: unknown = JSON.parse(await readFile(path, "utf8"));
  const issuerId = funIssuerId(input);
  if (issuerId) {
    const sourceRoot = "data/published";
    const readEquityConfig = <T,>(path: string): Promise<T> => readFile(join(root, path), "utf8")
      .catch((error) => {
        if (error.code === "ENOENT") return readFile(join(sourceRoot, path), "utf8");
        throw error;
      }).then(JSON.parse);
    for (const company of catalog.companies) {
      if (!safeId(company.id)) continue;
      const profile = await readEquityConfig<CompanyProfile>("equities/companies/" + company.id + "/profile.json");
      if (profile.issuer_id !== issuerId) continue;
      if (profile.entity_id !== company.id) throw new Error("شناسهٔ پروفایل با فهرست شرکت‌ها سازگار نیست");
      const common = await readEquityConfig<IndicatorDefinition[]>("equities/common/indicators.json");
      return adaptFunStatements(input, company, profile,
        [...validateDefinitions(common, "عمومی", 7), ...validateDefinitions(profile.indicators, "تخصصی", 3)], verified);
    }
    throw new Error("شناسهٔ ناشر خروجی فان داشبورد در پروفایل شرکت‌های فعال ثبت نشده است: " + issuerId);
  }
  if (!Array.isArray(input) || !input.length) throw new Error("فایل JSON باید آرایه‌ای غیرخالی از مشاهدات باشد");
  return input.map((row, index) => {
    try {
      const promote = verified && row?.data_origin !== "sample" && row?.status !== "demo";
      return parsePublishedObservation(row, false, promote ? { data_origin: "real", verification: "verified" } : undefined);
    } catch (error) {
      throw new Error("رکورد " + (index + 1) + ": " + (error instanceof Error ? error.message : String(error)));
    }
  });
}

async function publish(path: string, root: string, verified: boolean) {
  const catalog: EquitiesCatalog = await readFile(join(root, "equities", "catalog.json"), "utf8")
    .catch((error) => {
      if (error.code === "ENOENT") return readFile("data/published/equities/catalog.json", "utf8");
      throw error;
    }).then(JSON.parse);
  const rows = await readImport(path, verified, catalog, root);
  await mkdir(root, { recursive: true });
  const lock = join(root, ".import-lock");
  await mkdir(lock);
  try {
    const partitions = new Map<string, Map<string, Observation>>();
    const incoming = new Map<string, Observation>();
    for (const original of rows) {
      const company = original.market === "equities" && original.entity_type === "company"
        ? catalog.companies.find(({ id }) => id === original.entity_id) : undefined;
      const industry = industryForObservation(original, catalog);
      if (industry && isVerifiedReal(original) && !isTsetmcSource(original.source_url)) {
        throw new Error("برای شاخص صنعت، نشانی منبع باید متعلق به TSETMC باشد: " + original.indicator);
      }
      const entity = company?.ticker ?? industry?.source_entity;
      const row = entity && entity !== original.entity ? parsePublishedObservation({ ...original, entity }) : original;
      const prior = incoming.get(row.observation_id);
      if (prior && JSON.stringify(prior) !== JSON.stringify(row)) {
        throw new Error("ردیف‌های ورودی متعارض: " + row.indicator + " / " + row.date);
      }
      incoming.set(row.observation_id, row);
    }
    for (const row of incoming.values()) {
      const equityFile = row.market === "equities" ? equityPartition(row, catalog) : undefined;
      const file = join(root, equityFile ?? (row.market === "equities" ? "equities/" + row.entity_id + ".json" : row.market + ".json"));
      if (!partitions.has(file)) {
        const existing: Observation[] = await readFile(file, "utf8").then(JSON.parse)
          .then((raw: unknown[]) => raw.map((item) => parsePublishedObservation(item, true))).catch((error) => {
          if (error.code === "ENOENT") return [];
          throw error;
        });
        partitions.set(file, new Map(existing.map((item) => [item.observation_id, item])));
      }
      const partition = partitions.get(file)!;
      const prior = partition.get(row.observation_id);
      if (prior && ((isOfficial(prior) && !isOfficial(row)) || (isVerifiedReal(prior) && !isVerifiedReal(row)))) {
        throw new Error("دادهٔ واقعی تأییدشده با دادهٔ کم‌اعتبارتر جایگزین نمی‌شود: " + row.indicator + " / " + row.date);
      }
      if (prior && prior.data_origin === row.data_origin && prior.verification === row.verification &&
          compareJalaliDates(row.publish_date, prior.publish_date) < 0) {
        throw new Error("تاریخ انتشار اصلاحیه قدیمی‌تر است: " + row.indicator + " / " + row.date);
      }
      partition.set(row.observation_id, row);
    }
    const outputs = new Map<string, string>();
    for (const [file, partition] of partitions) {
      const definitions = new Map<string, string>();
      const ordered = [...partition.values()].sort((a, b) => compareJalaliDates(a.date, b.date));
      for (const row of ordered) {
        const key = seriesId(row);
        const definition = JSON.stringify([row.unit === "تومان" ? "ریال" : row.unit, row.frequency]);
        if (row.data_origin === "sample") continue;
        if (definitions.has(key) && definitions.get(key) !== definition) {
          throw new Error("واحد یا تناوب سری ناهماهنگ است: " + row.indicator);
        }
        definitions.set(key, definition);
      }
      outputs.set(file, JSON.stringify(ordered.map((row) => ({ ...row, schema_version: schemaVersion })), null, 2) + "\n");
    }
    const equities = rows.filter((row) => row.market === "equities" && row.entity_type === "company" && !equityPartition(row, catalog));
    if (equities.length) {
      const file = join(root, "equities", "index.json");
      const existing: Ticker[] = await readFile(file, "utf8").then(JSON.parse).catch((error) => {
        if (error.code === "ENOENT") return [];
        throw error;
      });
      const tickers = new Map(existing.map((ticker) => [ticker.id, ticker]));
      for (const { entity, entity_id: id } of equities) {
        if (!tickers.has(id)) tickers.set(id, { id, entity, tradeMarkets: [] });
      }
      outputs.set(file, JSON.stringify([...tickers.values()], null, 2) + "\n");
    }
    const staged: [string, string][] = [];
    try {
      for (const [file, content] of outputs) {
        await mkdir(dirname(file), { recursive: true });
        const temp = file + "." + randomUUID() + ".tmp";
        staged.push([temp, file]);
        await writeFile(temp, content, { flag: "wx" });
      }
      for (const [temp, file] of staged) await rename(temp, file);
    } finally {
      await Promise.all(staged.map(([temp]) => rm(temp, { force: true })));
    }
    console.log(rows.length + " ردیف در " + partitions.size + " فایل منتشر شد.");
  } finally {
    await rm(lock, { force: true, recursive: true });
  }
}

const args = process.argv.slice(2);
const [workbook, output = "data/published"] = args.filter((arg) => arg !== "--verified");
if (!workbook) {
  console.error("npm run import:xlsx -- snapshot.xlsx|snapshot.csv|snapshot.json [output-directory] [--verified]");
  process.exitCode = 1;
} else {
  publish(workbook, output, args.includes("--verified")).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
