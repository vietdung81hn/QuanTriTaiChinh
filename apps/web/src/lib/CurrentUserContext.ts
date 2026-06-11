import { createContext, useContext } from "react";

import type { CurrentUser } from "./api";

export const CurrentUserContext = createContext<CurrentUser | null>(null);

export function useCurrentUser(): CurrentUser | null {
  return useContext(CurrentUserContext);
}

/** True when the current user is an internal admin or holds the given permission. */
export function useCan(permission: string): boolean {
  const user = useCurrentUser();
  return !!user && (user.is_internal_admin || user.permissions.includes(permission));
}
