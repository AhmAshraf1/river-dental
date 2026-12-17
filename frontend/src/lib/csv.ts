/**
 * CSV export helpers for admin list pages.
 *
 * - RFC 4180 quoting with CRLF line endings.
 * - Formula-injection guard: text cells starting with = + - @ or a tab/CR
 *   get a leading single quote so spreadsheets do not evaluate them.
 * - Browser download with a UTF-8 BOM so Excel shows Arabic names correctly.
 */

export interface CsvColumn {
  key: string;
  label: string;
  format?: (value: unknown, row: Record<string, unknown>) => string;
}

// Leading whitespace is skipped so " =CMD" is caught too.
const FORMULA_START = /^\s*[=+\-@]/;

function guardFormula(text: string): string {
  return FORMULA_START.test(text) || text.startsWith("\t") || text.startsWith("\r")
    ? `'${text}`
    : text;
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") {
    return String(value);
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  try {
    return JSON.stringify(value) ?? "";
  } catch {
    return String(value);
  }
}

function cellText(value: unknown, row: Record<string, unknown>, column: CsvColumn): string {
  if (column.format) {
    return guardFormula(String(column.format(value, row) ?? ""));
  }
  const text = stringifyValue(value);
  // Only text is guarded; negative numbers such as -500 are left alone.
  return typeof value === "string" ? guardFormula(text) : text;
}

function escapeField(text: string, singleColumn: boolean): string {
  // A lone empty field would produce a blank line, which some parsers drop.
  if (text === "" && singleColumn) return '""';
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Record<string, unknown>[], columns: CsvColumn[]): string {
  const single = columns.length === 1;
  const header = columns.map((c) => escapeField(c.label, single)).join(",");
  const body = rows.map((row) =>
    columns
      .map((c) => escapeField(cellText(row[c.key], row, c), single))
      .join(","),
  );
  return [header, ...body].join("\r\n") + "\r\n";
}

/** Local calendar date as YYYY-MM-DD (not UTC), for file names. */
export function localDateStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function downloadCsv(filename: string, csv: string): void {
  // The BOM tells Excel to read the file as UTF-8.
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Delay revoke so browsers that start the download asynchronously still have the URL.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
