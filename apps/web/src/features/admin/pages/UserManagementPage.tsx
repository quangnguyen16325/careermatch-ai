import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { Modal } from "../../../components/ui/Modal";
import { useCallback, useEffect, useState } from "react";
import { MapPin, RotateCcw, Search, Users } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { PageHeader } from "../../../components/ui/PageHeader";
import { StatusBadge, type StatusTone } from "../../../components/ui/StatusBadge";
import { AccountActionDialog } from "../components/AccountActionDialog";
import { canPerformAdminAccountAction } from "../accounts/accountManagement";
import type { AccountAction } from "../accounts/types";
import type { AccountStatus, AdminRole, AdminUser } from "../types";
import { getAdminUserDetails, getAdminUsers, AdminUsersApiError, updateAdminUserStatus } from "../admin-users/adminUsersApi";
import type { AdminUserDetails } from "../admin-users/types";
import { mapAdminUserRecord } from "../admin-users/mapping";
import { toAdminUsersQuery } from "../admin-users/query";

function UserManagementPage() {
  const ui = useUiCopy();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<AdminRole | "All roles">("All roles");
  const [status, setStatus] = useState<AccountStatus | "All statuses">("All statuses");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [actionUser, setActionUser] = useState<AdminUser | null>(null);
  const [action, setAction] = useState<AccountAction | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const filtered = users;
  const hasFilters = Boolean(query.trim()) || role !== "All roles" || status !== "All statuses";

  const loadUsers = useCallback(async (isInitialLoad = false, signal?: AbortSignal) => {
    if (!isInitialLoad) setLoading(true);
    setLoadError("");
    setRefreshError("");
    try {
      const result = await getAdminUsers(toAdminUsersQuery({ page, limit: 20, role, status, search: query }), signal);
      if (signal?.aborted) return;
      setUsers(result.items.map(mapAdminUserRecord));
      setTotal(result.total);
      setTotalPages(result.totalPages);
    } catch (error) {
      if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) return;
      setLoadError(error instanceof AdminUsersApiError ? error.message : "Could not load accounts. Try again.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [page, query, role, status]);

  // Query changes synchronize the server-backed list with the selected filters.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => void loadUsers(true, controller.signal), query.trim() ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadUsers, query]);

  function resetFilters() {
    setQuery("");
    setRole("All roles");
    setStatus("All statuses");
    setPage(1);
    setAnnouncement(`Filters cleared. Showing all ${total} ${total === 1 ? "account" : "accounts"}.`);
  }

  async function changeStatus(user: AdminUser, selectedAction: AccountAction, reason: string): Promise<void> {
    const currentUser = users.find((account) => account.id === user.id);
    if (!currentUser || !canPerformAdminAccountAction(currentUser.role, currentUser.status, selectedAction)) {
      throw new Error("The account status changed before the action could be applied.");
    }
    const nextStatus: AccountStatus = selectedAction === "lock" ? "Suspended" : "Active";
    const result = await updateAdminUserStatus(currentUser.id, {
      status: nextStatus === "Suspended" ? "SUSPENDED" : "ACTIVE",
      reason,
    });
    const confirmedStatus: AccountStatus = result.status === "SUSPENDED" ? "Suspended" : "Active";
    setUsers((current) => current.map((account) => account.id === result.id ? { ...account, status: confirmedStatus } : account));
    setActionUser(null);
    setAction(null);
    setSelectedUser(null);
    setAnnouncement(`${user.name}'s account was ${selectedAction === "lock" ? "locked" : "unlocked"} successfully.`);
    try {
      const refreshed = await getAdminUsers(toAdminUsersQuery({ page, limit: 20, role, status, search: query }));
      setUsers(refreshed.items.map(mapAdminUserRecord));
      setTotal(refreshed.total);
      setTotalPages(refreshed.totalPages);
      setPage((current) => Math.min(current, refreshed.totalPages));
    } catch {
      setRefreshError("The status change was saved, but the list could not be refreshed. Retry refresh; do not resubmit the change.");
    }
  }

  async function refreshAfterUnknownMutation() {
    const refreshed = await getAdminUsers(toAdminUsersQuery({ page, limit: 20, role, status, search: query }));
    setUsers(refreshed.items.map(mapAdminUserRecord));
    setTotal(refreshed.total);
    setTotalPages(refreshed.totalPages);
    setPage((current) => Math.min(current, refreshed.totalPages));
    setActionUser(null);
    setAction(null);
    setAnnouncement("Account data refreshed. Review the current status before taking another action.");
    setRefreshError("");
  }

  return (
    <div className="space-y-6">
      <PageHeader description={ui("Search accounts, review access, and keep platform membership in good standing.")} eyebrow="Platform access" title={ui("User management")} />
      <Card as="div" padding="sm" className="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem_12rem_auto]">
        <label className="relative block min-w-0 md:col-span-2 xl:col-span-1">
          <span className="sr-only">{ui("Search by name or email")}</span>
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input aria-label={ui("Search accounts by name or email")} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => { setQuery(event.target.value); setPage(1); setAnnouncement(""); }} placeholder={ui("Search name or email")} type="search" value={query} />
        </label>
        <label className="block">
          <span className="sr-only">{ui("Filter by role")}</span>
          <select aria-label={ui("Filter accounts by role")} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => { setRole(event.target.value as AdminRole | "All roles"); setPage(1); setAnnouncement(""); }} value={role}>
            {(["All roles", "Student", "Employer", "Admin"] as const).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="sr-only">{ui("Filter by account status")}</span>
          <select aria-label={ui("Filter accounts by status")} className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" onChange={(event) => { setStatus(event.target.value as AccountStatus | "All statuses"); setPage(1); setAnnouncement(""); }} value={status}>
            {(["All statuses", "Active", "Pending", "Suspended"] as const).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <div className="flex justify-end md:col-span-2 xl:col-span-1">
          <Button aria-label={ui("Reset account search and filters")} className="w-full md:w-auto" icon={<RotateCcw aria-hidden="true" size={16} />} onClick={resetFilters} variant="secondary">
            {ui("Reset filters")}
          </Button>
        </div>
      </Card>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-950">{ui("Accounts")}</h2>
          <p aria-live="polite" className="mt-1 text-sm text-slate-500">{ui("Showing")} {filtered.length} {ui("of")} {total} {total === 1 ? ui("account") : ui("accounts")}</p>
        </div>
      </div>
      {announcement ? <p aria-live="polite" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{announcement}</p> : null}
      {refreshError ? <p aria-live="assertive" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">{ui(refreshError)} <Button className="ml-2" onClick={() => void loadUsers()} size="sm" variant="secondary">{ui("Retry list refresh")}</Button></p> : null}
      {loading ? <Card role="status">{ui("Loading accounts…")}</Card> : null}
      {!loading && loadError ? <Card role="alert" className="flex flex-col gap-3"><p>{ui(loadError)}</p><Button className="self-start" onClick={() => void loadUsers()} variant="secondary">{ui("Retry")}</Button></Card> : null}
      {!loading && !loadError && filtered.length ? (
        <div className="grid gap-3">
          {filtered.map((user) => <UserRow key={user.id} onAction={() => { if (user.status === "Active" && user.role === "Admin") { setAnnouncement("Administrator accounts cannot be locked."); return; } if (user.status === "Active") { setAction("lock"); setActionUser(user); } else if (user.status === "Suspended") { setAction("unlock"); setActionUser(user); } }} onSelect={() => setSelectedUser(user)} user={user} />)}
        </div>
      ) : !loading && !loadError ? (
        <Card className="py-12 text-center">
          <Users className="mx-auto size-10 text-slate-400" aria-hidden="true" />
          <h3 className="mt-4 text-lg font-semibold text-slate-950">{total ? ui("No matching accounts") : ui("No accounts available")}</h3>
          <p className="mt-2 text-sm text-slate-600">{total ? ui("Try changing the search text or account filters.") : ui("There are no accounts to display.")}</p>
          {total > 0 && hasFilters ? <Button className="mt-4" onClick={resetFilters} variant="secondary">{ui("Reset filters")}</Button> : null}
        </Card>
      ) : null}
      {!loading && !loadError && totalPages > 1 ? (
        <nav aria-label={ui("Account pages")} className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-600">{ui("Page")} {page} {ui("of")} {totalPages}</p>
          <div className="flex gap-2">
            <Button disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} variant="secondary">{ui("Previous")}</Button>
            <Button disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} variant="secondary">{ui("Next")}</Button>
          </div>
        </nav>
      ) : null}
      {selectedUser ? <UserDetailsDialog key={selectedUser.id} onClose={() => setSelectedUser(null)} user={selectedUser} /> : null}
      {actionUser && action ? (
        <AccountActionDialog
          action={action}
          onCancel={() => { setActionUser(null); setAction(null); }}
          onConfirm={(reason) => changeStatus(actionUser, action, reason)}
          onRefresh={refreshAfterUnknownMutation}
          user={actionUser}
        />
      ) : null}
    </div>
  );
}

function UserRow({ user, onAction, onSelect }: { user: AdminUser; onAction: () => void; onSelect: () => void }) {
  const ui = useUiCopy();
  const tone: StatusTone = user.status === "Active" ? "success" : user.status === "Pending" ? "warning" : "danger";
  return (
    <Card as="article" padding="md" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-slate-100 text-sm font-semibold text-slate-700">{initials(user.name)}</span>
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-950">{user.name}</h3>
          <p className="mt-1 truncate text-sm text-slate-600">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <StatusBadge tone={user.role === "Employer" ? "info" : user.role === "Admin" ? "neutral" : "success"}>{user.role}</StatusBadge>
            <StatusBadge tone={tone}>{user.status}</StatusBadge>
            <span>{ui("Joined")} {formatDate(user.registeredAt)}</span>
            <span className="inline-flex items-center gap-1"><MapPin aria-hidden="true" size={13} />{user.location}</span>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <Button className="min-h-11 flex-1 sm:flex-none" onClick={onSelect} size="sm" variant="secondary">{ui("View details")}</Button>
        <Button aria-label={user.status === "Pending" ? ui("No lock action available for pending account {0}", user.name) : user.status === "Active" && user.role === "Admin" ? ui("Administrator account {0} cannot be locked", user.name) : ui("{0} account {1}", user.status === "Active" ? "Lock" : "Unlock", user.name)} className="min-h-11 flex-1 sm:flex-none" disabled={user.status === "Pending" || (user.role === "Admin" && user.status === "Active")} onClick={onAction} size="sm" variant={user.status === "Active" ? "danger" : "secondary"}>
          {user.status === "Active" && user.role === "Admin" ? ui("Protected") : user.status === "Active" ? ui("Lock") : user.status === "Suspended" ? ui("Unlock") : ui("Pending")}
        </Button>
      </div>
    </Card>
  );
}

function UserDetailsDialog({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const ui = useUiCopy();
  const [details, setDetails] = useState<AdminUserDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetails = useCallback(async (signal?: AbortSignal, isInitialLoad = false) => {
    if (!isInitialLoad) {
      setLoading(true);
      setError("");
    }
    try {
      const result = await getAdminUserDetails(user.id, signal);
      if (!signal?.aborted) setDetails(result);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError(cause instanceof AdminUsersApiError ? cause.message : "Could not load account details. Try again.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [user.id]);

  // Load the selected account's latest profile and audit information.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => {
    const controller = new AbortController();
    void loadDetails(controller.signal, true);
    return () => controller.abort();
  }, [loadDetails]);

  const profile = details?.role === "STUDENT" ? details.student : details?.employer;
  const profileRecord = profile && typeof profile === "object" ? profile : null;
  const company = profileRecord?.company && typeof profileRecord.company === "object"
    ? profileRecord.company as Record<string, unknown>
    : null;
  const displayName = profileRecord && typeof profileRecord.fullName === "string" ? profileRecord.fullName : user.name;
  const detailLocation = profileRecord && typeof profileRecord.location === "string" ? profileRecord.location : user.location;
  const headline = profileRecord && typeof profileRecord.headline === "string" ? profileRecord.headline : null;
  const position = profileRecord && typeof profileRecord.position === "string" ? profileRecord.position : null;
  const companyName = company && typeof company.name === "string" ? company.name : null;
  const detailStatus: AccountStatus = details?.status === "ACTIVE"
    ? "Active"
    : details?.status === "SUSPENDED" ? "Suspended" : details?.status === "PENDING_VERIFICATION" ? "Pending" : user.status;
  const detailRole: AdminRole = details?.role === "STUDENT"
    ? "Student"
    : details?.role === "EMPLOYER" ? "Employer" : details?.role === "ADMIN" ? "Admin" : user.role;
  const tone: StatusTone = detailStatus === "Active" ? "success" : detailStatus === "Pending" ? "warning" : "danger";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 sm:items-center sm:p-4" onClick={onClose}>
      <Modal onClose={onClose} aria-labelledby="user-detail-title" aria-modal="true" className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()} role="dialog">
        <span className="grid size-14 place-items-center rounded-2xl bg-slate-100 text-lg font-semibold text-slate-700">{initials(displayName)}</span>
        <h2 className="mt-4 text-xl font-semibold text-slate-950" id="user-detail-title">{displayName}</h2>
        <p className="mt-1 text-sm text-slate-600">{details?.email ?? user.email}</p>
        <dl className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-slate-50 p-4 text-sm">
          <div><dt className="text-xs text-slate-500">{ui("Role")}</dt><dd className="mt-1 font-medium text-slate-800">{detailRole}</dd></div>
          <div><dt className="text-xs text-slate-500">{ui("Account status")}</dt><dd className="mt-1"><StatusBadge tone={tone}>{detailStatus}</StatusBadge></dd></div>
          <div><dt className="text-xs text-slate-500">{ui("Registered")}</dt><dd className="mt-1 font-medium text-slate-800">{formatDate(user.registeredAt)}</dd></div>
          <div><dt className="text-xs text-slate-500">{ui("Location")}</dt><dd className="mt-1 font-medium text-slate-800">{detailLocation}</dd></div>
          {headline ? <div className="col-span-2"><dt className="text-xs text-slate-500">{ui("Headline")}</dt><dd className="mt-1 font-medium text-slate-800">{headline}</dd></div> : null}
          {position ? <div><dt className="text-xs text-slate-500">{ui("Position")}</dt><dd className="mt-1 font-medium text-slate-800">{position}</dd></div> : null}
          {companyName ? <div><dt className="text-xs text-slate-500">{ui("Company")}</dt><dd className="mt-1 font-medium text-slate-800">{companyName}</dd></div> : null}
        </dl>
        {loading ? <p className="mt-4 text-sm text-slate-600" role="status">{ui("Loading account details…")}</p> : null}
        {!loading && error ? <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert"><p>{ui(error)}</p><Button className="mt-3" onClick={() => void loadDetails()} variant="secondary">{ui("Retry details")}</Button></div> : null}
        {!loading && !error && details?.auditLogs.length ? (
          <section aria-labelledby="user-audit-title" className="mt-5">
            <h3 className="font-semibold text-slate-900" id="user-audit-title">{ui("Recent account activity")}</h3>
            <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {details.auditLogs.map((entry) => <li className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm" key={entry.id}><span>{entry.action.replaceAll("_", " ")}</span><time className="text-slate-500" dateTime={entry.createdAt}>{formatTimestamp(entry.createdAt)}</time></li>)}
            </ul>
          </section>
        ) : null}
        <Button className="mt-5 w-full" onClick={onClose} variant="secondary">{ui("Close details")}</Button>
      </Modal>
    </div>
  );
}

function initials(value: string) { return value.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase(); }
function formatDate(value: string) { return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`)); }
function formatTimestamp(value: string) { return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value)); }

export { UserManagementPage };
