import { consumeTokenFragment } from "./authRoute";

export function takeAccountTokenFromCurrentUrl(): string | null {
  const { hash, pathname, search } = window.location;
  return consumeTokenFragment(hash, `${pathname}${search}`, (url) => {
    window.history.replaceState(null, "", url);
  });
}
