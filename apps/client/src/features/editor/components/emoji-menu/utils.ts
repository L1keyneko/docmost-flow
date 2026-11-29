import {
  CommandProps,
  EmojiMartFrequentlyType,
  EmojiMenuItemType,
} from "./types";
import { emojiCategories } from "@/features/page/components/document-icon-picker/data/emoji-data";

export const LOCAL_STORAGE_FREQUENT_KEY = "emoji-mart.frequently";

const toEmojiId = (name: string): string =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export const DEFAULT_FREQUENTLY_USED_EMOJI_MART = `{
    "grinning_face": 10,
    "face_with_tears_of_joy": 9,
    "smiling_face_with_heart_eyes": 8,
    "thumbs_up": 7,
    "rocket": 6,
    "sparkles": 5,
    "fire": 4,
    "red_heart": 3,
    "tada": 2,
    "eyes": 1
}`;

export type EmojiIndexEntry = {
  id: string;
  name: string;
  native: string;
  keywords: string;
};

let _emojiIndex: EmojiIndexEntry[] | null = null;

export const buildEmojiIndex = async (): Promise<EmojiIndexEntry[]> => {
  if (_emojiIndex) return _emojiIndex;
  _emojiIndex = emojiCategories.flatMap((category) =>
    category.emojis.map(([char, name, keywords]) => ({
      id: toEmojiId(name),
      name: name.toLowerCase(),
      native: char,
      keywords: (keywords ?? "").toLowerCase(),
    })),
  );
  return _emojiIndex;
};

export const incrementEmojiUsage = (emojiId: string) => {
  const stored = JSON.parse(
    localStorage.getItem(LOCAL_STORAGE_FREQUENT_KEY) ||
      DEFAULT_FREQUENTLY_USED_EMOJI_MART,
  );
  stored[emojiId] = (stored[emojiId] ?? 0) + 1;
  localStorage.setItem(LOCAL_STORAGE_FREQUENT_KEY, JSON.stringify(stored));
};

export const sortFrequentlyUsedEmoji = async (
  frequentlyUsedEmoji: EmojiMartFrequentlyType,
): Promise<EmojiMenuItemType[]> => {
  const index = await buildEmojiIndex();
  const byId = new Map(index.map((entry) => [entry.id, entry]));

  const results: EmojiMenuItemType[] = Object.entries(frequentlyUsedEmoji)
    .map(([id, count]): EmojiMenuItemType | null => {
      const entry = byId.get(id);
      if (!entry) return null;
      return {
        id,
        count,
        emoji: entry.native,
        command: ({ editor, range }: CommandProps) => {
          editor
            .chain()
            .focus()
            .deleteRange(range)
            .insertContent(entry.native + " ")
            .run();
        },
      };
    })
    .filter((e): e is EmojiMenuItemType => e !== null);

  if (results.length === 0) {
    return index
      .filter((entry) => defaultFrequentIds.has(entry.id))
      .slice(0, 5)
      .map((entry) => ({
        id: entry.id,
        emoji: entry.native,
        command: ({ editor, range }: CommandProps) => {
          editor
            .chain()
            .focus()
            .deleteRange(range)
            .insertContent(entry.native + " ")
            .run();
        },
      }));
  }

  return results.sort((a, b) => (b.count ?? 0) - (a.count ?? 0)).slice(0, 5);
};

const defaultFrequentIds = new Set(
  Object.keys(JSON.parse(DEFAULT_FREQUENTLY_USED_EMOJI_MART)),
);

export const getFrequentlyUsedEmoji = (): EmojiMartFrequentlyType => {
  return JSON.parse(
    localStorage.getItem(LOCAL_STORAGE_FREQUENT_KEY) ||
      DEFAULT_FREQUENTLY_USED_EMOJI_MART,
  );
};

export type EmojiCategory = { id: string; emojis: EmojiIndexEntry[] };

let _cats: EmojiCategory[] | null = null;

export const getEmojiCategories = async (): Promise<EmojiCategory[]> => {
  if (_cats) return _cats;
  _cats = emojiCategories
    .map((category) => ({
      id: category.id,
      emojis: category.emojis.map(([char, name, keywords]) => ({
        id: toEmojiId(name),
        name: name.toLowerCase(),
        native: char,
        keywords: (keywords ?? "").toLowerCase(),
      })),
    }))
    .filter((category) => category.emojis.length > 0);
  return _cats;
};
