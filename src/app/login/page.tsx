// src/app/login/page.tsx
import Image from "next/image";
import { login } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Email atau password salah.",
  inactive: "Akun Anda berstatus Non-Aktif. Hubungi Administrator.",
  rate_limited:
    "Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const errorMessage = error
    ? (ERROR_MESSAGES[error] ?? ERROR_MESSAGES.invalid)
    : null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <Image
            src="/logo-pradawa.png"
            alt="Logo Pradawa"
            width={64}
            height={64}
            className="w-16 h-16 object-contain mb-3"
            priority
          />
          <h1 className="text-xl font-bold text-slate-800">Inventory App</h1>
          <p className="text-sm text-slate-500">
            Silakan masuk untuk melanjutkan
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          {errorMessage && (
            <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          <form action={login} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nama@perusahaan.com"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-lg px-4 py-2.5 transition-colors"
            >
              Masuk
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 mt-4">
          Pradawa Grup
        </p>
      </div>
    </div>
  );
}
