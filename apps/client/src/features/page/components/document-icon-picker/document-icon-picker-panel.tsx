import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { TextInput } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import classes from "./document-icon-picker.module.css";
import { EmojiGrid } from "./emoji-grid";
import {
  getEmojiSections,
  pushFrequentEmoji,
  readFrequentEmojis,
} from "./emoji-utils";
import { pushFrequentIcon, readFrequentIcons } from "./frequent-icons";
import {
  FrequentIconGrid,
  IconLibraryGrid,
  RemixVariant,
} from "./icon-grids";
import { CustomIconPanel } from "./custom-icon-panel";
import {
  ALL_CATEGORY_ID,
  removeCustomIconMetadata,
  renameCustomIcon,
} from "./custom-icon-utils";
import { buildImageIcon, buildLibraryIcon, parsePageIcon } from "./icon-token";
import { UploadPanel } from "./upload-panel";
import { useDragScroll } from "./use-drag-scroll";
import {
  EMPTY_PAGE_ICON_METADATA,
  PageIconLibraryMetadata,
  PageIconRecord,
  deletePageIcon,
  getPageIconMetadata,
  listPageIcons,
  savePageIconMetadata,
} from "./icon-service";

export type DocumentIconPickerTab = "emoji" | "icons" | "custom" | "upload";

type LibraryFilter = "all" | "remix";

const TABS: { id: DocumentIconPickerTab; labelKey: string }[] = [
  { id: "emoji", labelKey: "Emoji" },
  { id: "icons", labelKey: "Icons" },
  { id: "custom", labelKey: "Custom" },
  { id: "upload", labelKey: "Upload" },
];

const LIBRARY_FILTERS: { id: LibraryFilter; labelKey: string }[] = [
  { id: "all", labelKey: "All" },
  { id: "remix", labelKey: "Remix Icon" },
];

type DocumentIconPickerPanelProps = {
  icon?: string | null;
  initialTab?: DocumentIconPickerTab;
  onSelect: (icon: string) => void;
  onRemove?: () => void;
};

export function DocumentIconPickerPanel({
  icon,
  initialTab = "emoji",
  onSelect,
  onRemove,
}: DocumentIconPickerPanelProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<DocumentIconPickerTab>(initialTab);
  const [query, setQuery] = useState("");
  const [emojiCategory, setEmojiCategory] = useState<string>("all");
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("all");
  const [remixVariant, setRemixVariant] = useState<RemixVariant>("line");
  const [frequentEmojis, setFrequentEmojis] = useState<string[]>(() =>
    readFrequentEmojis(),
  );
  const emojiCategories = useMemo(
    () => getEmojiSections().map(({ id, label }) => ({ id, label })),
    [t],
  );
  const [frequentIcons, setFrequentIcons] = useState<string[]>(() =>
    readFrequentIcons(),
  );
  const [customIcons, setCustomIcons] = useState<PageIconRecord[]>([]);
  const [customMetadata, setCustomMetadata] = useState<PageIconLibraryMetadata>(
    EMPTY_PAGE_ICON_METADATA,
  );
  const [customCategory, setCustomCategory] = useState<string>(ALL_CATEGORY_ID);
  const [customLoading, setCustomLoading] = useState(true);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const categoryDragScroll = useDragScroll();

  const parsed = parsePageIcon(icon);
  const selectedToken =
    parsed.kind === "empty"
      ? null
      : parsed.kind === "library"
        ? buildLibraryIcon(parsed.library, parsed.value)
        : parsed.kind === "image"
          ? buildImageIcon(parsed.value)
          : parsed.value;

  const refreshCustomIcons = useCallback(async () => {
    try {
      const [icons, metadata] = await Promise.all([
        listPageIcons(),
        getPageIconMetadata().catch(() => null),
      ]);
      setCustomIcons(icons);
      if (metadata) {
        setCustomMetadata(metadata);
      }
    } catch {
      // Listing custom icons is best effort: the built-in libraries still work.
    } finally {
      setCustomLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCustomIcons();
  }, [refreshCustomIcons]);

  useEffect(() => {
    if (tab === "upload") {
      return;
    }

    const timer = window.setTimeout(() => {
      searchRef.current?.focus({ preventScroll: true });
    }, 50);

    return () => window.clearTimeout(timer);
  }, [tab]);

  const handleEmojiSelect = (char: string) => {
    setFrequentEmojis(pushFrequentEmoji(char));
    onSelect(char);
  };

  const handleLibraryIconSelect = (token: string) => {
    setFrequentIcons(pushFrequentIcon(token));
    onSelect(token);
  };

  const handleCustomIconSelect = (token: string) => {
    onSelect(token);
  };

  const handleMetadataChange = (next: PageIconLibraryMetadata) => {
    setCustomMetadata(next);
    void savePageIconMetadata(next).catch(() => {
      // Best-effort sync; keep optimistic state responsive.
    });
  };

  const handleDeleteCustomIcon = (fileName: string) => {
    setCustomIcons((prev) => prev.filter((item) => item.fileName !== fileName));
    setCustomMetadata((prev) => removeCustomIconMetadata(prev, fileName));
    void deletePageIcon(fileName).catch(() => {
      void refreshCustomIcons();
    });
  };

  const handleUploaded = (fileName: string, originalName?: string) => {
    setCustomIcons((prev) =>
      prev.some((item) => item.fileName === fileName)
        ? prev
        : [{ id: fileName, fileName }, ...prev],
    );

    const nextBase = {
      ...customMetadata,
      order: [
        fileName,
        ...customMetadata.order.filter((name) => name !== fileName),
      ],
    };
    const nextMeta = originalName
      ? renameCustomIcon(nextBase, fileName, originalName)
      : nextBase;

    setCustomMetadata(nextMeta);
    void savePageIconMetadata(nextMeta)
      .catch(() => {
        // Best-effort sync; keep optimistic state responsive.
      })
      .finally(() => {
        void listPageIcons()
          .then((icons) => setCustomIcons(icons))
          .catch(() => {
            // Keep optimistic list if refresh fails.
          });
      });

    setTab("custom");
    setCustomCategory(ALL_CATEGORY_ID);
    setQuery("");
    onSelect(buildImageIcon(fileName));
  };

  const normalizedQuery = query.trim();

  return (
    <div ref={pickerRef} className={classes.picker}>
      <div className={classes.header}>
        <div className={classes.tabs} role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              className={classes.tab}
              data-active={tab === item.id ? "true" : undefined}
              aria-selected={tab === item.id}
              onClick={() => {
                setTab(item.id);
                setQuery("");
                if (item.id === "custom") {
                  void refreshCustomIcons();
                }
              }}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={classes.tabAction}
          disabled={!onRemove}
          onClick={onRemove}
        >
          {t("Remove")}
        </button>
      </div>

      {tab !== "upload" && (
        <div className={classes.search}>
          <TextInput
            ref={searchRef}
            size="xs"
            className={classes.searchInput}
            placeholder={t("Filter")}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            leftSection={<IconSearch size={14} stroke={1.6} />}
            leftSectionWidth={30}
            radius="xl"
            variant="default"
          />
        </div>
      )}

      {tab === "emoji" && (
        <div className={classes.categoryBar} {...categoryDragScroll}>
          <button
            type="button"
            className={classes.segment}
            data-active={emojiCategory === "all" ? "true" : undefined}
            onClick={() => setEmojiCategory("all")}
          >
            {t("All")}
          </button>
          {emojiCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={classes.segment}
              data-active={emojiCategory === cat.id ? "true" : undefined}
              onClick={() => setEmojiCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {tab === "icons" && (
        <div className={classes.categoryBar} {...categoryDragScroll}>
          {LIBRARY_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={classes.segment}
              data-active={libraryFilter === item.id ? "true" : undefined}
              onClick={() => setLibraryFilter(item.id)}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>
      )}

      {tab === "custom" ? (
        <CustomIconPanel
          pickerRef={pickerRef}
          icons={customIcons}
          loading={customLoading}
          metadata={customMetadata}
          activeCategory={customCategory}
          query={query}
          selected={selectedToken}
          onActiveCategoryChange={setCustomCategory}
          onMetadataChange={handleMetadataChange}
          onDeleteIcon={handleDeleteCustomIcon}
          onSelect={handleCustomIconSelect}
        />
      ) : (
        <div className={classes.body}>
          {tab === "emoji" && (
            <EmojiGrid
              query={query}
              category={emojiCategory}
              selected={selectedToken}
              frequentEmojis={frequentEmojis}
              onSelect={handleEmojiSelect}
            />
          )}

          {tab === "icons" && (
            <>
              {libraryFilter === "all" && !normalizedQuery && (
                <FrequentIconGrid
                  tokens={frequentIcons}
                  selected={selectedToken}
                  onSelect={handleLibraryIconSelect}
                />
              )}

              {(libraryFilter === "all" || libraryFilter === "remix") && (
                <>
                  <div className={classes.libraryHeader}>
                    <span className={classes.libraryTitle}>Remix Icon</span>
                    <div className={classes.inlineSegments}>
                      <button
                        type="button"
                        className={classes.inlineSegment}
                        data-active={
                          remixVariant === "line" ? "true" : undefined
                        }
                        onClick={() => setRemixVariant("line")}
                      >
                        {t("Line")}
                      </button>
                      <button
                        type="button"
                        className={classes.inlineSegment}
                        data-active={
                          remixVariant === "fill" ? "true" : undefined
                        }
                        onClick={() => setRemixVariant("fill")}
                      >
                        {t("Fill")}
                      </button>
                    </div>
                  </div>
                  <IconLibraryGrid
                    library="remix"
                    query={query}
                    selected={selectedToken}
                    variant={remixVariant}
                    onSelect={handleLibraryIconSelect}
                  />
                </>
              )}
            </>
          )}

          {tab === "upload" && <UploadPanel onUploaded={handleUploaded} />}
        </div>
      )}
    </div>
  );
}

export default DocumentIconPickerPanel;
