import { parsePageIcon } from "./icon-token";

export const FREQUENT_ICONS_KEY = "docmost.frequent-icons";
export const MAX_FREQUENT_ICONS = 22;

function isLibraryToken(value: unknown): value is string {
  return typeof value === "string" && parsePageIcon(value).kind === "library";
}

export function readFrequentIcons(): string[] {
  try {
    const raw = window.localStorage.getItem(FREQUENT_ICONS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(isLibraryToken).slice(0, MAX_FREQUENT_ICONS)
      : [];
  } catch {
    return [];
  }
}

export function pushFrequentIcon(token: string): string[] {
  if (!isLibraryToken(token)) {
    return readFrequentIcons();
  }
  const current = readFrequentIcons().filter((item) => item !== token);
  const next = [token, ...current].slice(0, MAX_FREQUENT_ICONS);
  try {
    window.localStorage.setItem(FREQUENT_ICONS_KEY, JSON.stringify(next));
  } catch {
    // localStorage can be unavailable (private mode / disabled) - ignore.
  }
  return next;
}
