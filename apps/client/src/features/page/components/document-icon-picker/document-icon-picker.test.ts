import { beforeEach, describe, expect, it } from "vitest";
import {
  FREQUENT_EMOJIS_KEY,
  MAX_FREQUENT_EMOJIS,
  pushFrequentEmoji,
  readFrequentEmojis,
} from "./emoji-utils";
import {
  FREQUENT_ICONS_KEY,
  MAX_FREQUENT_ICONS,
  pushFrequentIcon,
  readFrequentIcons,
} from "./frequent-icons";
import {
  ALL_CATEGORY_ID,
  addCustomCategory,
  deleteCustomCategory,
  getIconDisplayName,
  getOrderedCustomIcons,
  moveCustomIconToCategoryTop,
  renameCustomCategory,
  renameCustomIcon,
  reorderCustomIcons,
} from "./custom-icon-utils";
import {
  EMPTY_PAGE_ICON_METADATA,
  PageIconRecord,
} from "./icon-service";

describe("frequent emoji & icon queues", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("caps frequent emojis at 22, moves existing items to front, and evicts tail", () => {
    for (let i = 1; i <= 25; i += 1) {
      pushFrequentEmoji(`e${i}`);
    }

    const list = readFrequentEmojis();
    expect(list).toHaveLength(MAX_FREQUENT_EMOJIS);
    expect(MAX_FREQUENT_EMOJIS).toBe(22);
    expect(list[0]).toBe("e25");
    expect(list[21]).toBe("e4");

    // Re-selecting an existing item moves it to the head without changing length.
    pushFrequentEmoji("e10");
    const updated = readFrequentEmojis();
    expect(updated).toHaveLength(22);
    expect(updated[0]).toBe("e10");
    expect(updated[1]).toBe("e25");
    expect(window.localStorage.getItem(FREQUENT_EMOJIS_KEY)).toBeTruthy();
  });

  it("caps frequent icons at 22 and ignores non-library tokens", () => {
    for (let i = 1; i <= 24; i += 1) {
      pushFrequentIcon(`ri:icon-${i}-line`);
    }

    // Emoji and custom image tokens must not enter frequent icons.
    pushFrequentIcon("😀");
    pushFrequentIcon("img:3f1c2f9e-1f7c-4c3d-9a21-8b3f0f2f6a11.png");

    const list = readFrequentIcons();
    expect(list).toHaveLength(MAX_FREQUENT_ICONS);
    expect(MAX_FREQUENT_ICONS).toBe(22);
    expect(list[0]).toBe("ri:icon-24-line");
    expect(list[21]).toBe("ri:icon-3-line");

    pushFrequentIcon("ri:icon-12-line");
    const moved = readFrequentIcons();
    expect(moved[0]).toBe("ri:icon-12-line");
    expect(moved).toHaveLength(22);
    expect(window.localStorage.getItem(FREQUENT_ICONS_KEY)).toBeTruthy();
  });
});

describe("custom icon category & ordering utils", () => {
  const icons: PageIconRecord[] = [
    { id: "1", fileName: "a.png" },
    { id: "2", fileName: "b.png" },
    { id: "3", fileName: "c.png" },
  ];

  it("creates default English categories, renames them, and uncategorizes icons on delete", () => {
    const first = addCustomCategory(EMPTY_PAGE_ICON_METADATA);
    expect(first.category.name).toBe("Category 1");

    const second = addCustomCategory(first.metadata);
    expect(second.category.name).toBe("Category 2");

    const renamed = renameCustomCategory(
      second.metadata,
      first.category.id,
      "Work",
    );
    expect(renamed.categories[0].name).toBe("Work");

    const moved = moveCustomIconToCategoryTop(
      icons,
      renamed,
      "b.png",
      first.category.id,
    );
    expect(moved.icons["b.png"]?.categoryId).toBe(first.category.id);
    expect(moved.order[0]).toBe("b.png");

    const afterDelete = deleteCustomCategory(moved, first.category.id);
    expect(afterDelete.categories).toHaveLength(1);
    expect(afterDelete.icons["b.png"]?.categoryId).toBeUndefined();
  });

  it("reorders icons and moves dragged icon to target category top", () => {
    const { metadata: withCat, category } = addCustomCategory(
      EMPTY_PAGE_ICON_METADATA,
    );

    const reordered = reorderCustomIcons(
      icons,
      withCat,
      "c.png",
      "a.png",
      "before",
    );
    expect(
      getOrderedCustomIcons(icons, reordered).map((item) => item.fileName),
    ).toEqual(["c.png", "a.png", "b.png"]);

    const movedToCat = moveCustomIconToCategoryTop(
      icons,
      reordered,
      "b.png",
      category.id,
    );
    expect(movedToCat.icons["b.png"]?.categoryId).toBe(category.id);
    expect(
      getOrderedCustomIcons(icons, movedToCat).map((item) => item.fileName),
    ).toEqual(["b.png", "c.png", "a.png"]);

    const movedToAll = moveCustomIconToCategoryTop(
      icons,
      movedToCat,
      "b.png",
      ALL_CATEGORY_ID,
    );
    expect(movedToAll.icons["b.png"]?.categoryId).toBeUndefined();
  });

  it("renames custom icons and falls back to filename without extension", () => {
    expect(getIconDisplayName("my-icon.png", EMPTY_PAGE_ICON_METADATA)).toBe(
      "my-icon",
    );
    const renamed = renameCustomIcon(
      EMPTY_PAGE_ICON_METADATA,
      "my-icon.png",
      "Brand Logo",
    );
    expect(getIconDisplayName("my-icon.png", renamed)).toBe("Brand Logo");
  });
});
