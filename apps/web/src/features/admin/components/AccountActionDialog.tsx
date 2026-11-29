import { useUiCopy } from "../../../shared/i18n/uiCopy";
import { useRef, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { Modal } from "../../../components/ui/Modal";
import { AdminUsersApiError } from "../admin-users/adminUsersApi";
import {
  canPerformAccountAction,
  getAccountOperationErrorMessage,
  normalizeAccountOperationError,
  validateAccountActionReason,
} from "../accounts/accountManagement";
import type { AccountAction, AccountOperationResult } from "../accounts/types";
import type { AdminUser } from "../types";

type AccountActionDialogProps = {
  action: AccountAction;
  user: AdminUser;
  onCancel: () => void;
  onRefresh?: () => Promise<void>;
  onConfirm: (reason: string) => void | AccountOperationResult | Promise<void | AccountOperationResult>;
};

function AccountActionDialog({ action, onCancel, onConfirm, onRefresh, user }: AccountActionDialogProps) {
  const ui = useUiCopy();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitInFlight = useRef(false);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const actionLabel = action === "lock" ? "Lock" : "Unlock";

  async function confirm() {
    if (submitInFlight.current || submitting) return;
    if (!canPerformAccountAction(user.status, action)) {
      setError(`This account is already ${user.status.toLowerCase()}. Refresh the list before trying again.`);
      return;
    }

    const validation = validateAccountActionReason(reason);
    if (!validation.valid) {
      setError("Enter a reason to continue.");
      return;
    }

    setSubmitting(true);
    submitInFlight.current = true;
    setError("");
    try {
      const result = await onConfirm(validation.value);
      if (result && !result.success) {
        setError(getAccountOperationErrorMessage(result.error.kind));
        submitInFlight.current = false;
        setSubmitting(false);
      }
    } catch (error) {
      if (error instanceof AdminUsersApiError) {
        setError(error.message);
        setOutcomeUnknown(error.outcomeUnknown);
      } else {
        setError(getAccountOperationErrorMessage(normalizeAccountOperationError(error).kind));
      }
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  async function refreshBeforeRetry() {
    if (!onRefresh || refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } catch {
      setError("Could not refresh the account. Keep this dialog open and try refresh again.");
      setRefreshing(false);
    }
  }

  return (
    <Modal
      aria-labelledby="account-action-title"
      aria-modal="true"
      aria-describedby="account-action-description"
      aria-busy={submitting}
      className="w-[calc(100%-2rem)] max-h-[92dvh] max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6 [&::backdrop]:bg-slate-950/50"
      onClose={() => { if (!submitting) onCancel(); }}
      role="alertdialog"
    >
      <h2 className="text-lg font-semibold text-slate-950" id="account-action-title">{actionLabel} {ui("account?")}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600" id="account-action-description">
        {actionLabel} {ui("access for")} <span className="font-semibold text-slate-800">{user.name}</span> ({user.email})?
      </p>
      <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        {ui("This change is sent to the account service. Locking an account also revokes its active sessions.")}
      </p>
      <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="account-action-reason">
        {ui("Reason")}<span aria-hidden="true" className="text-rose-600"> *</span>
        <textarea
          aria-describedby={error ? "account-action-error" : "account-action-help"}
          aria-invalid={Boolean(error)}
          className={`mt-1.5 min-h-24 w-full resize-y rounded-xl border px-3.5 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 ${error ? "border-rose-400" : "border-slate-200"}`}
          disabled={submitting}
          id="account-action-reason"
          maxLength={500}
          onChange={(event) => { setReason(event.target.value); setError(""); }}
          placeholder={ui("Add a reason for this account action")}
          value={reason}
        />
        {error ? <span className="mt-1 block text-xs text-rose-700" id="account-action-error" role="alert">{ui(error)}</span> : null}
        <span className="sr-only" id="account-action-help">{ui("A reason is required.")}</span>
      </label>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button className="w-full sm:w-auto" disabled={submitting} onClick={onCancel} variant="secondary">{ui("Cancel")}</Button>
        {outcomeUnknown ? <Button className="w-full sm:w-auto" disabled={refreshing} onClick={() => void refreshBeforeRetry()} variant="secondary">{refreshing ? ui("Refreshing…") : ui("Refresh account status")}</Button> : null}
        <Button aria-busy={submitting} className="w-full sm:w-auto" disabled={submitting || outcomeUnknown} onClick={() => void confirm()} variant={action === "lock" ? "danger" : "primary"}>
          {submitting ? ui("Applying…") : outcomeUnknown ? ui("Refresh before retry") : ui("{0} account", actionLabel)}
        </Button>
      </div>
    </Modal>
  );
}

export { AccountActionDialog };
