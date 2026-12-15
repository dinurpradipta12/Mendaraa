export const GUEST_CSV_TEMPLATE = [
  'guest_name,guest_email,guest_phone,guest_group',
  'Budi Santoso,budi@example.com,081234567890,Family',
  'Siti Aminah,siti@example.com,081234567891,Friends',
  'Andi Wijaya,andi@example.com,081234567892,VIP',
].join('\n');

export interface ParsedCsv {
  headers: string[];
  rows: string[][];
}

export interface CsvColumnMapping {
  fullName: string;
  displayName?: string;
  email?: string;
  phone?: string;
  groupName?: string;
}

export interface ValidatedGuestImportRow {
  rowIndex: number;
  fullName: string;
  displayName: string;
  email: string;
  phone: string;
  groupName: string;
  status: 'valid' | 'duplicate' | 'error';
  errors: string[];
}

export interface CsvValidationReport {
  totalRows: number;
  validRows: ValidatedGuestImportRow[];
  duplicateRows: ValidatedGuestImportRow[];
  errorRows: ValidatedGuestImportRow[];
}

/**
 * RFC 4180 UTF-8 CSV parser handling BOM, quoted fields, escaped quotes, and CRLF/LF.
 */
export function parseCsv(rawText: string): ParsedCsv {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  const nonEmpty = rows.filter((r) => r.some((cell) => cell.length > 0));
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] };
  }

  const [headers, ...dataRows] = nonEmpty;
  return { headers, rows: dataRows };
}

export function inferColumnMapping(headers: string[]): CsvColumnMapping {
  const find = (patterns: RegExp[]) =>
    headers.find((h) => patterns.some((p) => p.test(h.toLowerCase())));

  return {
    fullName: find([/guest_name/, /full.?name/, /^name$/, /nama/]) ?? headers[0] ?? '',
    displayName: find([/display.?name/, /greeting.?name/, /nickname/]),
    email: find([/email/, /e-mail/, /mail/]),
    phone: find([/phone/, /tel/, /mobile/, /whatsapp/, /hp/]),
    groupName: find([/group/, /category/, /kategori/, /tag/]),
  };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateGuestImport(
  parsed: ParsedCsv,
  mapping: CsvColumnMapping,
  existingKeys: Set<string> = new Set()
): CsvValidationReport {
  const headerIdx = new Map<string, number>();
  parsed.headers.forEach((h, idx) => headerIdx.set(h, idx));

  const getCell = (row: string[], colName?: string): string => {
    if (!colName) return '';
    const idx = headerIdx.get(colName);
    return idx === undefined ? '' : (row[idx] ?? '').trim();
  };

  const seen = new Set<string>(Array.from(existingKeys).map((k) => k.toLowerCase()));
  const validRows: ValidatedGuestImportRow[] = [];
  const duplicateRows: ValidatedGuestImportRow[] = [];
  const errorRows: ValidatedGuestImportRow[] = [];

  parsed.rows.forEach((row, index) => {
    const rowIndex = index + 2; // 1-indexed + header row
    const fullName = getCell(row, mapping.fullName);
    const displayName = getCell(row, mapping.displayName) || fullName;
    const email = getCell(row, mapping.email);
    const phone = getCell(row, mapping.phone);
    const groupName = getCell(row, mapping.groupName) || 'General';
    const errors: string[] = [];

    if (!fullName) {
      errors.push('Guest name is required');
    } else if (fullName.length > 120) {
      errors.push('Guest name exceeds 120 characters');
    }

    if (email && !EMAIL_RE.test(email)) {
      errors.push(`Invalid email format: "${email}"`);
    }

    const dedupeKey = `${fullName.toLowerCase()}|${email.toLowerCase()}|${phone.toLowerCase()}`;
    const isDuplicate = errors.length === 0 && seen.has(dedupeKey);

    if (errors.length > 0) {
      errorRows.push({
        rowIndex,
        fullName,
        displayName,
        email,
        phone,
        groupName,
        status: 'error',
        errors,
      });
    } else if (isDuplicate) {
      duplicateRows.push({
        rowIndex,
        fullName,
        displayName,
        email,
        phone,
        groupName,
        status: 'duplicate',
        errors: ['Duplicate guest record'],
      });
    } else {
      seen.add(dedupeKey);
      validRows.push({
        rowIndex,
        fullName,
        displayName,
        email,
        phone,
        groupName,
        status: 'valid',
        errors: [],
      });
    }
  });

  return {
    totalRows: parsed.rows.length,
    validRows,
    duplicateRows,
    errorRows,
  };
}

export function exportGuestsToCsv(
  guests: Array<{
    fullName: string;
    displayName: string;
    email: string;
    phone: string;
    groupName: string;
    invitationStatus: string;
    rsvpStatus: string;
    personalizedUrl: string;
  }>
): string {
  const escape = (val: string) => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const header =
    'guest_name,display_name,guest_email,guest_phone,guest_group,invitation_status,rsvp_status,personalized_url';
  const lines = guests.map((g) =>
    [
      g.fullName,
      g.displayName,
      g.email,
      g.phone,
      g.groupName,
      g.invitationStatus,
      g.rsvpStatus,
      g.personalizedUrl,
    ]
      .map(escape)
      .join(',')
  );

  return [header, ...lines].join('\n');
}
