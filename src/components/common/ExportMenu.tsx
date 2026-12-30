import { useEffect, useId, useRef, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  FileSpreadsheet,
  FileText,
  Loader2,
} from 'lucide-react';

export interface ExportMenuProps {
  label?: string;
  count?: number;
  disabled?: boolean;
  disabledReason?: string;
  onExportPdf: () => Promise<void> | void;
  onExportCsv: () => void;
  align?: 'left' | 'right';
  fullWidthOnMobile?: boolean;
}

const MENU_WIDTH_PX = 288; // w-72
const VIEWPORT_PADDING_PX = 16;

export function ExportMenu({
  label = 'Ekspor Laporan',
  count,
  disabled = false,
  disabledReason,
  onExportPdf,
  onExportCsv,
  align = 'right',
  fullWidthOnMobile = false,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [resolvedAlign, setResolvedAlign] = useState<'left' | 'right'>(align);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    setResolvedAlign(align);
  }, [align]);

  useEffect(() => {
    if (!open) return;

    const updateAlignment = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const viewportWidth = window.innerWidth;

      if (align === 'right') {
        const wouldClipLeft = rect.right - MENU_WIDTH_PX < VIEWPORT_PADDING_PX;
        const fitsLeft = rect.left + MENU_WIDTH_PX <= viewportWidth - VIEWPORT_PADDING_PX;
        setResolvedAlign(wouldClipLeft && fitsLeft ? 'left' : 'right');
      } else {
        const wouldClipRight = rect.left + MENU_WIDTH_PX > viewportWidth - VIEWPORT_PADDING_PX;
        const fitsRight = rect.right - MENU_WIDTH_PX >= VIEWPORT_PADDING_PX;
        setResolvedAlign(wouldClipRight && fitsRight ? 'right' : 'left');
      }
    };

    updateAlignment();

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateAlignment);

    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateAlignment);
    };
  }, [open, align]);

  const isDisabled = disabled || exportingPdf;

  const buttonText = exportingPdf
    ? 'Menyiapkan PDF...'
    : count !== undefined
      ? `${label} (${count})`
      : label;

  const handleSelectPdf = async () => {
    if (isDisabled) return;
    setOpen(false);
    setExportingPdf(true);
    try {
      await onExportPdf();
    } catch {
      // Caller handles error toast feedback
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSelectCsv = () => {
    if (isDisabled) return;
    setOpen(false);
    onExportCsv();
  };

  const alignClass =
    resolvedAlign === 'left'
      ? 'left-0 right-auto'
      : 'right-0 left-auto';

  return (
    <div
      ref={containerRef}
      className={`relative inline-block ${
        fullWidthOnMobile ? 'w-full sm:w-auto' : ''
      }`}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={isDisabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={disabled && disabledReason ? disabledReason : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 shadow-xs hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600 disabled:opacity-50 disabled:cursor-not-allowed ${
          fullWidthOnMobile
            ? 'w-full sm:w-auto justify-between sm:justify-center'
            : 'justify-center'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {exportingPdf ? (
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-teal-600"
              aria-hidden="true"
            />
          ) : (
            <FileDown
              className="h-4 w-4 shrink-0 text-teal-600"
              aria-hidden="true"
            />
          )}
          <span className="tabular-nums truncate">{buttonText}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Pilih format ekspor laporan"
          className={`absolute top-full mt-1.5 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/12 ${
            fullWidthOnMobile
              ? `left-0 right-0 w-full sm:w-72 ${
                  resolvedAlign === 'left'
                    ? 'sm:left-0 sm:right-auto'
                    : 'sm:right-0 sm:left-auto'
                }`
              : alignClass
          }`}
        >
          {/* Option 1 (Primary): Export to PDF */}
          <button
            type="button"
            role="menuitem"
            onClick={() => void handleSelectPdf()}
            className="w-full min-h-[52px] flex items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-teal-50/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-200/80 bg-rose-50 text-rose-600">
              <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Ekspor ke PDF
                </span>
                <span className="inline-flex items-center rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700">
                  Disarankan
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                Laporan rapi, besar &amp; siap cetak
              </p>
            </div>
          </button>

          <div className="my-1 border-t border-slate-100" role="separator" />

          {/* Option 2 (Secondary): Export to CSV */}
          <button
            type="button"
            role="menuitem"
            onClick={handleSelectCsv}
            className="w-full min-h-[52px] flex items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-[18px] w-[18px]" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900">
                Ekspor ke CSV
              </span>
              <p className="mt-0.5 text-xs text-slate-600 leading-snug">
                Data mentah untuk diolah di Excel
              </p>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
