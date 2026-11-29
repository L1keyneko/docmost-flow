export type ColorTarget = "text" | "highlight";

/**
 * Palette used by the color picker. The first row is grayscale, the next six
 * rows are the same hue families (red, yellow, blue, green, cyan, magenta,
 * lime, indigo, brown, purple) going from light to dark.
 */
export const PALETTE_COLORS: string[] = [
  "#333333",
  "#666666",
  "#999999",
  "#AAAAAA",
  "#CACACA",
  "#DDDDDD",
  "#EEEEEE",
  "#F5F5F5",
  "#F7F7F7",
  "#FFFFFF",
  "#E48483",
  "#E0B75D",
  "#69B1E4",
  "#77C386",
  "#6EC4C4",
  "#E581D4",
  "#B0C774",
  "#6F81DB",
  "#C18976",
  "#A287E1",
  "#FDEFED",
  "#FCF6E1",
  "#E5F3FC",
  "#E9F7E9",
  "#E3F7F5",
  "#FBECF6",
  "#F7FAE6",
  "#E8EEFC",
  "#F7EDE6",
  "#F0E7FA",
  "#FBD3D0",
  "#F8E8BC",
  "#C3E4F5",
  "#CEEBD2",
  "#C0EBE5",
  "#F1CFE7",
  "#E4EDCA",
  "#C2CDF0",
  "#EBD5C9",
  "#DCCEF5",
  "#EFACA9",
  "#EBD28D",
  "#92C9ED",
  "#9ED0A6",
  "#9BD6D4",
  "#ECA6D9",
  "#D0DF9D",
  "#92A2E3",
  "#D5AD9A",
  "#C0ABEA",
  "#BD6568",
  "#B98F44",
  "#5593C6",
  "#579B67",
  "#4F9FA1",
  "#BA5FA5",
  "#8BA257",
  "#5461B8",
  "#9B6657",
  "#8069BF",
  "#703039",
  "#6B4C1D",
  "#224870",
  "#244F31",
  "#214D52",
  "#6A2E61",
  "#405122",
  "#272B69",
  "#4F2B24",
  "#392E6E",
];

export const PALETTE_COLUMNS = 10;
export const RECENT_COLORS_LIMIT = 10;

const lastColorKey = (target: ColorTarget) => `docmost.color.${target}.last`;
const recentColorsKey = (target: ColorTarget) =>
  `docmost.color.${target}.recent`;

type ColorStoreListener = () => void;
const colorStoreListeners: Record<ColorTarget, Set<ColorStoreListener>> = {
  text: new Set(),
  highlight: new Set(),
};

function notifyColorStore(target: ColorTarget) {
  colorStoreListeners[target].forEach((listener) => listener());
}

export function subscribeColorStore(
  target: ColorTarget,
  listener: ColorStoreListener,
): () => void {
  colorStoreListeners[target].add(listener);
  return () => {
    colorStoreListeners[target].delete(listener);
  };
}

export function readLastColor(target: ColorTarget): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(lastColorKey(target)) || "";
  } catch {
    return "";
  }
}

export function persistLastColor(target: ColorTarget, color: string) {
  if (typeof window !== "undefined") {
    try {
      if (color) {
        window.localStorage.setItem(lastColorKey(target), color);
      } else {
        window.localStorage.removeItem(lastColorKey(target));
      }
    } catch {
      // ignore storage errors (private mode, quota, ...)
    }
  }
  notifyColorStore(target);
}

export function readRecentColors(target: ColorTarget): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(recentColorsKey(target));
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (color): color is string =>
          typeof color === "string" && isCssColor(color),
      )
      .slice(0, RECENT_COLORS_LIMIT);
  } catch {
    return [];
  }
}

export function persistRecentColors(target: ColorTarget, colors: string[]) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        recentColorsKey(target),
        JSON.stringify(colors),
      );
    } catch {
      // ignore storage errors (private mode, quota, ...)
    }
  }
  notifyColorStore(target);
}

export function hexToRgb(
  color: string,
): { r: number; g: number; b: number } | null {
  const hex = color.replace("#", "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

/** Matches the color formats the picker can store (hex or rgba). */
export function isCssColor(color: string): boolean {
  return (
    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ||
    /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*[\d.]+\s*)?\)$/i.test(
      color,
    )
  );
}

export function toCssColor(hex: string, alpha: number): string {
  if (alpha >= 100) return hex;
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(alpha / 100).toFixed(2)})`;
}

export function toRgbaColor(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return "rgba(0, 0, 0, 1)";
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(alpha / 100).toFixed(2)})`;
}

export function normalizeHexColor(color: string | null | undefined): string {
  if (!color) return "";
  const hex = color.trim().replace("#", "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return "";
  return `#${full.toUpperCase()}`;
}

export function parseCssColor(
  color: string | null | undefined,
): { hex: string; alpha: number } | null {
  if (!color) return null;
  const hex = normalizeHexColor(color);
  if (hex) return { hex, alpha: 100 };
  const match =
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(
      color.trim(),
    );
  if (!match) return null;
  const channels = [Number(match[1]), Number(match[2]), Number(match[3])].map(
    (value) => Math.min(255, Math.max(0, Math.round(value))),
  );
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  return {
    hex: `#${channels
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()}`,
    alpha: Math.round(Math.min(1, Math.max(0, alpha)) * 100),
  };
}

/** Very light swatches need a hairline border so they stay visible. */
export function isLightColor(color: string): boolean {
  const parsed = parseCssColor(color);
  const rgb = parsed ? hexToRgb(parsed.hex) : null;
  if (!rgb) return false;
  return 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b >= 245;
}

/** Flattens a translucent color over a solid background. */
export function blendOver(
  color: string,
  alpha: number,
  background: string,
): string {
  const foreground = hexToRgb(color);
  const backdrop = hexToRgb(background);
  if (!foreground || !backdrop) return color;
  const ratio = Math.min(1, Math.max(0, alpha / 100));
  const mix = (front: number, back: number) =>
    Math.round(front * ratio + back * (1 - ratio));
  return `#${[
    mix(foreground.r, backdrop.r),
    mix(foreground.g, backdrop.g),
    mix(foreground.b, backdrop.b),
  ]
    .map((value) => value.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** Picks a check icon color that stays visible on top of the given swatch. */
export function getCheckColor(color: string): "black" | "white" {
  const parsed = parseCssColor(color);
  const rgb = parsed ? hexToRgb(parsed.hex) : null;
  if (!rgb) return "black";
  const luminance = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  return luminance > 192 ? "black" : "white";
}

export function isSameColor(
  left: string | null | undefined,
  right: string,
): boolean {
  if (!left || !right) return false;
  if (left.trim().toLowerCase() === right.trim().toLowerCase()) return true;
  const parsedLeft = parseCssColor(left);
  const parsedRight = parseCssColor(right);
  if (!parsedLeft || !parsedRight) return false;
  return (
    parsedLeft.hex === parsedRight.hex &&
    parsedLeft.alpha === parsedRight.alpha
  );
}
