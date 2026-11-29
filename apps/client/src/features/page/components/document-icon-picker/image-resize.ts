/**
 * Client side helpers to turn an arbitrary user image into a square PNG with a
 * transparent background, so every custom page icon shares the same visual
 * weight when rendered at 18px.
 */

export const MAX_ICON_SOURCE_BYTES = 5 * 1024 * 1024;
export const PAGE_ICON_CANVAS_SIZE = 256;
const INNER_PADDING = 8;

export type IconFileError =
  | "unsupported"
  | "too-large"
  | "load-failed"
  | "encode-failed";

export class IconFileErrorException extends Error {
  constructor(public readonly code: IconFileError) {
    super(code);
    this.name = "IconFileErrorException";
  }
}

const SUPPORTED_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
];

const SUPPORTED_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".svg"];

export function isSupportedIconFile(file: File): boolean {
  if (SUPPORTED_MIME_TYPES.includes(file.type)) {
    return true;
  }
  const name = file.name.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => name.endsWith(ext));
}

export function validateIconFile(file: File): void {
  if (!isSupportedIconFile(file)) {
    throw new IconFileErrorException("unsupported");
  }
  if (file.size > MAX_ICON_SOURCE_BYTES) {
    throw new IconFileErrorException("too-large");
  }
}

function isSvgFile(file: File): boolean {
  return (
    file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")
  );
}

/**
 * SVG files frequently omit width/height and only declare a viewBox. In that
 * case the browser falls back to a 300x150 box, which would distort the icon
 * once drawn on a square canvas, so read the ratio from the viewBox instead.
 */
async function readSvgAspect(file: File): Promise<number | null> {
  try {
    const text = await file.text();
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const svg = doc.documentElement;
    if (!svg || svg.tagName.toLowerCase() !== "svg") {
      return null;
    }

    const width = Number.parseFloat(svg.getAttribute("width") ?? "");
    const height = Number.parseFloat(svg.getAttribute("height") ?? "");
    if (width > 0 && height > 0) {
      return width / height;
    }

    const viewBox = (svg.getAttribute("viewBox") ?? "")
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
      return viewBox[2] / viewBox[3];
    }
  } catch {
    // Fall through to the intrinsic size of the decoded image.
  }
  return null;
}

async function loadImage(
  file: File,
): Promise<{ image: HTMLImageElement; aspect: number }> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";

  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new IconFileErrorException("load-failed"));
      image.src = url;
    });

    let aspect =
      image.naturalWidth > 0 && image.naturalHeight > 0
        ? image.naturalWidth / image.naturalHeight
        : 1;

    if (isSvgFile(file)) {
      const svgAspect = await readSvgAspect(file);
      if (svgAspect && Number.isFinite(svgAspect)) {
        aspect = svgAspect;
      }
    }

    return { image, aspect };
  } finally {
    // The image element keeps its decoded bitmap after the URL is revoked.
    URL.revokeObjectURL(url);
  }
}

export async function renderSquarePng(
  file: File,
  size = PAGE_ICON_CANVAS_SIZE,
): Promise<Blob> {
  validateIconFile(file);

  const { image, aspect } = await loadImage(file);

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new IconFileErrorException("encode-failed");
  }

  const box = Math.max(1, size - INNER_PADDING * 2);
  let width = box;
  let height = box;

  if (aspect > 1) {
    height = Math.round(box / aspect);
  } else if (aspect < 1) {
    width = Math.round(box * aspect);
  }

  // Keep large sources crisp when downscaling.
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  const drawWidth = Math.max(1, Math.min(width, box));
  const drawHeight = Math.max(1, Math.min(height, box));

  ctx.drawImage(
    image,
    Math.round((size - drawWidth) / 2),
    Math.round((size - drawHeight) / 2),
    drawWidth,
    drawHeight,
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new IconFileErrorException("encode-failed"));
      }
    }, "image/png");
  });
}
