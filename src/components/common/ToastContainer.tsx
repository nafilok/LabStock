import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import type { ToastType } from '../../types/labstock';

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    iconColor: string;
    titleColor: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    container: 'border-emerald-200 bg-white border-l-4 border-l-emerald-500',
    iconColor: 'text-emerald-600',
    titleColor: 'text-slate-900',
    Icon: CheckCircle2,
  },
  error: {
    container: 'border-rose-200 bg-white border-l-4 border-l-rose-500',
    iconColor: 'text-rose-600',
    titleColor: 'text-slate-900',
    Icon: AlertCircle,
  },
  warning: {
    container: 'border-amber-200 bg-white border-l-4 border-l-amber-500',
    iconColor: 'text-amber-600',
    titleColor: 'text-slate-900',
    Icon: AlertTriangle,
  },
  info: {
    container: 'border-sky-200 bg-white border-l-4 border-l-sky-500',
    iconColor: 'text-sky-600',
    titleColor: 'text-slate-900',
    Icon: Info,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useLabStock();
  const visibleToasts = toasts.slice(-3);

  if (visibleToasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed top-16 inset-x-4 sm:inset-x-auto sm:top-5 sm:right-5 z-50 flex flex-col gap-2 sm:w-96 max-w-full"
    >
      {visibleToasts.map((toast) => {
        const style = TOAST_STYLES[toast.type];
        const Icon = style.Icon;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg shadow-slate-900/8 transition-all ${style.container}`}
          >
            <Icon
              className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconColor}`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold leading-snug ${style.titleColor}`}>
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed break-words">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Tutup notifikasi"
              title="Tutup"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
