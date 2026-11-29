import i18n from "@/i18n";
import { emojiCategories } from "./data/emoji-data";

const EMOJI_CATEGORY_KEYS: Record<string, string> = {
  people: "EmojiCategory.people",
  nature: "EmojiCategory.nature",
  foods: "EmojiCategory.foods",
  activity: "EmojiCategory.activity",
  places: "EmojiCategory.places",
  objects: "EmojiCategory.objects",
  symbols: "EmojiCategory.symbols",
  flags: "EmojiCategory.flags",
};

export const FREQUENT_EMOJIS_KEY = "docmost.frequent-emojis";
export const MAX_FREQUENT_EMOJIS = 22;

export function readFrequentEmojis(): string[] {
  try {
    const raw = window.localStorage.getItem(FREQUENT_EMOJIS_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .filter((value): value is string => typeof value === "string")
          .slice(0, MAX_FREQUENT_EMOJIS)
      : [];
  } catch {
    return [];
  }
}

export function pushFrequentEmoji(char: string): string[] {
  const current = readFrequentEmojis().filter((item) => item !== char);
  const next = [char, ...current].slice(0, MAX_FREQUENT_EMOJIS);
  try {
    window.localStorage.setItem(FREQUENT_EMOJIS_KEY, JSON.stringify(next));
  } catch {
    // localStorage can be unavailable (private mode / disabled) - ignore.
  }
  return next;
}

export type EmojiEntry = {
  char: string;
  name: string;
  keywords: string;
};

type EmojiSection = {
  id: string;
  label: string;
  emojis: EmojiEntry[];
};

export function getAllEmojis(): EmojiEntry[] {
  return emojiCategories.flatMap((category) =>
    category.emojis.map(([char, name, keywords]) => ({ char, name, keywords })),
  );
}

export function getEmojiSections(): EmojiSection[] {
  return emojiCategories.map((category) => ({
    id: category.id,
    label: i18n.t(EMOJI_CATEGORY_KEYS[category.id] ?? category.id),
    emojis: category.emojis.map(([char, name, keywords]) => ({
      char,
      name,
      keywords,
    })),
  }));
}

export function searchEmojis(query: string): EmojiEntry[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [];
  }

  return getAllEmojis().filter(
    (emoji) =>
      emoji.name.toLowerCase().includes(normalized) ||
      emoji.keywords.toLowerCase().includes(normalized),
  );
}
