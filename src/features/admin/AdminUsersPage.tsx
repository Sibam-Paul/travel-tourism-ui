import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  Copy,
  MoreHorizontal,
  RefreshCw,
  Search,
  Star,
  X,
} from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Portal } from "@/components/Portal";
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
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const [passwordTarget, setPasswordTarget] = useState<AdminUserRecord | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [copiedPwd, setCopiedPwd] = useState(false);

  const [roleTarget, setRoleTarget] = useState<{
    record: AdminUserRecord;
    nextRole: UserRole;
  } | null>(null);

  useEffect(() => {
    if (!roleTarget && !passwordTarget && !openMenuKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRoleTarget(null);
        setPasswordTarget(null);
        setOpenMenuKey(null);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (
        openMenuKey &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuKey(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [roleTarget, passwordTarget, openMenuKey]);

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
      setOpenMenuKey(null);
      setBanner({ type: "ok", text: res.detail });
      invalidateUserQueries();
    },
    onError: (err) => {
      setOpenMenuKey(null);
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

  const roleLabel = (role: UserRole) =>
    role === "ADMIN" ? "Admin" : role === "AGENCY" ? "Agency" : "Tourist";

  const roleBadgeClass = (role: UserRole) => {
    if (role === "ADMIN") {
      return "border border-amber-700/20 bg-amber-50/75 text-amber-900 dark:border-amber-400/20 dark:bg-[#2A2316] dark:text-amber-300";
    }
    if (role === "AGENCY") {
      return "border border-sky-700/20 bg-sky-50/75 text-sky-800 dark:border-sky-400/20 dark:bg-[#172530] dark:text-sky-300";
    }
    return "border border-line bg-subtle text-ink-secondary";
  };

  const renderPresenceBadge = (record: AdminUserRecord) => {
    if (!record.is_active) {
      return (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-red-700/20 bg-red-50/75 px-2 py-0.5 text-xs font-medium text-red-800 dark:border-red-400/20 dark:bg-[#291B1A] dark:text-red-300">
            <span className="h-1.5 w-1.5 rounded-full bg-red-700 dark:bg-red-300" aria-hidden="true" />
            Revoked
          </span>
          <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
            Suspended {formatRelativeTime(record.revoked_at)}
          </p>
        </div>
      );
    }

    if (record.is_online) {
      return (
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-700/20 bg-emerald-50/75 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:border-emerald-400/20 dark:bg-[#192821] dark:text-emerald-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-700 dark:bg-emerald-300"
              aria-hidden="true"
            />
            Online Now
          </span>
          <p className="mt-1 font-mono text-xs tabular-nums text-ink-secondary">
            Seen {formatRelativeTime(record.last_seen_at)}
          </p>
        </div>
      );
    }

    return (
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-0.5 text-xs font-medium text-ink-secondary">
          <span className="h-1.5 w-1.5 rounded-full bg-ink-muted" aria-hidden="true" />
          Offline
        </span>
        <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
          Seen {formatRelativeTime(record.last_seen_at || record.last_login)}
        </p>
      </div>
    );
  };

  const renderRowControls = (
    record: AdminUserRecord,
    isSelf: boolean,
    idx: number,
    scope: "mobile" | "desktop"
  ) => {
    const key = `${scope}-${record.id}`;
    const isOpen = openMenuKey === key;
    const openUpward = idx >= users.length - 2 && users.length > 2;

    return (
      <div
        className={`flex items-center gap-1.5 ${
          scope === "mobile" ? "justify-end" : "justify-end"
        }`}
      >
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setOpenMenuKey(null);
            setPasswordTarget(record);
            setNewPassword("");
            setCopiedPwd(false);
          }}
          className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink disabled:opacity-50"
        >
          Password
        </button>

        {!isSelf && (
          <div
            ref={isOpen ? menuContainerRef : undefined}
            className="relative inline-block text-left"
          >
            <button
              type="button"
              disabled={busy}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              aria-label={`Manage actions for ${record.full_name}`}
              onClick={() => setOpenMenuKey((prev) => (prev === key ? null : key))}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-card text-ink-secondary transition-colors duration-150 hover:border-control hover:bg-subtle hover:text-ink disabled:opacity-50"
            >
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>

            {isOpen && (
              <div
                role="menu"
                aria-label={`Actions for ${record.full_name}`}
                className={`absolute right-0 z-30 w-44 rounded-xl border border-line bg-card p-1.5 shadow-[0_12px_28px_rgba(0,0,0,0.1)] dark:shadow-[0_16px_32px_rgba(0,0,0,0.5)] ${
                  openUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
                }`}
              >
                {record.role !== "ADMIN" ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuKey(null);
                      setRoleTarget({ record, nextRole: "ADMIN" });
                    }}
                    className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                  >
                    Make admin
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenuKey(null);
                      setRoleTarget({
                        record,
                        nextRole: record.agency ? "AGENCY" : "TOURIST",
                      });
                    }}
                    className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle"
                  >
                    Demote role
                  </button>
                )}

                {record.is_active && record.is_online && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      revokeMutation.mutate({ userId: record.id, mode: "FORCE_LOGOUT" })
                    }
                    className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink"
                  >
                    Force logout
                  </button>
                )}

                {record.is_active ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => revokeMutation.mutate({ userId: record.id, mode: "SUSPEND" })}
                    className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium text-red-700 transition-colors duration-150 hover:bg-red-50/75 dark:text-red-300 dark:hover:bg-[#291B1A]"
                  >
                    Revoke access
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => revokeMutation.mutate({ userId: record.id, mode: "RESTORE" })}
                    className="flex min-h-9 w-full items-center rounded-lg px-2.5 text-left text-xs font-medium text-emerald-700 transition-colors duration-150 hover:bg-emerald-50/75 dark:text-emerald-300 dark:hover:bg-[#192821]"
                  >
                    Restore access
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="animate-editorial-enter space-y-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-normal tracking-tight text-ink sm:text-4xl">
            Users &amp; Directory
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Account presence, role assignments, session revocation, and password resets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 self-start rounded-lg border border-control bg-card px-3.5 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-ink-muted ${isFetching ? "animate-spin" : ""}`}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <span>Refresh status</span>
        </button>
      </header>

      {/* Unified Metrics Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Online now</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-emerald-800 dark:text-emerald-300">
            {summary?.online_now ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Active within 15m</p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Agencies online</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {summary?.online_agencies ?? 0}
            <span className="ml-1 text-xs font-normal text-ink-muted">
              / {summary?.total_agencies ?? 0}
            </span>
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-secondary">
            {summary?.active_agencies ?? 0} active
          </p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Tourists online</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {summary?.online_tourists ?? 0}
            <span className="ml-1 text-xs font-normal text-ink-muted">
              / {summary?.total_tourists ?? 0}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Registered accounts</p>
        </div>

        <div className="bg-card p-4 sm:p-5">
          <p className="text-xs text-ink-muted">Admins</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-ink">
            {summary?.total_admins ?? 0}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-secondary">
            {summary?.online_admins ?? 0} online
          </p>
        </div>

        <div className="col-span-2 bg-card p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
          <p className="text-xs text-ink-muted">Revoked</p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-red-800 dark:text-red-300">
            {summary?.revoked_accounts ?? 0}
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">Suspended accounts</p>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "err" ? "alert" : "status"}
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === "ok"
              ? "border-emerald-700/25 bg-emerald-50/80 text-emerald-800 dark:border-emerald-400/25 dark:bg-[#192821] dark:text-emerald-300"
              : "border-red-700/25 bg-red-50/80 text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
          }`}
        >
          <span className="flex items-center gap-2">
            {banner.type === "ok" && (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300"
                strokeWidth={1.5}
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
            <X className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Filter Tabs & Search */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter user directory"
          className="flex w-full gap-1 overflow-x-auto rounded-lg border border-line bg-well p-1 sm:inline-flex sm:w-auto"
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
              className={`min-h-9 shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                tab === key
                  ? "bg-elevated text-ink ring-1 ring-line"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {label}{" "}
              <span className="ml-1 font-mono tabular-nums text-ink-muted">{count}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <label htmlFor="admin-users-search" className="sr-only">
            Search accounts
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id="admin-users-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, agency"
            className="min-h-10 w-full rounded-lg border border-line bg-input py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted transition-colors duration-150 hover:border-control focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-700/25 bg-red-50/80 p-4 text-sm text-red-800 dark:border-red-400/25 dark:bg-[#291B1A] dark:text-red-300"
        >
          {extractApiError(error, "Could not load user directory.")}
        </div>
      )}

      {/* Directory Ledger */}
      <div className="rounded-2xl border border-line bg-card">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-subtle" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-sm text-ink-secondary">
            No accounts match this filter.
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Stack */}
            <div className="divide-y divide-line lg:hidden">
              {users.map((record, idx) => {
                const isSelf = record.id === currentUser?.id;
                return (
                  <div
                    key={record.id}
                    className={`space-y-3 p-4 ${
                      record.is_active ? "" : "bg-red-50/40 dark:bg-[#291B1A]/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-medium text-ink">
                            {record.full_name}
                          </p>
                          {isSelf && (
                            <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
                              You
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${roleBadgeClass(
                              record.role
                            )}`}
                          >
                            {roleLabel(record.role)}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-xs text-ink-secondary">
                          {record.email}
                        </p>
                        {record.phone && (
                          <p className="font-mono text-xs tabular-nums text-ink-muted">
                            {record.phone}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">{renderPresenceBadge(record)}</div>
                    </div>

                    <div className="rounded-lg bg-subtle px-3.5 py-2.5 text-xs">
                      {record.agency ? (
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-ink">{record.agency.name}</span>
                            <span className="font-mono text-[11px] text-ink-muted">
                              {record.agency.is_active ? "Listed" : "Paused"}
                            </span>
                          </div>
                          <p className="flex items-center gap-1.5 text-ink-secondary">
                            <span>{record.agency.destination_name}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                              <Star
                                className="h-3 w-3 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300"
                                strokeWidth={1.5}
                                aria-hidden="true"
                              />
                              {record.agency.rating}
                            </span>
                          </p>
                          <p className="font-mono text-xs tabular-nums text-ink-muted">
                            {record.agency.packages_count} pkg · {record.agency.active_bookings}{" "}
                            bookings · {record.agency.total_travelers} travelers
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-ink-secondary">
                          <span className="font-mono tabular-nums">
                            {record.bookings_count}{" "}
                            {record.bookings_count === 1 ? "trip" : "trips"}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-ink-muted">
                            Joined {formatRelativeTime(record.date_joined)}
                          </span>
                        </div>
                      )}
                    </div>

                    {renderRowControls(record, isSelf, idx, "mobile")}
                  </div>
                );
              })}
            </div>

            {/* Desktop Operational Table */}
            <div className="hidden lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle/60 text-xs font-medium text-ink-secondary">
                  <tr>
                    <th className="px-5 py-3">Account</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Presence</th>
                    <th className="px-4 py-3">Agency / activity</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {users.map((record, idx) => {
                    const isSelf = record.id === currentUser?.id;

                    return (
                      <tr
                        key={record.id}
                        className={
                          record.is_active
                            ? "transition-colors duration-150 hover:bg-subtle/60"
                            : "bg-red-50/40 dark:bg-[#291B1A]/40"
                        }
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-ink">{record.full_name}</p>
                            {isSelf && (
                              <span className="rounded bg-subtle px-1.5 py-0.5 font-mono text-[11px] font-medium text-ink-secondary">
                                You
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-ink-secondary">{record.email}</p>
                          {record.phone && (
                            <p className="font-mono text-xs tabular-nums text-ink-muted">
                              {record.phone}
                            </p>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${roleBadgeClass(
                              record.role
                            )}`}
                          >
                            {roleLabel(record.role)}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          {renderPresenceBadge(record)}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          {record.agency ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-ink">{record.agency.name}</span>
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-medium ${
                                    record.agency.is_active
                                      ? "bg-emerald-50/75 text-emerald-800 dark:bg-[#192821] dark:text-emerald-300"
                                      : "bg-subtle text-ink-muted"
                                  }`}
                                >
                                  {record.agency.is_active ? "Listed" : "Paused"}
                                </span>
                              </div>
                              <p className="flex items-center gap-1.5 text-ink-secondary">
                                <span>{record.agency.destination_name}</span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                                  <Star
                                    className="h-3 w-3 fill-amber-500 text-amber-600 dark:fill-amber-400 dark:text-amber-300"
                                    strokeWidth={1.5}
                                    aria-hidden="true"
                                  />
                                  {record.agency.rating}
                                </span>
                              </p>
                              <p className="font-mono text-xs tabular-nums text-ink-muted">
                                {record.agency.packages_count} pkg · {record.agency.active_bookings}{" "}
                                bookings · {record.agency.total_travelers} travelers
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-0.5 text-ink-secondary">
                              <p className="font-mono text-xs tabular-nums">
                                {record.bookings_count}{" "}
                                {record.bookings_count === 1 ? "trip booked" : "trips booked"}
                              </p>
                              <p className="font-mono text-xs tabular-nums text-ink-muted">
                                Joined {formatRelativeTime(record.date_joined)}
                              </p>
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          {renderRowControls(record, isSelf, idx, "desktop")}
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

      {/* Role Promotion / Demotion Modal */}
      {roleTarget && (
        <Portal>
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
            onClick={() => setRoleTarget(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="role-modal-title"
              className="max-h-[90dvh] w-full overflow-y-auto rounded-t-2xl border border-line bg-card p-6 shadow-xl sm:max-w-md sm:rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="role-modal-title"
                  className="font-display text-xl font-normal tracking-tight text-ink"
                >
                  {roleTarget.nextRole === "ADMIN" ? "Grant admin access" : "Remove admin role"}
                </h3>
                <button
                  type="button"
                  onClick={() => setRoleTarget(null)}
                  aria-label="Close modal"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-subtle hover:text-ink"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-ink-secondary">
                Changing <strong className="font-medium text-ink">{roleTarget.record.full_name}</strong>{" "}
                (<code className="font-mono text-ink">{roleTarget.record.email}</code>) from{" "}
                <strong className="font-medium text-ink">{roleTarget.record.role}</strong> to{" "}
                <strong className="font-medium text-ink">{roleTarget.nextRole}</strong> revokes their
                active session immediately.
              </p>
              <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setRoleTarget(null)}
                  className="min-h-11 rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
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
                  className="min-h-11 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60 sm:min-h-10"
                >
                  {roleMutation.isPending ? "Updating..." : `Confirm ${roleTarget.nextRole}`}
                </button>
              </div>
            </div>
          </div>
        </Portal>
      )}

      {/* Password Reset Modal */}
      {passwordTarget && (
        <Portal>
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]"
            onClick={() => setPasswordTarget(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-password-modal-title"
              className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
                <div className="min-w-0">
                  <h3
                    id="reset-password-modal-title"
                    className="font-display text-xl font-normal tracking-tight text-ink"
                  >
                    Reset password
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
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-reset-password"
                      className="text-xs font-medium text-ink-secondary"
                    >
                      New password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setNewPassword(generateStrongPassword());
                        setCopiedPwd(false);
                      }}
                      className="text-xs font-medium text-accent-link hover:underline"
                    >
                      Generate strong password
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
                      className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-control bg-card px-3 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle disabled:opacity-40 sm:min-h-10"
                    >
                      {copiedPwd ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-300"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-muted">
                    Signs {passwordTarget.full_name} out from active sessions immediately.
                  </p>
                </div>

                <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setPasswordTarget(null)}
                    className="min-h-11 rounded-lg border border-control bg-card px-4 py-2 text-xs font-medium text-ink transition-colors duration-150 hover:bg-subtle sm:min-h-10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetPasswordMutation.isPending || newPassword.length < 8}
                    className="min-h-11 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-hover disabled:opacity-60 sm:min-h-10"
                  >
                    {resetPasswordMutation.isPending ? "Saving..." : "Set password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
