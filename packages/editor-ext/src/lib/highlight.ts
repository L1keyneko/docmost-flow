import {
  Highlight as TiptapHighlight,
  type HighlightOptions,
} from "@tiptap/extension-highlight";

const DARK_COLOR_LUMINANCE = 140;

/** Parses a hex (`#rgb`, `#rrggbb`) or `rgb()`/`rgba()` color. */
function parseColorChannels(
  color: string,
): { red: number; green: number; blue: number } | null {
  const value = color.trim();
  const rgbMatch = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i.exec(
    value,
  );
  if (rgbMatch) {
    return {
      red: Number(rgbMatch[1]),
      green: Number(rgbMatch[2]),
      blue: Number(rgbMatch[3]),
    };
  }

  const hex = value.replace(/^#/, "");
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) {
    return null;
  }

  return {
    red: parseInt(full.slice(0, 2), 16),
    green: parseInt(full.slice(2, 4), 16),
    blue: parseInt(full.slice(4, 6), 16),
  };
}

/**
 * Classifies a color as `dark` when its perceived luminance is low enough to
 * need a light foreground. Returns null when the color cannot be parsed.
 */
function getColorTone(color: string): "light" | "dark" | null {
  const channels = parseColorChannels(color);
  if (!channels) {
    return null;
  }
  const luminance =
    0.299 * channels.red + 0.587 * channels.green + 0.114 * channels.blue;
  return luminance < DARK_COLOR_LUMINANCE ? "dark" : "light";
}

export const Highlight = TiptapHighlight.extend<HighlightOptions>({
  addAttributes() {
    return {
      ...this.parent?.(),
      color: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-color") || element.style.backgroundColor,
        renderHTML: (attributes) => {
          if (!attributes.color) {
            return {};
          }

          const color = attributes.color as string;
          const tone = getColorTone(color);

          return {
            "data-color": color,
            ...(tone ? { "data-color-tone": tone } : {}),
            // The custom property lets the stylesheet adapt any highlight
            // color (palette or custom) to the active color scheme.
            style: `background-color: ${color}; color: inherit; --highlight-color: ${color}`,
          };
        },
      },
      colorName: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-highlight-color-name") || null,
        renderHTML: (attributes) => {
          if (!attributes.colorName) {
            return {};
          }
          return {
            "data-highlight-color-name": attributes.colorName.toLowerCase(),
          };
        },
      },
    };
  },
});
