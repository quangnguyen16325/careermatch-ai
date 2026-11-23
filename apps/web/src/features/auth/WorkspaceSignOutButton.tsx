import { useState } from "react";
import { LogOut, LoaderCircle } from "lucide-react";
import { endWorkspaceSession } from "./sessionLifecycle";
import type { SignInWorkspace } from "./signInFlow";

type WorkspaceSignOutButtonProps = { workspace: SignInWorkspace };

function WorkspaceSignOutButton({ workspace }: WorkspaceSignOutButtonProps) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function signOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    const serverConfirmed = await endWorkspaceSession();
    const query = new URLSearchParams({ workspace });
    if (!serverConfirmed) query.set("signout", "unconfirmed");
    window.location.replace(`/sign-in.html?${query.toString()}`);
  }

  return (
    <button
      className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-60"
      disabled={isSigningOut}
      onClick={() => void signOut()}
      type="button"
    >
      {isSigningOut ? <LoaderCircle aria-hidden="true" className="animate-spin" size={16} /> : <LogOut aria-hidden="true" size={16} />}
      {isSigningOut ? "Signing out..." : "Sign out"}
    </button>
  );
}

export { WorkspaceSignOutButton };
