import type { PageIconLibrary } from "./icon-token";

export type IconSetId = PageIconLibrary;
export type RemixVariant = "line" | "fill";

export type LoadIconSetOptions = {
  variant?: RemixVariant;
  includeCategories?: boolean;
};

export type IconSetData = {
  /** Icon name -> inner SVG markup (paths only, no <svg> wrapper). */
  icons: Record<string, string>;
  viewBox: string;
  /** Category name -> icon names. May be empty for libraries without metadata. */
  categories: Record<string, string[]>;
};

export const ICON_SET_IDS: IconSetId[] = ["remix"];

export const ICON_SET_LABELS: Record<IconSetId, string> = {
  remix: "Remix Icon",
};

type ChunkKey = "remix:line" | "remix:fill" | "remix:categories";

const cache = new Map<IconSetId, IconSetData>();
const loadedChunks = new Set<ChunkKey>();
const loadingChunks = new Map<ChunkKey, Promise<void>>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function subscribeIconSets(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function mergeIconSet(id: IconSetId, patch: Partial<IconSetData>) {
  const existing = cache.get(id);
  const next: IconSetData = {
    icons: patch.icons
      ? { ...(existing?.icons ?? {}), ...patch.icons }
      : (existing?.icons ?? {}),
    viewBox: patch.viewBox ?? existing?.viewBox ?? "0 0 24 24",
    categories: patch.categories ?? existing?.categories ?? {},
  };
  cache.set(id, next);
  notify();
}

function loadChunk(key: ChunkKey): Promise<void> {
  if (loadedChunks.has(key)) {
    return Promise.resolve();
  }

  const inflight = loadingChunks.get(key);
  if (inflight) {
    return inflight;
  }

  let loader: Promise<{ id: IconSetId; patch: Partial<IconSetData> }>;
  switch (key) {
    case "remix:line":
      loader = import("./data/remix-icons-line").then((module) => ({
        id: "remix",
        patch: {
          icons: module.remixIconsLine,
          viewBox: module.REMIX_VIEW_BOX,
        },
      }));
      break;
    case "remix:fill":
      loader = import("./data/remix-icons-fill").then((module) => ({
        id: "remix",
        patch: {
          icons: module.remixIconsFill,
          viewBox: module.REMIX_VIEW_BOX,
        },
      }));
      break;
    case "remix:categories":
      loader = import("./data/remix-categories").then((module) => ({
        id: "remix",
        patch: {
          categories: module.remixCategories,
        },
      }));
      break;
  }

  const promise = loader
    .then(({ id, patch }) => {
      // Mark the chunk loaded before notifying subscribers so useSyncExternalStore
      // immediately observes isIconSetLoaded(...) === true on the notify tick.
      loadedChunks.add(key);
      loadingChunks.delete(key);
      mergeIconSet(id, patch);
    })
    .catch((error) => {
      // Do not cache failures: a later attempt (e.g. after a network hiccup on
      // a fresh deploy) should be able to retry.
      loadingChunks.delete(key);
      throw error;
    });

  loadingChunks.set(key, promise);
  return promise;
}

function requiredChunks(
  id: IconSetId,
  opts?: LoadIconSetOptions,
): ChunkKey[] {
  const chunks: ChunkKey[] = [];
  if (opts?.variant === "line") {
    chunks.push("remix:line");
  } else if (opts?.variant === "fill") {
    chunks.push("remix:fill");
  } else {
    chunks.push("remix:line", "remix:fill");
  }

  if (opts?.includeCategories ?? !opts?.variant) {
    chunks.push("remix:categories");
  }

  return chunks;
}

export function loadIconSet(
  id: IconSetId,
  opts?: LoadIconSetOptions,
): Promise<void> {
  return Promise.all(requiredChunks(id, opts).map(loadChunk)).then(() => {});
}

/**
 * Loads only the minimal chunk required to render a single icon token.
 * For Remix Icon, skips categories and the unused line/fill variant.
 */
export function loadIconForToken(id: IconSetId, name: string): Promise<void> {
  if (id === "remix") {
    const variant: RemixVariant = name.endsWith("-fill") ? "fill" : "line";
    return loadIconSet("remix", { variant, includeCategories: false });
  }
  return loadIconSet(id);
}

export function isIconSetLoaded(
  id: IconSetId,
  opts?: LoadIconSetOptions,
): boolean {
  return requiredChunks(id, opts).every((key) => loadedChunks.has(key));
}

export function getIconSet(id: IconSetId): IconSetData | null {
  return cache.get(id) ?? null;
}

export function lookupIconBody(id: IconSetId, name: string): string | null {
  return cache.get(id)?.icons?.[name] ?? null;
}

export function getIconViewBox(id: IconSetId): string {
  return cache.get(id)?.viewBox ?? "0 0 24 24";
}

/** All icon names, sorted alphabetically. */
export function getIconNames(id: IconSetId): string[] {
  const data = cache.get(id);
  if (!data) {
    return [];
  }
  return Object.keys(data.icons).sort((a, b) => a.localeCompare(b));
}
