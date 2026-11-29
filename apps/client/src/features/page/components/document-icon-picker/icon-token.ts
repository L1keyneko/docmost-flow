import { getBackendUrl } from "@/lib/config";

/**
 * A page icon is stored as a plain string in `pages.icon`.
 *
 * Supported formats:
 *  - unicode emoji character(s), e.g. "😀"            (legacy + emoji tab)
 *  - "ri:<name>"   Remix Icon, e.g. "ri:home-line"
 *  - "img:<fileName>" an icon uploaded by the user, e.g. "img:0b9f....png"
 */
export type PageIconLibrary = "remix";

export type ParsedPageIcon =
  | { kind: "empty"; value: "" }
  | { kind: "emoji"; value: string }
  | { kind: "library"; library: PageIconLibrary; value: string }
  | { kind: "image"; value: string };

const REMIX_PREFIX = "ri:";
const IMAGE_PREFIX = "img:";

export function parsePageIcon(icon?: string | null): ParsedPageIcon {
  const trimmed = (icon ?? "").trim();

  if (!trimmed) {
    return { kind: "empty", value: "" };
  }

  if (trimmed.startsWith(REMIX_PREFIX)) {
    const name = trimmed.slice(REMIX_PREFIX.length);
    return name
      ? { kind: "library", library: "remix", value: name }
      : { kind: "empty", value: "" };
  }

  if (trimmed.startsWith(IMAGE_PREFIX)) {
    const fileName = trimmed.slice(IMAGE_PREFIX.length);
    return fileName
      ? { kind: "image", value: fileName }
      : { kind: "empty", value: "" };
  }

  return { kind: "emoji", value: trimmed };
}

export function buildLibraryIcon(
  _library: PageIconLibrary,
  name: string,
): string {
  return `${REMIX_PREFIX}${name}`;
}

export function buildImageIcon(fileName: string): string {
  return `${IMAGE_PREFIX}${fileName}`;
}

export function getPageIconImageUrl(fileName: string): string {
  return `${getBackendUrl()}/attachments/public/page-icon/${encodeURIComponent(fileName)}`;
}

/**
 * Human readable text for places that can only render text (document title,
 * native share sheets, ...). Icon tokens have no textual representation.
 */
export function getPageIconText(icon?: string | null): string {
  const parsed = parsePageIcon(icon);
  return parsed.kind === "emoji" ? parsed.value : "";
}
