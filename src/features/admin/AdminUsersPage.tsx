import { useEffect, useState, type FormEvent } from "react";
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
  Star,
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

  useEffect(() => {
    if (!roleTarget && !passwordTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRoleTarget(null);
        setPasswordTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [roleTarget, passwordTarget]);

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
  const busy =
    revokeMutation.isPending || roleMutation.isPending || resetPasswordMutation.isPending;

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
    if (role === "ADMIN") {
      return "border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300";
    }
    if (role === "AGENCY") {
      return "border border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-700/60 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const renderPresenceBadge = (record: AdminUserRecord) => {
    if (!record.is_active) {
      return (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300">
            <span className="h-1.5 w-1.5 rounded-full bg-red-700 dark:bg-red-300" aria-hidden="true" />
            Revoked
          </span>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
            Suspended {formatRelativeTime(record.revoked_at)}
          </p>
        </div>
      );
    }

    if (record.is_online) {
      return (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300"
              aria-hidden="true"
            />
            Online Now
          </span>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-secondary">
            Seen {formatRelativeTime(record.last_seen_at)}
          </p>
        </div>
      );
    }

    return (
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" aria-hidden="true" />
          Offline
        </span>
        <p className="mt-1 font-mono text-[11px] tabular-nums text-ink-muted">
          Last seen: {formatRelativeTime(record.last_seen_at || record.last_login)}
        </p>
      </div>
    );
  };

  const renderActions = (record: AdminUserRecord, isSelf: boolean, mobile = false) => {
    const btnPad = mobile ? "min-h-10 px-3 py-1.5 text-xs" : "min-h-9 px-2.5 py-1 text-xs";

    return (
      <div className={`flex flex-wrap gap-1.5 ${mobile ? "justify-start" : "justify-end"}`}>
        {!isSelf && record.role !== "ADMIN" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setRoleTarget({ record, nextRole: "ADMIN" })}
            className={`inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 font-semibold text-amber-900 transition-colors duration-150 hover:bg-amber-100 disabled:opacity-50 dark:border-amber-700/60 dark:bg-[#2A2316] dark:text-amber-300 dark:hover:bg-[#3A301F] ${btnPad}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Make Admin</span>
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
            className={`inline-flex items-center gap-1 rounded-lg border border-control bg-card font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50 ${btnPad}`}
          >
            <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Demote</span>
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
          className={`inline-flex items-center gap-1 rounded-lg border border-control bg-card font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50 ${btnPad}`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Password</span>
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
            className={`inline-flex items-center gap-1 rounded-lg border border-control bg-card font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-50 ${btnPad}`}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kick Out</span>
          </button>
        )}

        {!isSelf && record.is_active && (
          <button
            type="button"
            disabled={busy}
            onClick={() => revokeMutation.mutate({ userId: record.id, mode: "SUSPEND" })}
            className={`inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 font-semibold text-red-800 transition-colors duration-150 hover:bg-red-100 disabled:opacity-50 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300 dark:hover:bg-[#3A2220] ${btnPad}`}
          >
            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Revoke</span>
          </button>
        )}

        {!isSelf && !record.is_active && (
          <button
            type="button"
            disabled={busy}
            onClick={() => revokeMutation.mutate({ userId: record.id, mode: "RESTORE" })}
            className={`inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 font-semibold text-emerald-800 transition-colors duration-150 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300 dark:hover:bg-[#20382E] ${btnPad}`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Restore</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Users &amp; Agency Directory
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Monitor active agencies and tourists, revoke sessions, assign Admin roles, and reset
            passwords.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-control bg-card px-3.5 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-card sm:grid-cols-3 lg:grid-cols-5">
        <div className="border-b border-r border-line p-4 lg:border-b-0">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Online Now</span>
            <Activity
              className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
              aria-hidden="true"
            />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
            {summary?.online_now ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Active within 15m</p>
        </div>

        <div className="border-b border-line p-4 sm:border-r lg:border-b-0">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Agencies Online</span>
            <Building2 className="h-3.5 w-3.5 text-sky-700 dark:text-sky-300" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {summary?.online_agencies ?? 0}
            <span className="text-xs font-normal text-ink-muted">
              {" "}
              / {summary?.total_agencies ?? 0}
            </span>
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-secondary">
            {summary?.active_agencies ?? 0} active accounts
          </p>
        </div>

        <div className="border-b border-r border-line p-4 sm:border-r-0 lg:border-b-0 lg:border-r">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Tourists Online</span>
            <Users className="h-3.5 w-3.5 text-accent-link" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {summary?.online_tourists ?? 0}
            <span className="text-xs font-normal text-ink-muted">
              {" "}
              / {summary?.total_tourists ?? 0}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Registered travelers</p>
        </div>

        <div className="border-b border-line p-4 sm:border-b-0 sm:border-r">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Admins</span>
            <ShieldCheck
              className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300"
              aria-hidden="true"
            />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
            {summary?.total_admins ?? 0}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-secondary">
            {summary?.online_admins ?? 0} online right now
          </p>
        </div>

        <div className="col-span-2 p-4 sm:col-span-2 lg:col-span-1">
          <p className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Revoked</span>
            <Ban className="h-3.5 w-3.5 text-red-700 dark:text-red-300" aria-hidden="true" />
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-red-800 dark:text-red-300">
            {summary?.revoked_accounts ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Suspended accounts</p>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
            banner.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "ok" && (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                aria-hidden="true"
              />
            )}
            {banner.text}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss notification"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors duration-150 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-card p-3.5 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter user directory"
          className="flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1 lg:flex-wrap lg:overflow-visible"
        >
          {(
            [
              ["ALL", "All", summary?.total_users ?? 0],
              ["ONLINE", "Online", summary?.online_now ?? 0],
              ["AGENCY", "Agencies", summary?.total_agencies ?? 0],
              ["TOURIST", "Tourists", summary?.total_tourists ?? 0],
              ["ADMIN", "Admins", summary?.total_admins ?? 0],
              ["REVOKED", "Revoked", summary?.revoked_accounts ?? 0],
            ] as [DirectoryTab, string, number][]
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`min-h-10 shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                tab === key
                  ? "bg-elevated text-ink shadow-xs ring-1 ring-line"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {label} (<span className="font-mono tabular-nums">{count}</span>)
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <label htmlFor="admin-users-search" className="sr-only">
            Search accounts
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="admin-users-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, agency, place..."
            className="min-h-10 w-full rounded-lg border border-control bg-input py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-700/60 dark:bg-[#2B1A19] dark:text-red-300"
        >
          {extractApiError(error, "Could not load user directory.")}
        </div>
      )}

      {/* Users & Agencies Directory */}
      <div className="overflow-hidden rounded-xl border border-line bg-card">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-lg bg-subtle" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-sm text-ink-secondary">
            No accounts match this filter.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Card Stack */}
            <div className="divide-y divide-line lg:hidden">
              {users.map((record) => {
                const isSelf = record.id === currentUser?.id;
                return (
                  <div
                    key={record.id}
                    className={`space-y-3 p-4 ${
                      record.is_active ? "" : "bg-red-50/50 dark:bg-[#2B1A19]/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-semibold text-ink">
                            {record.full_name}
                          </p>
                          {isSelf && (
                            <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-canvas">
                              YOU
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${roleBadgeClass(
                              record.role
                            )}`}
                          >
                            {record.role}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-ink-secondary">
                          {record.email}
                        </p>
                        {record.phone && (
                          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                            {record.phone}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">{renderPresenceBadge(record)}</div>
                    </div>

                    <div className="rounded-lg border border-line bg-subtle p-3 text-xs">
                      {record.agency ? (
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-ink">{record.agency.name}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                record.agency.is_active
                                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
                                  : "border border-line bg-card text-ink-secondary"
                              }`}
                            >
                              {record.agency.is_active ? "LISTED" : "PAUSED"}
                            </span>
                          </div>
                          <p className="flex items-center gap-1.5 text-ink-secondary">
                            <span>{record.agency.destination_name}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-amber-800 dark:text-amber-300">
                              <Star
                                className="h-3 w-3 fill-amber-500 text-amber-600 dark:text-amber-300"
                                aria-hidden="true"
                              />
                              {record.agency.rating}
                            </span>
                          </p>
                          <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                            {record.agency.packages_count} pkg · {record.agency.active_bookings}{" "}
                            bookings · {record.agency.total_travelers} travelers
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-ink-secondary">
                          <span className="font-mono tabular-nums">
                            <strong className="font-semibold text-ink">
                              {record.bookings_count}
                            </strong>{" "}
                            {record.bookings_count === 1 ? "trip booked" : "trips booked"}
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                            Joined {formatRelativeTime(record.date_joined)}
                          </span>
                        </div>
                      )}
                    </div>

                    {renderActions(record, isSelf, true)}
                  </div>
                );
              })}
            </div>

            {/* Desktop Operational Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle text-xs font-semibold text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Presence &amp; Status</th>
                    <th className="px-4 py-3">Agency / Usage Details</th>
                    <th className="px-4 py-3 text-right">Access Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((record) => {
                    const isSelf = record.id === currentUser?.id;

                    return (
                      <tr
                        key={record.id}
                        className={
                          record.is_active
                            ? "transition-colors duration-150 hover:bg-subtle"
                            : "bg-red-50/40 dark:bg-[#2B1A19]/40"
                        }
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-ink">{record.full_name}</p>
                            {isSelf && (
                              <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-canvas">
                                YOU
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-ink-secondary">{record.email}</p>
                          {record.phone && (
                            <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                              {record.phone}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${roleBadgeClass(
                              record.role
                            )}`}
                          >
                            {record.role}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          {renderPresenceBadge(record)}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          {record.agency ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-ink">{record.agency.name}</span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    record.agency.is_active
                                      ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-[#182922] dark:text-emerald-300"
                                      : "border border-line bg-subtle text-ink-secondary"
                                  }`}
                                >
                                  {record.agency.is_active ? "LISTED" : "PAUSED"}
                                </span>
                              </div>
                              <p className="flex items-center gap-1.5 text-ink-secondary">
                                <span>{record.agency.destination_name}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-amber-800 dark:text-amber-300">
                                  <Star
                                    className="h-3 w-3 fill-amber-500 text-amber-600 dark:text-amber-300"
                                    aria-hidden="true"
                                  />
                                  {record.agency.rating}
                                </span>
                              </p>
                              <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                                {record.agency.packages_count} pkg · {record.agency.active_bookings}{" "}
                                bookings · {record.agency.total_travelers} travelers
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-0.5 text-ink-secondary">
                              <p className="font-mono text-xs tabular-nums">
                                <strong className="font-semibold text-ink">
                                  {record.bookings_count}
                                </strong>{" "}
                                {record.bookings_count === 1 ? "trip booked" : "trips booked"}
                              </p>
                              <p className="font-mono text-[11px] tabular-nums text-ink-muted">
                                Joined {formatRelativeTime(record.date_joined)}
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          {renderActions(record, isSelf, false)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Role Promotion / Demotion Confirmation Modal */}
      {roleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
          onClick={() => setRoleTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-modal-title"
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border border-line bg-card p-5 shadow-lg sm:max-w-md sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="role-modal-title" className="text-base font-semibold text-ink">
                {roleTarget.nextRole === "ADMIN" ? "Grant Admin Privileges?" : "Remove Admin Role?"}
              </h3>
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                aria-label="Close modal"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
              You are changing <strong className="text-ink">{roleTarget.record.full_name}</strong> (
              <code className="font-mono text-ink">{roleTarget.record.email}</code>) from{" "}
              <strong className="text-ink">{roleTarget.record.role}</strong> to{" "}
              <strong className="text-ink">{roleTarget.nextRole}</strong>. Their active session will
              be revoked immediately so they sign back in with updated permissions.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRoleTarget(null)}
                className="min-h-11 rounded-lg border border-control bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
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
                className="min-h-11 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60 sm:min-h-10"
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
          onClick={() => setPasswordTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-password-modal-title"
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-xl border border-line bg-card p-5 shadow-lg sm:max-w-md sm:rounded-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div className="min-w-0">
                <h3 id="reset-password-modal-title" className="text-base font-semibold text-ink">
                  Reset Account Password
                </h3>
                <p className="mt-0.5 truncate font-mono text-xs text-ink-muted">
                  {passwordTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                aria-label="Close modal"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-reset-password"
                    className="text-xs font-semibold text-ink-secondary"
                  >
                    New Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateStrongPassword());
                      setCopiedPwd(false);
                    }}
                    className="text-xs font-semibold text-accent-link hover:underline"
                  >
                    Generate Strong Password
                  </button>
                </div>

                <div className="mt-1.5 flex gap-2">
                  <input
                    id="admin-reset-password"
                    type="text"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="min-h-11 min-w-0 flex-1 rounded-lg border border-control bg-input px-3 py-2 font-mono text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 focus:border-accent focus:outline-none sm:min-h-10"
                  />
                  <button
                    type="button"
                    disabled={!newPassword}
                    onClick={handleCopyPassword}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-control bg-card px-3 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-40 sm:min-h-10"
                  >
                    {copiedPwd ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
                          aria-hidden="true"
                        />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-ink-muted">
                  Saving immediately signs out {passwordTarget.full_name} from all active devices.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="min-h-11 rounded-lg border border-control bg-card px-4 py-2 text-xs font-semibold text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending || newPassword.length < 8}
                  className="min-h-11 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60 sm:min-h-10"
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
