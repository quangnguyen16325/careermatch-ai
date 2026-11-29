import { useUiCopy } from "../../shared/i18n/uiCopy";
import { useState } from "react";
import { CircleNotch, SignOut } from "@phosphor-icons/react";
import { useI18n } from "../../shared/i18n";
import { endWorkspaceSession } from "./sessionLifecycle";
import type { SignInWorkspace } from "./signInFlow";

type WorkspaceSignOutButtonProps = { workspace: SignInWorkspace };

function WorkspaceSignOutButton({ workspace }: WorkspaceSignOutButtonProps) {
  const ui = useUiCopy();
  const { t } = useI18n();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    const serverConfirmed = await endWorkspaceSession();
    const query = new URLSearchParams({ workspace });
    if (!serverConfirmed) query.set("signout", "unconfirmed");
    window.location.replace(`/sign-in?${query.toString()}`);
  }

  const label = isSigningOut ? t("common.signingOut") : t("common.signOut");

  return (
    <button
      aria-label={label}
      className="cm-btn cm-btn-secondary min-h-9.5 rounded-full px-2.5 py-1.5 text-[0.8125rem] sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      disabled={isSigningOut}
      onClick={() => void signOut()}
      type="button"
    >
      {isSigningOut ? (
        <CircleNotch
          aria-hidden="true"
          className="animate-spin"
          size={16}
          weight="bold"
        />
      ) : (
        <SignOut aria-hidden="true" size={16} weight="duotone" />
      )}
      <span className="hidden sm:inline">{ui(label)}</span>
    </button>
  );
}

export { WorkspaceSignOutButton };
