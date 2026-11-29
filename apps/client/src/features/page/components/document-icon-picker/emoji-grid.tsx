import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import classes from "./document-icon-picker.module.css";
import {
  EmojiEntry,
  getEmojiSections,
  readFrequentEmojis,
  searchEmojis,
} from "./emoji-utils";

type EmojiGridProps = {
  query: string;
  category?: string;
  selected?: string | null;
  frequentEmojis?: string[];
  onSelect: (char: string) => void;
};

type EmojiSection = {
  id: string;
  label: string;
  emojis: EmojiEntry[];
};

export function EmojiGrid({
  query,
  category = "all",
  selected,
  frequentEmojis,
  onSelect,
}: EmojiGridProps) {
  const { t } = useTranslation();
  const normalized = query.trim().toLowerCase();

  const sections = useMemo<EmojiSection[]>(() => {
    const allSections = getEmojiSections();

    if (normalized) {
      if (category === "all") {
        return [{ id: "search", label: "", emojis: searchEmojis(normalized) }];
      }
      const target = allSections.find((section) => section.id === category);
      const matched = target
        ? target.emojis.filter(
            (emoji) =>
              emoji.name.toLowerCase().includes(normalized) ||
              emoji.keywords.toLowerCase().includes(normalized),
          )
        : [];
      return [{ id: "search", label: "", emojis: matched }];
    }

    if (category !== "all") {
      const target = allSections.find((section) => section.id === category);
      return target ? [target] : [];
    }

    const frequent = frequentEmojis ?? readFrequentEmojis();
    const frequentSection: EmojiSection[] = frequent.length
      ? [
          {
            id: "frequent",
            label: t("Frequent"),
            emojis: frequent.map((char) => ({
              char,
              name: char,
              keywords: "",
            })),
          },
        ]
      : [];

    return [...frequentSection, ...allSections];
  }, [category, frequentEmojis, normalized, t]);

  const total = sections.reduce(
    (sum, section) => sum + section.emojis.length,
    0,
  );

  if (total === 0) {
    return <div className={classes.empty}>{t("No matching emojis")}</div>;
  }

  return (
    <div>
      {sections.map((section) => {
        if (section.emojis.length === 0) {
          return null;
        }

        return (
          <div key={section.id} className={classes.section}>
            {section.label && (
              <div className={classes.sectionTitle}>{section.label}</div>
            )}
            <div className={classes.grid}>
              {section.emojis.map((emoji, index) => (
                <button
                  key={`${emoji.char}-${index}`}
                  type="button"
                  className={classes.cell}
                  title={emoji.name}
                  aria-label={emoji.name}
                  data-selected={
                    !normalized && selected === emoji.char ? "true" : undefined
                  }
                  onClick={() => onSelect(emoji.char)}
                >
                  {emoji.char}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
