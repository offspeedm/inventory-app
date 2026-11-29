"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, MonitorSmartphone, Wrench } from "lucide-react";
import { updateUser } from "../actions";
import { SearchableSelect } from "@/components/searchable-select";
import { normalizeRole } from "@/lib/role";

type Option = { id: number; nama: string };
type Branch = Option & { companyId: number | null };

type UserDetailData = {
  id: number;
  nama: string;
  email: string;
  noTelp: string | null;
  divisi: string | null;
  role: string;
  status: string;
  companyId: number | null;
  branchId: number | null;
};

const DEFAULT_DIVISI = [
  "Others",
  "Admin - HR",
  "Operational",
  "Finance - Accounting",
  "Billing",
  "IT-CI-BD",
  "Messenger",
  "Management",
  "Sales",
];

const ROLE_OPTIONS = [
  { value: "User", label: "User (Hanya Lihat)" },
  { value: "Admin", label: "Admin (Akses Penuh)" },
];

const STATUS_OPTIONS = [
  { value: "Aktif", label: "Aktif" },
  { value: "Non-Aktif", label: "Non-Aktif" },
];

const fieldWrap =
  "group relative -mx-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-slate-50 focus-within:bg-indigo-50/60";
const fieldLabel = "mb-0.5 block text-[11px] font-medium text-slate-400";
const fieldInput =
  "w-full border-0 border-b border-dashed border-slate-200 bg-transparent p-0 pb-0.5 text-sm font-medium text-slate-800 focus:border-solid focus:border-indigo-400 focus:outline-none focus:ring-0";
const readOnlyText = "text-sm font-medium text-slate-800";

function getInisial(nama: string): string {
  return nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function DetailFormUser({
  user,
  companies,
  branches,
  jumlahPerangkat,
  jumlahTiketAktif,
  isAdmin = false,
}: {
  user: UserDetailData;
  companies: Option[];
  branches: Branch[];
  jumlahPerangkat: number;
  jumlahTiketAktif: number;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const normalizedInitialRole = normalizeRole(user.role);
  const normalizedInitialStatus =
    user.status.trim().toLowerCase() === "non-aktif" ||
    user.status.trim().toLowerCase() === "nonaktif"
      ? "Non-Aktif"
      : "Aktif";

  const [divisi, setDivisi] = useState(user.divisi ?? "");
  const [role, setRole] = useState(normalizedInitialRole);
  const [status, setStatus] = useState(normalizedInitialStatus);
  const [companyId, setCompanyId] = useState(
    user.companyId ? String(user.companyId) : "",
  );
  const [branchId, setBranchId] = useState(
    user.branchId ? String(user.branchId) : "",
  );
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedTick, setSavedTick] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const divisiOptions = useMemo(() => {
    const set = new Set(DEFAULT_DIVISI);
    if (user.divisi?.trim()) set.add(user.divisi.trim());
    return Array.from(set).map((d) => ({ value: d, label: d }));
  }, [user.divisi]);

  const companyOptions = useMemo(
    () => companies.map((c) => ({ value: String(c.id), label: c.nama })),
    [companies],
  );

  const filteredBranches = useMemo(
    () =>
      companyId
        ? branches.filter((b) => b.companyId === Number(companyId))
        : [],
    [branches, companyId],
  );

  const branchOptions = useMemo(
    () => filteredBranches.map((b) => ({ value: String(b.id), label: b.nama })),
    [filteredBranches],
  );

  const companyName = useMemo(
    () => companies.find((c) => String(c.id) === companyId)?.nama ?? "-",
    [companies, companyId],
  );

  const branchName = useMemo(
    () => branches.find((b) => String(b.id) === branchId)?.nama ?? "-",
    [branches, branchId],
  );

  function handleCompanyChange(nextCompanyId: string) {
    setCompanyId(nextCompanyId);
    if (!nextCompanyId) {
      setBranchId("");
      return;
    }
    const stillValid = branches.some(
      (b) => b.id === Number(branchId) && b.companyId === Number(nextCompanyId),
    );
    if (!stillValid) {
      setBranchId("");
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;

    const form = e.currentTarget;
    const formData = new FormData(form);
    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await updateUser(user.id, formData);
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      const pwdInput = form.elements.namedItem(
        "password",
      ) as HTMLInputElement | null;
      if (pwdInput) pwdInput.value = "";
      setSavedTick((t) => t + 1);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const isAktif = status === "Aktif";

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="grid gap-4">
        <input type="hidden" name="id" value={user.id} />

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-600">
            {errorMsg}
          </div>
        )}

        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-sm">
            {getInisial(user.nama)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                {isAdmin ? (
                  <div className={fieldWrap}>
                    <label className={fieldLabel}>Nama Lengkap</label>
                    <input
                      name="nama"
                      defaultValue={user.nama}
                      required
                      className={fieldInput + " text-lg font-bold"}
                    />
                  </div>
                ) : (
                  <div>
                    <label className={fieldLabel}>Nama Lengkap</label>
                    <p className="text-lg font-bold text-slate-800">
                      {user.nama}
                    </p>
                  </div>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      isAktif
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-rose-100 text-rose-700"
                    }`}
                  >
                    {status}
                  </span>

                  <span
                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      role === "Admin"
                        ? "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {role}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    <MonitorSmartphone className="h-3 w-3" /> {jumlahPerangkat}{" "}
                    Perangkat
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                    <Wrench className="h-3 w-3" /> {jumlahTiketAktif} Tiket
                    Aktif
                  </span>
                </div>
              </div>

              {isAdmin && (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 transition-all hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              )}
            </div>

            {isAdmin && savedTick > 0 && !saving && !errorMsg && (
              <p className="mt-1 text-xs text-emerald-600">
                Perubahan tersimpan.
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Email</label>
            {isAdmin ? (
              <input
                name="email"
                type="email"
                defaultValue={user.email}
                required
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>{user.email || "-"}</p>
            )}
          </div>

          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>No. Telepon</label>
            {isAdmin ? (
              <input
                name="no_telp"
                defaultValue={user.noTelp ?? ""}
                placeholder="-"
                className={fieldInput}
              />
            ) : (
              <p className={readOnlyText}>{user.noTelp || "-"}</p>
            )}
          </div>

          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Divisi</label>
            {isAdmin ? (
              <SearchableSelect
                name="divisi"
                value={divisi}
                onChange={setDivisi}
                options={divisiOptions}
                allowCustom
                variant="underline"
                placeholder="Pilih divisi…"
              />
            ) : (
              <p className={readOnlyText}>{divisi || "-"}</p>
            )}
          </div>

          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Role</label>
            {isAdmin ? (
              <SearchableSelect
                name="role"
                value={role}
                onChange={(val) => setRole(normalizeRole(val || "User"))}
                options={ROLE_OPTIONS}
                variant="underline"
                allowClear={false}
                placeholder="Pilih role…"
              />
            ) : (
              <p className={readOnlyText}>{role}</p>
            )}
          </div>
        </div>

        <div
          className={`grid gap-3 sm:grid-cols-2 ${
            isAdmin ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Status</label>
            {isAdmin ? (
              <SearchableSelect
                name="status"
                value={status}
                onChange={(val) => setStatus(val || "Aktif")}
                options={STATUS_OPTIONS}
                variant="underline"
                allowClear={false}
                placeholder="Pilih status…"
              />
            ) : (
              <p className={readOnlyText}>{status}</p>
            )}
          </div>

          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Perusahaan</label>
            {isAdmin ? (
              <SearchableSelect
                name="company_id"
                value={companyId}
                onChange={handleCompanyChange}
                options={companyOptions}
                variant="underline"
                placeholder="Belum ditempatkan"
              />
            ) : (
              <p className={readOnlyText}>{companyName}</p>
            )}
          </div>

          <div className={isAdmin ? fieldWrap : ""}>
            <label className={fieldLabel}>Cabang</label>
            {isAdmin ? (
              <SearchableSelect
                name="branch_id"
                value={branchId}
                onChange={setBranchId}
                options={branchOptions}
                disabled={!companyId}
                variant="underline"
                placeholder={companyId ? "Pilih cabang…" : "Pilih PT dulu"}
              />
            ) : (
              <p className={readOnlyText}>{branchName}</p>
            )}
          </div>

          {isAdmin && (
            <div className={fieldWrap}>
              <label className={fieldLabel}>Password Baru</label>
              <div className="relative flex items-center">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Kosongkan jika tetap"
                  className={fieldInput + " pr-7"}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-0 text-slate-400 hover:text-slate-600"
                  title={showPassword ? "Sembunyikan" : "Tampilkan"}
                >
                  {showPassword ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
