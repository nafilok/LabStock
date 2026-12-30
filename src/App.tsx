import { useLabStock } from './context/LabStockContext';
import { formatIDR } from './utils/formatters';

/**
 * Minimal Phase-1 scaffold placeholder.
 * ui-core owns and replaces src/App.tsx with the full adaptive LabStock UI in Phase 2.
 */
export function App() {
  const { mode, isAuthenticated, analytics, enterDemoMode } = useLabStock();

  return (
    <div className="min-h-dvh bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-teal-700">LabStock</h1>
        <p className="mt-1 text-sm text-slate-600">
          Fondasi arsitektur, skema Supabase, dan state repository siap digunakan (Mode: {mode}).
        </p>
        {isAuthenticated ? (
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500">Total Jenis Barang</div>
              <div className="text-lg font-semibold tabular-nums">
                {analytics.kpis.totalProductTypes}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <div className="text-slate-500">Total Nilai Aset</div>
              <div className="text-lg font-semibold tabular-nums">
                {formatIDR(analytics.kpis.totalAssetValue)}
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void enterDemoMode()}
            className="mt-4 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Aktifkan Mode Demo Interaktif
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
