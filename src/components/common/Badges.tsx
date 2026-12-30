import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  Clock,
  FlaskConical,
  MapPin,
  Package,
  SlidersHorizontal,
  Snowflake,
  Sun,
  TestTubes,
  ThermometerSnowflake,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  ProductCategory,
  RestockStatus,
  StockStatus,
  StorageTemp,
  TransactionType,
} from '../../types/labstock';
import { formatDateID } from '../../utils/formatters';
import { getDaysUntilExpiry, getExpiryStatus } from '../../utils/stockStatus';

export interface StatusBadgeProps {
  status: StockStatus;
  currentStock?: number;
  size?: 'sm' | 'md';
}

export function StatusBadge({
  status,
  currentStock,
  size = 'md',
}: StatusBadgeProps) {
  const isOut = status === 'CRITICAL' && currentStock !== undefined && currentStock <= 0;

  const sizeClass =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-0.5 text-xs gap-1.5';
  const iconClass = size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  if (isOut) {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-rose-300 bg-rose-100 font-semibold text-rose-800 whitespace-nowrap ${sizeClass}`}
      >
        <XCircle className={iconClass} aria-hidden="true" />
        <span>Habis</span>
      </span>
    );
  }

  if (status === 'CRITICAL') {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-rose-200 bg-rose-50 font-medium text-rose-700 whitespace-nowrap ${sizeClass}`}
      >
        <AlertOctagon className={iconClass} aria-hidden="true" />
        <span>Kritis</span>
      </span>
    );
  }

  if (status === 'WARNING') {
    return (
      <span
        className={`inline-flex items-center rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 whitespace-nowrap ${sizeClass}`}
      >
        <AlertTriangle className={iconClass} aria-hidden="true" />
        <span>Menipis</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-700 whitespace-nowrap ${sizeClass}`}
    >
      <CheckCircle2 className={iconClass} aria-hidden="true" />
      <span>Aman</span>
    </span>
  );
}

export interface TemperatureBadgeProps {
  temp: StorageTemp;
  compact?: boolean;
  showNote?: string | null;
}

function getTempMeta(temp: StorageTemp) {
  switch (temp) {
    case 'Suhu Ruang (15–25°C)':
      return {
        compactLabel: 'Ruang 15–25°C',
        fullLabel: 'Suhu Ruang (15–25°C)',
        badgeClass: 'bg-amber-50/90 text-amber-800 border-amber-200/90',
        iconClass: 'text-amber-600',
        Icon: Sun,
        isDeep: false,
      };
    case 'Suhu Pendingin / Chiller (2–8°C)':
      return {
        compactLabel: 'Chiller 2–8°C',
        fullLabel: 'Chiller (2–8°C)',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        iconClass: 'text-sky-600',
        Icon: ThermometerSnowflake,
        isDeep: false,
      };
    case 'Freezer (-20°C)':
      return {
        compactLabel: 'Freezer -20°C',
        fullLabel: 'Freezer (-20°C)',
        badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
        iconClass: 'text-blue-600',
        Icon: Snowflake,
        isDeep: false,
      };
    case 'Deep Freezer (-80°C)':
      return {
        compactLabel: 'Deep -80°C',
        fullLabel: 'Deep Freezer',
        badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
        iconClass: 'text-indigo-600',
        Icon: Snowflake,
        isDeep: true,
      };
  }
}

export function TemperatureBadge({
  temp,
  compact = false,
  showNote,
}: TemperatureBadgeProps) {
  const { compactLabel, fullLabel, badgeClass, iconClass, Icon, isDeep } =
    getTempMeta(temp);

  const badge = (
    <span
      title={temp}
      className={`inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      } ${badgeClass}`}
    >
      <Icon
        className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${iconClass}`}
        aria-hidden="true"
      />
      {isDeep ? (
        <span>
          {compact ? 'Deep ' : `${fullLabel} `}
          <strong className="font-bold">(-80°C)</strong>
        </span>
      ) : (
        <span>{compact ? compactLabel : fullLabel}</span>
      )}
    </span>
  );

  const cleanedNote = showNote?.trim();
  if (!cleanedNote) {
    return badge;
  }

  return (
    <div className="inline-flex flex-col items-start gap-1 max-w-full min-w-0">
      {badge}
      <span
        title={cleanedNote}
        className="inline-flex items-center gap-1 text-xs text-slate-500 max-w-full min-w-0"
      >
        <MapPin className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
        <span className="truncate">{cleanedNote}</span>
      </span>
    </div>
  );
}

export interface CategoryBadgeProps {
  category: ProductCategory;
  size?: 'sm' | 'md';
}

export function CategoryBadge({ category, size = 'md' }: CategoryBadgeProps) {
  const sizeClass =
    size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-0.5 text-xs gap-1.5';
  const iconClass = size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  switch (category) {
    case 'Consumable':
      return (
        <span
          className={`inline-flex items-center rounded-full border border-teal-200 bg-teal-50 font-medium text-teal-700 whitespace-nowrap ${sizeClass}`}
        >
          <Package className={iconClass} aria-hidden="true" />
          <span>Consumable</span>
        </span>
      );
    case 'Chemical':
      return (
        <span
          className={`inline-flex items-center rounded-full border border-violet-200 bg-violet-50 font-medium text-violet-700 whitespace-nowrap ${sizeClass}`}
        >
          <FlaskConical className={iconClass} aria-hidden="true" />
          <span>Chemical</span>
        </span>
      );
    case 'Medium':
      return (
        <span
          className={`inline-flex items-center rounded-full border border-cyan-200 bg-cyan-50 font-medium text-cyan-700 whitespace-nowrap ${sizeClass}`}
        >
          <TestTubes className={iconClass} aria-hidden="true" />
          <span>Medium</span>
        </span>
      );
    case 'Others':
      return (
        <span
          className={`inline-flex items-center rounded-full border border-slate-200 bg-slate-100 font-medium text-slate-700 whitespace-nowrap ${sizeClass}`}
        >
          <Boxes className={iconClass} aria-hidden="true" />
          <span>Others</span>
        </span>
      );
  }
}

export interface ExpiryBadgeProps {
  expiredDate: string | null;
}

export function ExpiryBadge({ expiredDate }: ExpiryBadgeProps) {
  const status = getExpiryStatus(expiredDate);
  if (status === 'NONE' || !expiredDate) {
    return null;
  }

  const formatted = formatDateID(expiredDate);
  const days = getDaysUntilExpiry(expiredDate);

  if (status === 'EXPIRED') {
    return (
      <span
        title={`Sudah kedaluwarsa sejak ${formatted}`}
        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800 whitespace-nowrap tabular-nums"
      >
        <CalendarX2 className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>Kedaluwarsa</span>
      </span>
    );
  }

  if (status === 'EXPIRING_SOON') {
    const label =
      days === 0
        ? 'Exp hari ini'
        : days !== null
          ? `Exp ${days}h`
          : 'Exp ≤30h';
    return (
      <span
        title={`Mendekati kedaluwarsa: ${formatted}`}
        className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 whitespace-nowrap tabular-nums"
      >
        <CalendarClock className="w-3 h-3 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      title={`Tanggal kedaluwarsa: ${formatted}`}
      className="inline-flex items-center text-xs text-slate-500 whitespace-nowrap tabular-nums"
    >
      Exp {formatted}
    </span>
  );
}

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  if (type === 'IN') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Masuk (IN)</span>
      </span>
    );
  }
  if (type === 'OUT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Pemakaian (OUT)</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 whitespace-nowrap">
      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Penyesuaian</span>
    </span>
  );
}

export function RestockStatusBadge({ status }: { status: RestockStatus }) {
  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Menunggu</span>
      </span>
    );
  }
  if (status === 'ORDERED') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Dipesan</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Diterima</span>
    </span>
  );
}
