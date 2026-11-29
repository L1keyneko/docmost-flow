import { userAtom } from "@/features/user/atoms/current-user-atom.ts";
import { useAtom } from "jotai";
import { useMemo } from "react";

/**
 * Whether the user asked to hide entry points that only work with a paid
 * license. This is a personal display preference: it never changes what the
 * server allows, it only stops showing buttons that lead to a dead end on a
 * build without enterprise modules.
 */
export function useHidePaidFeatures(): boolean {
  const [user] = useAtom(userAtom);

  return useMemo(
    () => user?.settings?.preferences?.hidePaidFeatures !== false,
    [user?.settings?.preferences?.hidePaidFeatures],
  );
}
