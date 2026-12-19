const DEFAULT_MONTH_LABELS = Array.from({ length: 12 }, (_, idx) => `M${idx + 1}`);
const FORMULA_PREFIX_RE = /^[=+\-@]/;

function sanitizeLabelCell(label: string): string {
  const cleaned = label.replace(/[\r\n]+/g, ' ').trim();
  if (FORMULA_PREFIX_RE.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

function escapeCsvField(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV line: unclosed quoted value.');
  }

  fields.push(current.trim());
  return fields;
}

export function serializeBillsCsv(months: number[], labels: string[]): string {
  if (months.length !== 12) {
    throw new Error(`Expected exactly 12 monthly values to export (got ${months.length}).`);
  }
  if (labels.length !== 12) {
    throw new Error(`Expected exactly 12 month labels to export (got ${labels.length}).`);
  }

  const rows: string[] = ['month,kwh'];
  for (let i = 0; i < 12; i++) {
    const kwh = months[i];
    if (!Number.isFinite(kwh) || kwh < 0) {
      throw new Error(`Month ${i + 1} must be a finite non-negative kWh number.`);
    }
    const rawLabel = labels[i]?.trim() || DEFAULT_MONTH_LABELS[i];
    const safeLabel = escapeCsvField(sanitizeLabelCell(rawLabel));
    rows.push(`${safeLabel},${kwh}`);
  }

  return `${rows.join('\n')}\n`;
}

export function downloadBillsCsv(
  months: number[],
  labels: string[],
  filename = 'damini-12-month-bills.csv'
): void {
  const csvContent = serializeBillsCsv(months, labels);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseBillsCsv(text: string): {
  months: number[];
  labels: string[];
  hasCustomLabels: boolean;
} {
  const withoutBom = text.replace(/^\uFEFF/, '');
  const rawLines = withoutBom
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (rawLines.length === 0) {
    throw new Error('CSV file is empty. Provide 12 monthly kWh rows.');
  }

  const parsedRows = rawLines.map((line) => parseCsvLine(line));
  const firstRow = parsedRows[0];

  let dataRows = parsedRows;
  if (
    firstRow.length === 2 &&
    ['month', 'label', 'period', 'date'].includes(firstRow[0].toLowerCase()) &&
    ['kwh', 'usage', 'consumption', 'units'].includes(firstRow[1].toLowerCase())
  ) {
    dataRows = parsedRows.slice(1);
  } else if (
    firstRow.length === 1 &&
    ['kwh', 'usage', 'consumption', 'units'].includes(firstRow[0].toLowerCase())
  ) {
    dataRows = parsedRows.slice(1);
  }

  if (dataRows.length !== 12) {
    throw new Error(
      `CSV must contain exactly 12 monthly data rows (found ${dataRows.length}).`
    );
  }

  const months: number[] = [];
  const labels: string[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const cols = dataRows[i];
    if (cols.length !== 1 && cols.length !== 2) {
      throw new Error(
        `Row ${i + 1} has ${cols.length} columns; expected 1 (kwh) or 2 (month,kwh) columns.`
      );
    }

    const label = cols.length === 2 && cols[0] ? cols[0] : DEFAULT_MONTH_LABELS[i];
    const rawKwh = cols.length === 2 ? cols[1] : cols[0];

    if (!rawKwh) {
      throw new Error(`Row ${i + 1}: missing kWh value.`);
    }

    const num = Number(rawKwh);
    if (!Number.isFinite(num)) {
      throw new Error(`Row ${i + 1}: kWh value "${rawKwh}" is not a valid finite number.`);
    }
    if (num < 0) {
      throw new Error(`Row ${i + 1}: kWh value cannot be negative (${rawKwh}).`);
    }

    labels.push(label);
    months.push(num);
  }

  const hasCustomLabels = labels.some((label, idx) => label !== DEFAULT_MONTH_LABELS[idx]);

  return { months, labels, hasCustomLabels };
}
