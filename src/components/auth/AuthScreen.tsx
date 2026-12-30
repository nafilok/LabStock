import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  Sparkles,
  ThermometerSnowflake,
  User,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';

type AuthTab = 'signin' | 'signup';

export function AuthScreen() {
  const { isSupabaseConfigured, signIn, signUp, enterDemoMode, mutating } =
    useLabStock();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submittingMode, setSubmittingMode] = useState<
    'auth' | 'demo' | null
  >(null);

  const isBusy = mutating || submittingMode !== null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured) {
      setFormError(
        'Koneksi Supabase belum dikonfigurasi pada file .env. Silakan gunakan Mode Demo Interaktif di bawah.',
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setFormError('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    setSubmittingMode('auth');
    try {
      if (tab === 'signin') {
        await signIn(trimmedEmail, password);
      } else {
        const result = await signUp(
          trimmedEmail,
          password,
          displayName.trim() || undefined,
        );
        if (result.requiresEmailConfirmation && !result.user) {
          setInfoMessage(
            'Pendaftaran berhasil! Periksa kotak masuk email Anda untuk verifikasi, lalu masuk kembali.',
          );
          setTab('signin');
          setPassword('');
        }
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : tab === 'signin'
            ? 'Email atau kata sandi tidak sesuai.'
            : 'Gagal mendaftarkan akun baru.';
      setFormError(message);
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleEnterDemo = async () => {
    setFormError(null);
    setInfoMessage(null);
    setSubmittingMode('demo');
    try {
      await enterDemoMode();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mengaktifkan mode demo.',
      );
    } finally {
      setSubmittingMode(null);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Compact Brand Header for Mobile / Tablet */}
      <div className="mb-5 flex items-center gap-3 lg:hidden">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm shadow-teal-600/20">
          <FlaskConical className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <span className="block text-xl font-bold tracking-tight text-slate-900">
            LabStock
          </span>
          <span className="block text-xs text-slate-500">
            Inventaris &amp; Analitik Laboratorium
          </span>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Left Clinical Brand Panel (Desktop) */}
        <div className="hidden lg:flex lg:col-span-2 flex-col justify-between bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 p-8 text-white">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 backdrop-blur-xs">
                <FlaskConical className="h-5 w-5 text-teal-100" aria-hidden="true" />
              </div>
              <div>
                <span className="block text-lg font-bold tracking-tight">
                  LabStock
                </span>
                <span className="block text-[11px] font-medium text-teal-200/90">
                  Inventaris &amp; Analitik Lab
                </span>
              </div>
            </div>

            <h1 className="mt-8 text-2xl font-bold leading-snug tracking-tight text-white">
              Kendali Penuh Inventaris &amp; Anggaran Lab
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-teal-100/85">
              Pantau stok reagen, kondisi rantai dingin, peringatan stok kritis,
              dan pengeluaran bulanan dalam satu dasbor klinis yang presisi.
            </p>

            <ul className="mt-7 space-y-4">
              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-teal-200">
                  <ThermometerSnowflake className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Penyimpanan 4-Level Suhu
                  </p>
                  <p className="text-xs text-teal-100/80 leading-relaxed">
                    Suhu Ruang, Chiller 2–8°C, Freezer -20°C hingga Deep Freezer
                    -80°C lengkap dengan catatan rak.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-amber-200">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Peringatan Stok &amp; Kedaluwarsa
                  </p>
                  <p className="text-xs text-teal-100/80 leading-relaxed">
                    Deteksi otomatis item kritis atau menipis beserta 1-klik
                    rencana belanja.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sky-200">
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Analitik Pengeluaran IDR
                  </p>
                  <p className="text-xs text-teal-100/80 leading-relaxed">
                    Nilai aset real-time, histori harga satuan, dan ekspor CSV
                    siap audit.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="mt-8 border-t border-white/15 pt-4 text-[11px] text-teal-100/75">
            Sistem Manajemen Inventaris Laboratorium · Presisi &amp; Transparan
          </div>
        </div>

        {/* Right Auth & Demo Panel */}
        <div className="lg:col-span-3 p-6 sm:p-8 flex flex-col justify-center">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              {tab === 'signin'
                ? 'Masuk ke Ruang Kerja Lab'
                : 'Daftar Akun Analis Baru'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {tab === 'signin'
                ? 'Gunakan akun Supabase Anda atau langsung coba Mode Demo Interaktif.'
                : 'Buat akun untuk menyimpan inventaris laboratorium di cloud Supabase.'}
            </p>
          </div>

          {/* Supabase Configuration Status Notice */}
          {!isSupabaseConfigured && (
            <div className="mt-5 rounded-xl border border-sky-200 bg-sky-50/90 p-3.5 text-xs text-sky-900">
              <div className="flex items-start gap-2.5">
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0 text-sky-600"
                  aria-hidden="true"
                />
                <div className="space-y-1.5 leading-relaxed">
                  <p className="font-semibold text-sky-950">
                    Konfigurasi Supabase belum aktif di environment ini
                  </p>
                  <p className="text-sky-800">
                    Tambahkan{' '}
                    <code className="rounded border border-sky-200 bg-white/80 px-1 py-0.5 font-mono text-[11px] text-sky-900">
                      SUPABASE_URL
                    </code>{' '}
                    dan{' '}
                    <code className="rounded border border-sky-200 bg-white/80 px-1 py-0.5 font-mono text-[11px] text-sky-900">
                      SUPABASE_ANON_KEY
                    </code>{' '}
                    di file{' '}
                    <code className="rounded border border-sky-200 bg-white/80 px-1 py-0.5 font-mono text-[11px] text-sky-900">
                      .env
                    </code>{' '}
                    untuk mengaktifkan autentikasi &amp; database cloud. Anda
                    tetap dapat mencoba seluruh fitur sekarang lewat{' '}
                    <strong>Mode Demo Interaktif</strong>.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Prominent Demo Mode CTA when Supabase is unconfigured */}
          {!isSupabaseConfigured && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => void handleEnterDemo()}
                disabled={isBusy}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-teal-600/20 hover:bg-teal-700 active:scale-[0.99] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-60"
              >
                {submittingMode === 'demo' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Coba Mode Demo Interaktif</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="mt-1.5 text-center text-[11px] text-slate-500">
                Data sampel laboratorium lokal lengkap — semua fitur CRUD,
                transaksi, rencana belanja &amp; grafik langsung aktif.
              </p>
            </div>
          )}

          {/* Segmented Auth Mode Switcher */}
          <div
            role="tablist"
            aria-label="Pilih mode autentikasi"
            className="mt-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signin'}
              onClick={() => {
                setTab('signin');
                setFormError(null);
                setInfoMessage(null);
              }}
              className={`min-h-[38px] rounded-lg text-sm font-semibold transition-all ${
                tab === 'signin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'signup'}
              onClick={() => {
                setTab('signup');
                setFormError(null);
                setInfoMessage(null);
              }}
              className={`min-h-[38px] rounded-lg text-sm font-semibold transition-all ${
                tab === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {/* Feedback Banners */}
          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3.5" noValidate>
            {tab === 'signup' && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Lengkap{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    disabled={!isSupabaseConfigured || isBusy}
                    autoComplete="name"
                    placeholder="Contoh: dr. Nadya Putri / Analis Biokimia"
                    className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600 disabled:bg-slate-50 disabled:text-slate-400"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Alamat Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={!isSupabaseConfigured || isBusy}
                  autoComplete="email"
                  placeholder="analis@laboratorium.id"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600 disabled:bg-slate-50 disabled:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={!isSupabaseConfigured || isBusy}
                  autoComplete={
                    tab === 'signin' ? 'current-password' : 'new-password'
                  }
                  placeholder="Minimal 6 karakter"
                  className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white pl-9 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600 disabled:bg-slate-50 disabled:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={!isSupabaseConfigured || isBusy}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!isSupabaseConfigured || isBusy}
              className={`w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:cursor-not-allowed ${
                isSupabaseConfigured
                  ? 'bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60'
                  : 'border border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              {submittingMode === 'auth' && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {!isSupabaseConfigured
                  ? 'Autentikasi Supabase Belum Dikonfigurasi'
                  : tab === 'signin'
                    ? 'Masuk dengan Email'
                    : 'Daftar Akun Supabase'}
              </span>
            </button>
          </form>

          {/* Secondary Demo Mode Entry when Supabase IS configured */}
          {isSupabaseConfigured && (
            <>
              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium text-slate-400">atau</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={() => void handleEnterDemo()}
                disabled={isBusy}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-60"
              >
                {submittingMode === 'demo' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles
                    className="h-4 w-4 text-teal-600"
                    aria-hidden="true"
                  />
                )}
                <span>Coba Mode Demo Interaktif</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
