const idNumberFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function formatIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe);
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const sign = normalized < 0 ? '-' : '';
  return `${sign}Rp ${idNumberFormatter.format(Math.abs(normalized))}`;
}

export function formatCompactIDR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);

  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1);
    return `${sign}Rp ${val.replace('.', ',').replace(',0', '')} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1);
    return `${sign}Rp ${val.replace('.', ',').replace(',0', '')} jt`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(abs >= 100_000 ? 0 : 1);
    return `${sign}Rp ${val.replace('.', ',').replace(',0', '')} rb`;
  }
  return `${sign}Rp ${idNumberFormatter.format(Math.round(abs))}`;
}

export function formatNumber(value: number, maxFractionDigits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  }).format(safe);
}

function parseDateSafe(dateInput: string | Date | null | undefined): Date | null {
  if (!dateInput) {
    return null;
  }
  if (dateInput instanceof Date) {
    return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  }
  const trimmed = dateInput.trim();
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnlyMatch) {
    const d = new Date(
      Number(dateOnlyMatch[1]),
      Number(dateOnlyMatch[2]) - 1,
      Number(dateOnlyMatch[3]),
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateID(
  dateInput: string | Date | null | undefined,
): string {
  const d = parseDateSafe(dateInput);
  if (!d) {
    return '-';
  }
  const day = d.getDate();
  const month = MONTH_SHORT_ID[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatDateTimeID(
  dateInput: string | Date | null | undefined,
): string {
  const d = parseDateSafe(dateInput);
  if (!d) {
    return '-';
  }
  const datePart = formatDateID(d);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${datePart}, ${hours}.${minutes}`;
}

export function formatMonthYearID(date: Date): string {
  const month = MONTH_SHORT_ID[date.getMonth()];
  return `${month} ${date.getFullYear()}`;
}

export function formatRelativeTimeID(
  dateInput: string | Date,
  referenceDate: Date = new Date(),
): string {
  const d = parseDateSafe(dateInput);
  if (!d) {
    return '-';
  }
  const diffSec = Math.floor((referenceDate.getTime() - d.getTime()) / 1000);
  if (diffSec < 60) {
    return 'Baru saja';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `${diffMin} menit lalu`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `${diffHours} jam lalu`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays} hari lalu`;
  }
  return formatDateID(d);
}

export function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
