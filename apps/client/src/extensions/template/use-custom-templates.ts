import { useAtom } from "jotai";
import { userAtom } from "@/features/user/atoms/current-user-atom";

/**
 * Whether the current user opted into the custom template implementation.
 *
 * Defaults to true: the community build always ships the custom templates, so
 * users have to explicitly disable them to fall back to the official ones.
 */
export function useCustomTemplates(): boolean {
  const [user] = useAtom(userAtom);
  return user?.settings?.preferences?.useCustomTemplates !== false;
}
