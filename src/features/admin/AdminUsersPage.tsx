import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type {
  AdminUserRecord,
  AdminUsersResponse,
  RevokeMode,
  UserRole,
} from "@/types";

type DirectoryTab = "ALL" | "AGENCY" | "TOURIST" | "ADMIN" | "ONLINE" | "REVOKED";

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Never";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Never";
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function generateStrongPassword(length = 14): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<DirectoryTab>("ALL");
  const [search, setSearch] = useState("");
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [passwordTarget, setPasswordTarget] = useState<AdminUserRecord | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [roleTarget, setRoleTarget] = useState<{
    record: AdminUserRecord;
    nextRole: UserRole;
  } | null>(null);

  const queryParams = (() => {
    const params: Record<string, string> = {};
    if (tab === "AGENCY" || tab === "TOURIST" || tab === "ADMIN") params.role = tab;
    if (tab === "ONLINE") params.status = "ONLINE";
    if (tab === "REVOKED") params.status = "REVOKED";
    if (search.trim()) params.search = search.trim();
    return params;
  })();

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-users", tab, search],
    queryFn: async () => {
      const res = await api.get<AdminUsersResponse>("/admin/users/", { params: queryParams });
      return res.data;
    },
  });

  const invalidateUserQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    queryClient.invalidateQueries({ queryKey: ["admin-users-summary"] });
    queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    queryClient.invalidateQueries({ queryKey: ["admin-agencies"] });
  };

  const revokeMutation = useMutation({
    mutationFn: async ({ userId, mode }: { userId: number; mode: RevokeMode }) => {
      const res = await api.post<{ detail: string; user: AdminUserRecord }>(
        `/admin/users/${userId}/revoke/`,
        { mode, sync_agency: true }
      );
      return res.data;
    },
    onSuccess: (res) => {
      setBanner({ type: "ok", text: res.detail });
      invalidateUserQueries();
    },
    onError: (err) => {
      setBanner({ type: "err", text: extractApiError(err, "Failed to update account access.") });
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: UserRole }) => {
      const res = await api.patch<{ detail: string; user: AdminUserRecord }>(
        `/admin/users/${userId}/role/`,
        { role }
      );
      return res.data;
    },
    onSuccess: (res) => {
      setRoleTarget(null);
      setBanner({ type: "ok", text: res.detail });
      invalidateUserQueries();
    },
    onError: (err) => {
      setRoleTarget(null);
      setBanner({ type: "err", text: extractApiError(err, "Failed to update user role.") });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ userId, password }: { userId: number; password: string }) => {
      const res = await api.post<{ detail: string; access?: string; refresh?: string }>(
        `/admin/users/${userId}/reset-password/`,
        { new_password: password }
      );
      return res.data;
    },
    onSuccess: (res) => {
      setPasswordTarget(null);
      setNewPassword("");
      setCopiedPwd(false);
      setBanner({ type: "ok", text: res.detail });
      invalidateUserQueries();
    },
    onError: (err) => {
      setBanner({ type: "err", text: extractApiError(err, "Failed to reset password.") });
    },
  });

  const summary = data?.summary;
  const users = data?.users ?? [];

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!passwordTarget || newPassword.length < 8) return;
    resetPasswordMutation.mutate({ userId: passwordTarget.id, password: newPassword });
  };

  const handleCopyPassword = async () => {
    if (!newPassword) return;
    await navigator.clipboard.writeText(newPassword);
    setCopiedPwd(true);
    setTimeout(() => setCopiedPwd(false), 2000);
  };

  const roleBadgeClass = (role: UserRole) => {
    if (role === "ADMIN") return "bg-amber-50 text-amber-800 ring-1 ring-amber-200";
    if (role === "AGENCY") return "bg-sky-50 text-sky-800 ring-1 ring-sky-200";
    return "bg-stone-100 text-slate-700 ring-1 ring-stone-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D95D39]">
            Access &amp; Presence Control
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Users &amp; Agency Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Monitor logged-in agencies and tourists, revoke active sessions, grant Admin rights, and
            reset credentials.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-stone-100"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-5 lg:divide-y-0">
        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Online Now <Activity className="h-3.5 w-3.5 text-emerald-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {summary?.online_now ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Active within 15m</p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Agencies Online <Building2 className="h-3.5 w-3.5 text-sky-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {summary?.online_agencies ?? 0}
            <span className="text-xs font-normal text-slate-400">
              {" "}
              / {summary?.total_agencies ?? 0}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary?.active_agencies ?? 0} active accounts
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Tourists Online <Users className="h-3.5 w-3.5 text-indigo-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {summary?.online_tourists ?? 0}
            <span className="text-xs font-normal text-slate-400">
              {" "}
              / {summary?.total_tourists ?? 0}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Registered travelers</p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Admins <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {summary?.total_admins ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {summary?.online_admins ?? 0} online right now
          </p>
        </div>

        <div className="p-4">
          <p className="flex items-center justify-between text-[11px] font-semibold uppercase text-slate-400">
            Revoked <Ban className="h-3.5 w-3.5 text-red-600" />
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-red-700">
            {summary?.revoked_accounts ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">Suspended accounts</p>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "ok" && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded p-1 hover:bg-black/5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 lg:flex-row lg:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["ALL", `All (${summary?.total_users ?? 0})`],
              ["ONLINE", `Online Now (${summary?.online_now ?? 0})`],
              ["AGENCY", `Agencies (${summary?.total_agencies ?? 0})`],
              ["TOURIST", `Tourists (${summary?.total_tourists ?? 0})`],
              ["ADMIN", `Admins (${summary?.total_admins ?? 0})`],
              ["REVOKED", `Revoked (${summary?.revoked_accounts ?? 0})`],
            ] as [DirectoryTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === key
                  ? "bg-slate-900 text-white"
                  : "bg-stone-100 text-slate-600 hover:bg-stone-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, agency, place..."
            className="w-full rounded-xl border border-stone-300 py-1.5 pl-9 pr-3 text-xs focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {extractApiError(error, "Could not load user directory.")}
        </div>
      )}

      {/* Users & Agencies Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-stone-100" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No accounts match this filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-[#FAF9F6] text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Presence &amp; Status</th>
                  <th className="px-4 py-3">Agency / Usage Details</th>
                  <th className="px-4 py-3 text-right">Access Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {users.map((record) => {
                  const isSelf = record.id === currentUser?.id;
                  const busy =
                    revokeMutation.isPending ||
                    roleMutation.isPending ||
                    resetPasswordMutation.isPending;

                  return (
                    <tr
                      key={record.id}
                      className={record.is_active ? "hover:bg-stone-50/80" : "bg-red-50/25"}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">{record.full_name}</p>
                          {isSelf && (
                            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              YOU
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-xs text-slate-500">{record.email}</p>
                        {record.phone && (
                          <p className="text-[11px] text-slate-400">{record.phone}</p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${roleBadgeClass(
                            record.role
                          )}`}
                        >
                          {record.role}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                        {!record.is_active ? (
                          <div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700 ring-1 ring-red-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-red-600" />
                              Revoked
                            </span>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Suspended {formatRelativeTime(record.revoked_at)}
                            </p>
                          </div>
                        ) : record.is_online ? (
                          <div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                              Online Now
                            </span>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Seen {formatRelativeTime(record.last_seen_at)}
                            </p>
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 font-medium text-slate-600">
                              <span className="h-1.5 w-1.5 rounded-full bg-stone-400" />
                              Offline
                            </span>
                            <p className="mt-1 text-[11px] text-slate-400">
                              Last seen: {formatRelativeTime(record.last_seen_at || record.last_login)}
                            </p>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-xs">
                        {record.agency ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900">
                                {record.agency.name}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                  record.agency.is_active
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-stone-200 text-slate-600"
                                }`}
                              >
                                {record.agency.is_active ? "LISTED" : "PAUSED"}
                              </span>
                            </div>
                            <p className="text-slate-500">
                              {record.agency.destination_name} · ★ {record.agency.rating}
                            </p>
                            <p className="font-mono text-[11px] tabular-nums text-slate-500">
                              {record.agency.packages_count} pkg · {record.agency.active_bookings}{" "}
                              bookings · {record.agency.total_travelers} travelers
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-0.5 text-slate-600">
                            <p className="font-mono text-xs tabular-nums">
                              <strong>{record.bookings_count}</strong>{" "}
                              {record.bookings_count === 1 ? "trip booked" : "trips booked"}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Joined {formatRelativeTime(record.date_joined)}
                            </p>
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {!isSelf && record.role !== "ADMIN" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setRoleTarget({ record, nextRole: "ADMIN" })}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Make Admin
                            </button>
                          )}

                          {!isSelf && record.role === "ADMIN" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                setRoleTarget({
                                  record,
                                  nextRole: record.agency ? "AGENCY" : "TOURIST",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-stone-100 disabled:opacity-50"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Demote
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setPasswordTarget(record);
                              setNewPassword("");
                              setCopiedPwd(false);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-stone-100 disabled:opacity-50"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Password
                          </button>

                          {!isSelf && record.is_active && record.is_online && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                revokeMutation.mutate({
                                  userId: record.id,
                                  mode: "FORCE_LOGOUT",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-stone-100 disabled:opacity-50"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              Kick Out
                            </button>
                          )}

                          {!isSelf && record.is_active && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                revokeMutation.mutate({ userId: record.id, mode: "SUSPEND" })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Revoke
                            </button>
                          )}

                          {!isSelf && !record.is_active && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                revokeMutation.mutate({ userId: record.id, mode: "RESTORE" })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Role Promotion / Demotion Confirmation Modal */}
      {roleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onClick={() => setRoleTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              {roleTarget.nextRole === "ADMIN" ? "Grant Admin Privileges?" : "Remove Admin Role?"}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              You are changing <strong>{roleTarget.record.full_name}</strong> (
              <code className="font-mono">{roleTarget.record.email}</code>) from{" "}
              <strong>{roleTarget.record.role}</strong> to <strong>{roleTarget.nextRole}</strong>.
              Their active session will be revoked immediately so they sign back in with updated
              permissions.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={roleMutation.isPending}
                onClick={() =>
                  roleMutation.mutate({
                    userId: roleTarget.record.id,
                    role: roleTarget.nextRole,
                  })
                }
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#D95D39] disabled:opacity-60"
              >
                {roleMutation.isPending ? "Updating..." : `Confirm ${roleTarget.nextRole}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Reset User/Agency Password Modal */}
      {passwordTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onClick={() => setPasswordTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Reset Account Password</h3>
                <p className="mt-0.5 font-mono text-xs text-slate-500">{passwordTarget.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">New Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateStrongPassword());
                      setCopiedPwd(false);
                    }}
                    className="text-[11px] font-semibold text-[#D95D39] hover:underline"
                  >
                    Generate Strong Password
                  </button>
                </div>

                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="flex-1 rounded-xl border border-stone-300 px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={!newPassword}
                    onClick={handleCopyPassword}
                    className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-100 disabled:opacity-40"
                  >
                    {copiedPwd ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Saving will immediately sign out {passwordTarget.full_name} from all active
                  devices.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending || newPassword.length < 8}
                  className="rounded-xl bg-[#D95D39] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#c24e2c] disabled:opacity-60"
                >
                  {resetPasswordMutation.isPending ? "Saving..." : "Set New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}