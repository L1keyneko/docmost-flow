import {
  PageIconCategory,
  PageIconLibraryMetadata,
  PageIconRecord,
} from "./icon-service";

export const ALL_CATEGORY_ID = "all";

export function getNextDefaultCategoryName(
  categories: PageIconCategory[],
): string {
  const existing = new Set(
    categories.map((cat) => cat.name.trim().toLowerCase()),
  );
  let index = 1;
  while (existing.has(`category ${index}`)) {
    index += 1;
  }
  return `Category ${index}`;
}

export function createCategoryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `cat-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `cat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getOrderedCustomIcons(
  icons: PageIconRecord[],
  metadata: PageIconLibraryMetadata,
): PageIconRecord[] {
  if (icons.length === 0) {
    return [];
  }
  const byFileName = new Map(icons.map((icon) => [icon.fileName, icon]));
  const result: PageIconRecord[] = [];
  const placed = new Set<string>();

  // Icons not yet in metadata.order (e.g. newly uploaded) stay at the front
  // in their server order (newest first), followed by ordered icons.
  const orderSet = new Set(metadata.order);
  for (const icon of icons) {
    if (!orderSet.has(icon.fileName)) {
      result.push(icon);
      placed.add(icon.fileName);
    }
  }

  for (const fileName of metadata.order) {
    const icon = byFileName.get(fileName);
    if (icon && !placed.has(fileName)) {
      result.push(icon);
      placed.add(fileName);
    }
  }

  return result;
}

export function getIconDisplayName(
  fileName: string,
  metadata: PageIconLibraryMetadata,
): string {
  const customName = metadata.icons[fileName]?.name?.trim();
  if (customName) {
    return customName;
  }
  return fileName.replace(/\.png$/i, "");
}

export function reorderCustomIcons(
  allIcons: PageIconRecord[],
  metadata: PageIconLibraryMetadata,
  sourceFileName: string,
  targetFileName: string,
  position: "before" | "after",
): PageIconLibraryMetadata {
  if (sourceFileName === targetFileName) {
    return metadata;
  }
  const ordered = getOrderedCustomIcons(allIcons, metadata).map(
    (icon) => icon.fileName,
  );
  const filtered = ordered.filter((name) => name !== sourceFileName);
  const targetIndex = filtered.indexOf(targetFileName);
  if (targetIndex === -1) {
    return metadata;
  }
  const insertAt = position === "after" ? targetIndex + 1 : targetIndex;
  filtered.splice(insertAt, 0, sourceFileName);

  return {
    ...metadata,
    order: filtered,
  };
}

export function moveCustomIconToCategoryTop(
  allIcons: PageIconRecord[],
  metadata: PageIconLibraryMetadata,
  fileName: string,
  targetCategoryId: string,
): PageIconLibraryMetadata {
  const ordered = getOrderedCustomIcons(allIcons, metadata)
    .map((icon) => icon.fileName)
    .filter((name) => name !== fileName);

  const nextIcons = { ...metadata.icons };
  const prevMeta = nextIcons[fileName] ?? {};
  const nextCategoryId =
    targetCategoryId === ALL_CATEGORY_ID ? null : targetCategoryId;

  if (prevMeta.name || nextCategoryId) {
    nextIcons[fileName] = {
      ...(prevMeta.name ? { name: prevMeta.name } : {}),
      ...(nextCategoryId ? { categoryId: nextCategoryId } : {}),
    };
  } else {
    delete nextIcons[fileName];
  }

  return {
    ...metadata,
    icons: nextIcons,
    order: [fileName, ...ordered],
  };
}

export function addCustomCategory(
  metadata: PageIconLibraryMetadata,
): { metadata: PageIconLibraryMetadata; category: PageIconCategory } {
  const category: PageIconCategory = {
    id: createCategoryId(),
    name: getNextDefaultCategoryName(metadata.categories),
  };
  return {
    category,
    metadata: {
      ...metadata,
      categories: [...metadata.categories, category],
    },
  };
}

export function renameCustomCategory(
  metadata: PageIconLibraryMetadata,
  categoryId: string,
  nextName: string,
): PageIconLibraryMetadata {
  const trimmed = nextName.trim().slice(0, 64);
  if (!trimmed) {
    return metadata;
  }
  return {
    ...metadata,
    categories: metadata.categories.map((cat) =>
      cat.id === categoryId ? { ...cat, name: trimmed } : cat,
    ),
  };
}

export function deleteCustomCategory(
  metadata: PageIconLibraryMetadata,
  categoryId: string,
): PageIconLibraryMetadata {
  const nextCategories = metadata.categories.filter(
    (cat) => cat.id !== categoryId,
  );
  const nextIcons: PageIconLibraryMetadata["icons"] = {};

  for (const [fileName, meta] of Object.entries(metadata.icons)) {
    if (meta.categoryId === categoryId) {
      if (meta.name) {
        nextIcons[fileName] = { name: meta.name };
      }
    } else {
      nextIcons[fileName] = meta;
    }
  }

  return {
    ...metadata,
    categories: nextCategories,
    icons: nextIcons,
  };
}

export function renameCustomIcon(
  metadata: PageIconLibraryMetadata,
  fileName: string,
  nextName: string,
): PageIconLibraryMetadata {
  const trimmed = nextName.trim().slice(0, 80);
  const nextIcons = { ...metadata.icons };
  const prevMeta = nextIcons[fileName] ?? {};

  if (trimmed) {
    nextIcons[fileName] = {
      ...prevMeta,
      name: trimmed,
    };
  } else if (prevMeta.categoryId) {
    nextIcons[fileName] = { categoryId: prevMeta.categoryId };
  } else {
    delete nextIcons[fileName];
  }

  return {
    ...metadata,
    icons: nextIcons,
  };
}

export function removeCustomIconMetadata(
  metadata: PageIconLibraryMetadata,
  fileName: string,
): PageIconLibraryMetadata {
  const nextIcons = { ...metadata.icons };
  delete nextIcons[fileName];
  return {
    ...metadata,
    icons: nextIcons,
    order: metadata.order.filter((name) => name !== fileName),
  };
}
