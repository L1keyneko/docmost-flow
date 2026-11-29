import { IUserSettings } from "@/features/user/types/user.types";

type UserPreferences = IUserSettings["preferences"];

/**
 * The floating formatting toolbar is only configurable while the fixed editor
 * toolbar is enabled. Without the fixed toolbar the floating toolbar is always
 * available, otherwise it follows the saved preference and stays hidden until
 * the user enables it.
 */
export function isFloatingToolbarEnabled(
  preferences?: Partial<UserPreferences> | null,
): boolean {
  if (!preferences?.editorToolbar) {
    return true;
  }

  return preferences.editorFloatingToolbar ?? false;
}
