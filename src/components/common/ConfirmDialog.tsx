import { useEffect, useId, type ReactNode } from 'react';
import {
  AlertTriangle,
  HelpCircle,
  Loader2,
  PackageCheck,
  X,
} from 'lucide-react';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'success';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  tone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onCancel();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, loading, onCancel]);

  if (!open) return null;

  const toneConfig = {
    primary: {
      iconBg: 'bg-teal-50 text-teal-600 border-teal-200/80',
      button:
        'bg-teal-600 hover:bg-teal-700 text-white focus-visible:ring-teal-500/40',
      Icon: HelpCircle,
    },
    danger: {
      iconBg: 'bg-rose-50 text-rose-600 border-rose-200/80',
      button:
        'bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-500/40',
      Icon: AlertTriangle,
    },
    success: {
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      button:
        'bg-emerald-600 hover:bg-emerald-700 text-white focus-visible:ring-emerald-500/40',
      Icon: PackageCheck,
    },
  }[tone];

  const ToneIcon = toneConfig.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="w-full sm:max-w-[420px] max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 overflow-hidden"
      >
        {/* Header & Description */}
        <div
          className={`px-5 pt-5 sm:px-6 sm:pt-6 shrink-0 ${
            children ? 'pb-3.5' : 'pb-5 sm:pb-6'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${toneConfig.iconBg}`}
            >
              <ToneIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2
              id={titleId}
              className="min-w-0 flex-1 pt-0.5 text-[15px] sm:text-base font-semibold text-slate-900 leading-snug break-words"
            >
              {title}
            </h2>
            <button
              type="button"
              onClick={onCancel}
              disabled={loading}
              aria-label="Tutup dialog"
              title="Tutup"
              className="-mt-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {description && (
            <p
              id={descId}
              className="mt-3 text-sm text-slate-600 leading-relaxed"
            >
              {description}
            </p>
          )}
        </div>

        {/* Optional Body Content */}
        {children && (
          <div className="px-5 sm:px-6 pb-5 overflow-y-auto flex-1">
            {children}
          </div>
        )}

        {/* Symmetrical Action Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-slate-200/80 bg-slate-50 px-5 sm:px-6 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] shrink-0">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-60 disabled:cursor-not-allowed ${toneConfig.button}`}
          >
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
