import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { Loader } from "@mantine/core";
import classes from "./document-icon-picker.module.css";
import {
  IconSetData,
  IconSetId,
  RemixVariant,
  getIconSet,
  getIconViewBox,
  isIconSetLoaded,
  loadIconForToken,
  loadIconSet,
  lookupIconBody,
  subscribeIconSets,
} from "./icon-library";
import {
  buildImageIcon,
  buildLibraryIcon,
  getPageIconImageUrl,
  parsePageIcon,
} from "./icon-token";

const REMIX_CATEGORY_LABELS: Record<string, string> = {
  Arrows: "箭头",
  Buildings: "建筑",
  Business: "商务",
  Communication: "沟通",
  Design: "设计",
  Development: "开发",
  Device: "设备",
  Document: "文档",
  Editor: "编辑器",
  Finance: "金融",
  Games: "游戏",
  Health: "健康",
  Logos: "品牌",
  Map: "地图",
  Media: "媒体",
  Others: "其他",
  System: "系统",
  User: "用户",
  Weather: "天气",
};

export type { RemixVariant };

function useIconSet(
  id: IconSetId,
  variant: RemixVariant,
): { data: IconSetData | null; ready: boolean } {
  const data = useSyncExternalStore(
    subscribeIconSets,
    () => getIconSet(id),
    () => getIconSet(id),
  );
  const ready = useSyncExternalStore(
    subscribeIconSets,
    () =>
      isIconSetLoaded(
        id,
        id === "remix" ? { variant, includeCategories: true } : undefined,
      ),
    () =>
      isIconSetLoaded(
        id,
        id === "remix" ? { variant, includeCategories: true } : undefined,
      ),
  );
  return { data, ready };
}

type IconGridProps = {
  library: IconSetId;
  query: string;
  selected?: string | null;
  variant?: RemixVariant;
  limit?: number;
  onSelect: (token: string) => void;
};

export function IconLibraryGrid({
  library,
  query,
  selected,
  variant = "line",
  limit,
  onSelect,
}: IconGridProps) {
  const { t } = useTranslation();
  const { data, ready } = useIconSet(library, variant);

  useEffect(() => {
    loadIconSet(
      library,
      library === "remix" ? { variant, includeCategories: true } : undefined,
    ).catch(() => {
      // Error surfaces as an empty grid; a re-mount retries the chunk.
    });
  }, [library, variant]);

  const normalized = query.trim().toLowerCase();

  const sections = useMemo(() => {
    if (!data) {
      return [];
    }

    const matchesVariant = (name: string) => {
      if (library !== "remix") {
        return true;
      }
      return variant === "fill"
        ? name.endsWith("-fill")
        : !name.endsWith("-fill");
    };

    const filterNames = (names: string[]) => {
      const filtered = names.filter(matchesVariant);
      if (!normalized) {
        return filtered;
      }
      return filtered.filter((name) => name.toLowerCase().includes(normalized));
    };

    const categoryEntries = Object.entries(data.categories ?? {}).filter(
      ([, names]) => Array.isArray(names) && names.length > 0,
    );

    if (categoryEntries.length > 0) {
      const sections = categoryEntries
        .map(([id, names]) => ({
          id,
          label: REMIX_CATEGORY_LABELS[id] ?? id,
          names: filterNames(names),
        }))
        .filter((section) => section.names.length > 0);

      // Some icons are not part of any metadata category; keep them reachable.
      const covered = new Set(categoryEntries.flatMap(([, names]) => names));
      const leftovers = filterNames(
        Object.keys(data.icons)
          .filter((name) => !covered.has(name))
          .sort(),
      );
      if (leftovers.length > 0) {
        sections.push({ id: "others", label: "其他", names: leftovers });
      }

      return sections;
    }

    const allNames = filterNames(Object.keys(data.icons).sort());
    return allNames.length ? [{ id: "all", label: "", names: allNames }] : [];
  }, [data, library, normalized, variant]);

  if (!data || !ready) {
    return (
      <div className={classes.loading}>
        <Loader size="sm" />
      </div>
    );
  }

  const total = sections.reduce(
    (sum, section) => sum + section.names.length,
    0,
  );
  if (total === 0) {
    return <div className={classes.empty}>{t("No matching icons")}</div>;
  }

  return (
    <div>
      {sections.map((section) => (
        <div key={section.id} className={classes.section}>
          {section.label && (
            <div className={classes.sectionTitle}>
              {section.label}
              {normalized && section.names.length > 0
                ? ` · ${section.names.length}`
                : ""}
            </div>
          )}
          <SectionGrid
            names={section.names}
            limit={normalized ? 300 : limit}
            onSelect={onSelect}
            selected={selected}
            library={library}
            icons={data.icons}
            viewBox={data.viewBox}
          />
        </div>
      ))}
    </div>
  );
}

type SectionGridProps = {
  names: string[];
  limit?: number;
  onSelect: (token: string) => void;
  selected?: string | null;
  library: IconSetId;
  icons: Record<string, string>;
  viewBox: string;
};

function SectionGrid({
  names,
  limit,
  onSelect,
  selected,
  library,
  icons,
  viewBox,
}: SectionGridProps) {
  const { t } = useTranslation();
  const pageSize = limit ?? 77;
  const [visibleCount, setVisibleCount] = useState(pageSize);

  useEffect(() => {
    setVisibleCount(pageSize);
  }, [pageSize, names.length]);

  const visible = names.slice(0, visibleCount);
  const hasMore = names.length > visible.length;

  return (
    <>
      <div className={classes.grid}>
        {visible.map((name) => {
          const body = icons[name];
          if (!body) {
            return null;
          }
          const token = buildLibraryIcon(library, name);
          return (
            <button
              key={name}
              type="button"
              className={classes.cell}
              title={name}
              aria-label={name}
              data-selected={selected === token ? "true" : undefined}
              onClick={() => onSelect(token)}
            >
              <svg
                viewBox={viewBox}
                width={24}
                height={24}
                fill="currentColor"
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: body }}
              />
            </button>
          );
        })}
      </div>
      {hasMore && (
        <button
          type="button"
          className={classes.moreButton}
          onClick={() => setVisibleCount((count) => count + 200)}
        >
          {t("Show more ({{count}} remaining)", {
            count: names.length - visible.length,
          })}
        </button>
      )}
    </>
  );
}

export type FrequentIconGridProps = {
  tokens: string[];
  selected?: string | null;
  onSelect: (token: string) => void;
};

export function FrequentIconGrid({
  tokens,
  selected,
  onSelect,
}: FrequentIconGridProps) {
  const { t } = useTranslation();

  // Re-render whenever any icon set finishes loading so newly resolved SVGs appear.
  useSyncExternalStore(
    subscribeIconSets,
    () =>
      `${isIconSetLoaded("remix", { variant: "line" })}-${isIconSetLoaded("remix", { variant: "fill" })}`,
    () => "ssr",
  );

  const parsedItems = useMemo(
    () =>
      tokens
        .map((token) => ({ token, parsed: parsePageIcon(token) }))
        .filter(
          (
            item,
          ): item is {
            token: string;
            parsed: { kind: "library"; library: IconSetId; value: string };
          } => item.parsed.kind === "library",
        ),
    [tokens],
  );

  useEffect(() => {
    for (const item of parsedItems) {
      void loadIconForToken(item.parsed.library, item.parsed.value).catch(
        () => {
          // Ignore failed chunk loads; cells fall back to empty placeholders.
        },
      );
    }
  }, [parsedItems]);

  if (parsedItems.length === 0) {
    return null;
  }

  return (
    <div className={classes.section}>
      <div className={classes.sectionTitle}>{t("Frequent")}</div>
      <div className={classes.grid}>
        {parsedItems.map(({ token, parsed }) => {
          const body = lookupIconBody(parsed.library, parsed.value);
          return (
            <button
              key={token}
              type="button"
              className={classes.cell}
              title={parsed.value}
              aria-label={parsed.value}
              data-selected={selected === token ? "true" : undefined}
              onClick={() => onSelect(token)}
            >
              {body ? (
                <svg
                  viewBox={getIconViewBox(parsed.library)}
                  width={24}
                  height={24}
                  fill="currentColor"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: body }}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export type CustomIcon = {
  fileName: string;
  createdAt?: string;
};

type CustomIconGridProps = {
  icons: CustomIcon[];
  loading?: boolean;
  query: string;
  selected?: string | null;
  onSelect: (token: string) => void;
};

export function CustomIconGrid({
  icons,
  loading,
  query,
  selected,
  onSelect,
}: CustomIconGridProps) {
  const { t } = useTranslation();
  const normalized = query.trim().toLowerCase();

  const visible = useMemo(
    () =>
      normalized
        ? icons.filter((icon) =>
            icon.fileName.toLowerCase().includes(normalized),
          )
        : icons,
    [icons, normalized],
  );

  if (loading) {
    return (
      <div className={classes.loading}>
        <Loader size="sm" />
      </div>
    );
  }

  if (visible.length === 0) {
    return (
      <div className={classes.empty}>
        {icons.length === 0
          ? t("No custom icons yet. Switch to the Upload tab to add one.")
          : t("No matching icons")}
      </div>
    );
  }

  return (
    <div className={classes.grid}>
      {visible.map((icon) => {
        const token = buildImageIcon(icon.fileName);
        return (
          <button
            key={icon.fileName}
            type="button"
            className={classes.cell}
            title={icon.fileName}
            aria-label={icon.fileName}
            data-selected={selected === token ? "true" : undefined}
            onClick={() => onSelect(token)}
          >
            <img
              src={getPageIconImageUrl(icon.fileName)}
              alt=""
              loading="lazy"
            />
          </button>
        );
      })}
    </div>
  );
}
