import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import classes from "./document-icon-picker.module.css";
import {
  PageIconLibraryMetadata,
  PageIconRecord,
} from "./icon-service";
import { buildImageIcon, getPageIconImageUrl } from "./icon-token";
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
import { useDragScroll } from "./use-drag-scroll";

type ContextMenuState =
  | { kind: "category"; categoryId: string; x: number; y: number }
  | {
      kind: "icon";
      fileName: string;
      x: number;
      y: number;
      anchorX: number;
      anchorY: number;
    };

type IconRenamePopoverState = {
  fileName: string;
  x: number;
  y: number;
  value: string;
};

type CustomIconPanelProps = {
  pickerRef: React.RefObject<HTMLDivElement | null>;
  icons: PageIconRecord[];
  loading: boolean;
  metadata: PageIconLibraryMetadata;
  activeCategory: string;
  query: string;
  selected?: string | null;
  onActiveCategoryChange: (categoryId: string) => void;
  onMetadataChange: (next: PageIconLibraryMetadata) => void;
  onDeleteIcon: (fileName: string) => void;
  onSelect: (token: string) => void;
};

export function CustomIconPanel({
  pickerRef,
  icons,
  loading,
  metadata,
  activeCategory,
  query,
  selected,
  onActiveCategoryChange,
  onMetadataChange,
  onDeleteIcon,
  onSelect,
}: CustomIconPanelProps) {
  const { t } = useTranslation();
  const categoryDragScroll = useDragScroll();
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [renamingCategoryId, setRenamingCategoryId] = useState<string | null>(
    null,
  );
  const [renamingCategoryValue, setRenamingCategoryValue] = useState("");
  const [renamingIcon, setRenamingIcon] =
    useState<IconRenamePopoverState | null>(null);

  const [draggingFileName, setDraggingFileName] = useState<string | null>(null);
  const [dropIconTarget, setDropIconTarget] = useState<{
    fileName: string;
    position: "before" | "after";
  } | null>(null);
  const [dropCategoryId, setDropCategoryId] = useState<string | null>(null);

  const categoryInputRef = useRef<HTMLInputElement | null>(null);
  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const iconRenameRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (renamingCategoryId) {
      categoryInputRef.current?.focus();
      categoryInputRef.current?.select();
    }
  }, [renamingCategoryId]);

  useEffect(() => {
    if (renamingIcon) {
      iconInputRef.current?.focus();
      iconInputRef.current?.select();
    }
  }, [renamingIcon?.fileName]);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (
        contextMenuRef.current &&
        contextMenuRef.current.contains(event.target as Node)
      ) {
        return;
      }
      setContextMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setContextMenu(null);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [contextMenu]);

  const orderedIcons = useMemo(
    () => getOrderedCustomIcons(icons, metadata),
    [icons, metadata],
  );

  const normalized = query.trim().toLowerCase();

  const visibleIcons = useMemo(() => {
    const byCategory =
      activeCategory === ALL_CATEGORY_ID
        ? orderedIcons
        : orderedIcons.filter(
            (icon) => metadata.icons[icon.fileName]?.categoryId === activeCategory,
          );

    if (!normalized) {
      return byCategory;
    }

    return byCategory.filter((icon) => {
      const displayName = getIconDisplayName(icon.fileName, metadata);
      return (
        displayName.toLowerCase().includes(normalized) ||
        icon.fileName.toLowerCase().includes(normalized)
      );
    });
  }, [activeCategory, metadata, normalized, orderedIcons]);

  const getRelativePosition = (clientX: number, clientY: number) => {
    const rect = pickerRef.current?.getBoundingClientRect();
    if (!rect) {
      return { x: 12, y: 12 };
    }
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  };

  const clampMenuPosition = (x: number, y: number) => {
    const rect = pickerRef.current?.getBoundingClientRect();
    const width = rect?.width ?? 424;
    const height = rect?.height ?? 440;
    const menuWidth = 116;
    const menuHeight = 76;
    return {
      x: Math.max(8, Math.min(x, width - menuWidth - 8)),
      y: Math.max(8, Math.min(y, height - menuHeight - 8)),
    };
  };

  const handleAddCategory = () => {
    setContextMenu(null);
    const { metadata: nextMeta } = addCustomCategory(metadata);
    onMetadataChange(nextMeta);
  };

  const commitCategoryRename = () => {
    if (!renamingCategoryId) {
      return;
    }
    const targetId = renamingCategoryId;
    const value = renamingCategoryValue;
    setRenamingCategoryId(null);
    if (value.trim()) {
      onMetadataChange(renameCustomCategory(metadata, targetId, value));
    }
  };

  const commitIconRename = () => {
    if (!renamingIcon) {
      return;
    }
    const target = renamingIcon;
    setRenamingIcon(null);
    if (target.value.trim()) {
      onMetadataChange(renameCustomIcon(metadata, target.fileName, target.value));
    }
  };

  const handleCategoryContextMenu = (
    event: React.MouseEvent,
    categoryId: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const rel = getRelativePosition(event.clientX, event.clientY);
    const clamped = clampMenuPosition(rel.x, rel.y);
    setRenamingIcon(null);
    setContextMenu({
      kind: "category",
      categoryId,
      x: clamped.x,
      y: clamped.y,
    });
  };

  const handleIconContextMenu = (
    event: React.MouseEvent<HTMLButtonElement>,
    fileName: string,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    const pickerRect = pickerRef.current?.getBoundingClientRect();
    const buttonRect = event.currentTarget.getBoundingClientRect();
    const rel = getRelativePosition(event.clientX, event.clientY);
    const clamped = clampMenuPosition(rel.x, rel.y);

    const anchorX = pickerRect
      ? buttonRect.left - pickerRect.left + buttonRect.width / 2
      : rel.x;
    const anchorY = pickerRect ? buttonRect.top - pickerRect.top : rel.y;

    setRenamingCategoryId(null);
    setContextMenu({
      kind: "icon",
      fileName,
      x: clamped.x,
      y: clamped.y,
      anchorX,
      anchorY,
    });
  };

  const startIconRename = (
    fileName: string,
    anchorX: number,
    anchorY: number,
  ) => {
    const pickerWidth = pickerRef.current?.getBoundingClientRect().width ?? 424;
    const popoverWidth = 172;
    const x = Math.max(
      8,
      Math.min(anchorX - popoverWidth / 2, pickerWidth - popoverWidth - 8),
    );
    const y = Math.max(8, anchorY - 40);
    setRenamingIcon({
      fileName,
      x,
      y,
      value: getIconDisplayName(fileName, metadata),
    });
  };

  const clearDragState = () => {
    setDraggingFileName(null);
    setDropIconTarget(null);
    setDropCategoryId(null);
  };

  const handleIconDropOnIcon = (
    event: React.DragEvent,
    targetFileName: string,
  ) => {
    event.preventDefault();
    const sourceFileName =
      draggingFileName || event.dataTransfer.getData("text/plain");
    const position =
      dropIconTarget?.fileName === targetFileName
        ? dropIconTarget.position
        : "before";
    clearDragState();

    if (!sourceFileName || sourceFileName === targetFileName) {
      return;
    }

    const next = reorderCustomIcons(
      icons,
      metadata,
      sourceFileName,
      targetFileName,
      position,
    );
    if (next !== metadata) {
      onMetadataChange(next);
    }
  };

  const handleIconDropOnCategory = (
    event: React.DragEvent,
    targetCategoryId: string,
  ) => {
    event.preventDefault();
    const sourceFileName =
      draggingFileName || event.dataTransfer.getData("text/plain");
    clearDragState();

    if (!sourceFileName) {
      return;
    }

    const next = moveCustomIconToCategoryTop(
      icons,
      metadata,
      sourceFileName,
      targetCategoryId,
    );
    onMetadataChange(next);
    onActiveCategoryChange(targetCategoryId);
  };

  return (
    <>
      <div className={classes.categoryBar} {...categoryDragScroll}>
        <button
          type="button"
          className={classes.segment}
          data-active={activeCategory === ALL_CATEGORY_ID ? "true" : undefined}
          data-drop-target={
            dropCategoryId === ALL_CATEGORY_ID ? "true" : undefined
          }
          onClick={() => onActiveCategoryChange(ALL_CATEGORY_ID)}
          onDragOver={(event) => {
            if (!draggingFileName) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            setDropCategoryId(ALL_CATEGORY_ID);
            setDropIconTarget(null);
          }}
          onDragLeave={() => {
            if (dropCategoryId === ALL_CATEGORY_ID) {
              setDropCategoryId(null);
            }
          }}
          onDrop={(event) => handleIconDropOnCategory(event, ALL_CATEGORY_ID)}
        >
          {t("All")}
        </button>

        {metadata.categories.map((category) => {
          if (renamingCategoryId === category.id) {
            return (
              <input
                key={category.id}
                ref={categoryInputRef}
                type="text"
                className={classes.categoryRenameInput}
                value={renamingCategoryValue}
                onChange={(event) =>
                  setRenamingCategoryValue(event.currentTarget.value)
                }
                onBlur={commitCategoryRename}
                onKeyDown={(event) => {
                  event.stopPropagation();
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitCategoryRename();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    setRenamingCategoryId(null);
                  }
                }}
              />
            );
          }

          return (
            <button
              key={category.id}
              type="button"
              className={classes.segment}
              data-active={activeCategory === category.id ? "true" : undefined}
              data-drop-target={
                dropCategoryId === category.id ? "true" : undefined
              }
              onClick={() => onActiveCategoryChange(category.id)}
              onContextMenu={(event) =>
                handleCategoryContextMenu(event, category.id)
              }
              onDragOver={(event) => {
                if (!draggingFileName) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDropCategoryId(category.id);
                setDropIconTarget(null);
              }}
              onDragLeave={() => {
                if (dropCategoryId === category.id) {
                  setDropCategoryId(null);
                }
              }}
              onDrop={(event) => handleIconDropOnCategory(event, category.id)}
            >
              {category.name}
            </button>
          );
        })}

        <button
          type="button"
          className={classes.addCategoryButton}
          aria-label="Add category"
          title="Add category"
          onClick={handleAddCategory}
        >
          <IconPlus size={14} stroke={1.8} />
        </button>
      </div>

      <div className={classes.body}>
        {loading ? (
          <div className={classes.loading}>
            <Loader size="sm" />
          </div>
        ) : visibleIcons.length === 0 ? (
          <div className={classes.empty}>
            {icons.length === 0
              ? t("No custom icons yet. Switch to the Upload tab to add one.")
              : t("No matching icons")}
          </div>
        ) : (
          <div className={classes.grid} style={{ marginTop: 8 }}>
            {visibleIcons.map((icon) => {
              const token = buildImageIcon(icon.fileName);
              const displayName = getIconDisplayName(icon.fileName, metadata);
              const isDragging = draggingFileName === icon.fileName;
              const dropIndicator =
                dropIconTarget?.fileName === icon.fileName
                  ? dropIconTarget.position
                  : undefined;

              return (
                <button
                  key={icon.fileName}
                  type="button"
                  draggable
                  className={classes.cell}
                  title={displayName}
                  aria-label={displayName}
                  data-selected={selected === token ? "true" : undefined}
                  data-dragging={isDragging ? "true" : undefined}
                  data-drop-position={dropIndicator}
                  onClick={() => onSelect(token)}
                  onContextMenu={(event) =>
                    handleIconContextMenu(event, icon.fileName)
                  }
                  onDragStart={(event) => {
                    setContextMenu(null);
                    setRenamingIcon(null);
                    setDraggingFileName(icon.fileName);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", icon.fileName);
                  }}
                  onDragOver={(event) => {
                    if (
                      !draggingFileName ||
                      draggingFileName === icon.fileName
                    ) {
                      return;
                    }
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    const rect = event.currentTarget.getBoundingClientRect();
                    const position =
                      event.clientX - rect.left > rect.width / 2
                        ? "after"
                        : "before";
                    setDropCategoryId(null);
                    setDropIconTarget({
                      fileName: icon.fileName,
                      position,
                    });
                  }}
                  onDragLeave={() => {
                    if (dropIconTarget?.fileName === icon.fileName) {
                      setDropIconTarget(null);
                    }
                  }}
                  onDrop={(event) => handleIconDropOnIcon(event, icon.fileName)}
                  onDragEnd={clearDragState}
                >
                  <img
                    src={getPageIconImageUrl(icon.fileName)}
                    alt=""
                    loading="lazy"
                    draggable={false}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {contextMenu && (
        <div
          ref={contextMenuRef}
          className={classes.contextMenu}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          role="menu"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            className={classes.contextMenuItem}
            onClick={() => {
              if (contextMenu.kind === "category") {
                const target = metadata.categories.find(
                  (c) => c.id === contextMenu.categoryId,
                );
                setContextMenu(null);
                if (target) {
                  setRenamingCategoryId(target.id);
                  setRenamingCategoryValue(target.name);
                }
              } else {
                const { fileName, anchorX, anchorY } = contextMenu;
                setContextMenu(null);
                startIconRename(fileName, anchorX, anchorY);
              }
            }}
          >
            {t("Rename")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={classes.contextMenuItemDanger}
            onClick={() => {
              if (contextMenu.kind === "category") {
                const categoryId = contextMenu.categoryId;
                setContextMenu(null);
                onMetadataChange(deleteCustomCategory(metadata, categoryId));
                if (activeCategory === categoryId) {
                  onActiveCategoryChange(ALL_CATEGORY_ID);
                }
              } else {
                const fileName = contextMenu.fileName;
                setContextMenu(null);
                onDeleteIcon(fileName);
              }
            }}
          >
            {t("Delete")}
          </button>
        </div>
      )}

      {renamingIcon && (
        <div
          ref={iconRenameRef}
          className={classes.iconRenamePopover}
          style={{ left: renamingIcon.x, top: renamingIcon.y }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <input
            ref={iconInputRef}
            type="text"
            className={classes.iconRenameInput}
            placeholder={t("Rename")}
            value={renamingIcon.value}
            onChange={(event) => {
              const nextValue = event.currentTarget.value;
              setRenamingIcon((prev) =>
                prev ? { ...prev, value: nextValue } : null,
              );
            }}
            onBlur={commitIconRename}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter") {
                event.preventDefault();
                commitIconRename();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setRenamingIcon(null);
              }
            }}
          />
        </div>
      )}
    </>
  );
}
