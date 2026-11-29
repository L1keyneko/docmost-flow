import { FC, useCallback, useEffect, useState } from "react";
import { IconBackground, IconChevronDown } from "@tabler/icons-react";
import { Group, Popover, Tooltip, rem } from "@mantine/core";
import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import { isEditorReady } from "@docmost/editor-ext";
import classes from "./color-selector.module.css";
import {
  ColorTarget,
  PALETTE_COLORS,
  RECENT_COLORS_LIMIT,
  isLightColor,
  isSameColor,
  normalizeHexColor,
  parseCssColor,
  persistLastColor,
  persistRecentColors,
  readLastColor,
  readRecentColors,
  subscribeColorStore,
  toCssColor,
} from "./color-selector/color-utils";
import { ColorPalettePanel } from "./color-selector/color-palette-panel";
import { CustomColorPanel } from "./color-selector/custom-color-panel";

export type { ColorTarget };
export { PALETTE_COLORS };

interface ColorSelectorProps {
  editor: Editor | null;
  target: ColorTarget;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ColorSelector: FC<ColorSelectorProps> = ({
  editor,
  target,
  isOpen,
  onOpenChange,
}) => {
  const { t } = useTranslation();
  const isText = target === "text";
  const label = isText ? t("Text color") : t("Background color");

  const [lastColor, setLastColor] = useState<string>(() =>
    readLastColor(target),
  );
  const [recentColors, setRecentColors] = useState<string[]>(() =>
    readRecentColors(target),
  );
  const [view, setView] = useState<"palette" | "custom">("palette");
  const [customColor, setCustomColor] = useState<string>("#2563EB");
  const [hexValue, setHexValue] = useState<string>("#2563EB");
  const [alpha, setAlpha] = useState<number>(100);

  const activeColor = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => {
      if (!currentEditor) return "";
      const attrs = isText
        ? currentEditor.getAttributes("textStyle")
        : currentEditor.getAttributes("highlight");
      return (attrs?.color as string) || "";
    },
  });

  // Keep the stored color in sync across bubble/fixed toolbars and target changes.
  useEffect(() => {
    const sync = () => {
      setLastColor(readLastColor(target));
      setRecentColors(readRecentColors(target));
    };
    sync();
    return subscribeColorStore(target, sync);
  }, [target]);

  const applyColor = useCallback(
    (color: string) => {
      if (!isEditorReady(editor)) return;
      if (isText) {
        if (!color) {
          editor.chain().focus().unsetColor().run();
        } else {
          editor.chain().focus().setColor(color).run();
        }
      } else if (!color) {
        editor.chain().focus().unsetHighlight().run();
      } else {
        editor
          .chain()
          .focus()
          .setMark("highlight", { color, colorName: "" })
          .run();
      }
      setLastColor(color);
      persistLastColor(target, color);
      onOpenChange(false);
    },
    [editor, isText, onOpenChange, target],
  );

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (open) setView("palette");
      onOpenChange(open);
    },
    [onOpenChange],
  );

  const openCustomView = useCallback(() => {
    const stored = parseCssColor(lastColor) || parseCssColor(activeColor);
    const initial = stored?.hex || (isText ? "#2563EB" : "#FAF594");
    setCustomColor(initial);
    setHexValue(initial);
    setAlpha(stored?.alpha ?? 100);
    setView("custom");
  }, [activeColor, isText, lastColor]);

  const applyCustomColor = useCallback(() => {
    const base = normalizeHexColor(hexValue);
    if (!base) return;
    const color = toCssColor(base, alpha);
    const next = [
      color,
      ...recentColors.filter((item) => !isSameColor(item, color)),
    ].slice(0, RECENT_COLORS_LIMIT);
    setRecentColors(next);
    persistRecentColors(target, next);
    applyColor(color);
  }, [applyColor, alpha, hexValue, recentColors, target]);

  const handleHexChange = useCallback((value: string) => {
    setHexValue(value);
    const normalized = normalizeHexColor(value);
    if (normalized) setCustomColor(normalized);
  }, []);

  const handlePickerChange = useCallback((hex: string, nextAlpha: number) => {
    setCustomColor(hex);
    setHexValue(hex);
    setAlpha(nextAlpha);
  }, []);

  const trigger = (
    <Group gap={0} wrap="nowrap" className={classes.triggerGroup}>
      <Tooltip label={label} withArrow>
        <button
          type="button"
          className={classes.iconButton}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => applyColor(lastColor)}
          aria-label={label}
        >
          {isText ? (
            <span className={classes.textGlyph}>A</span>
          ) : (
            <IconBackground size={16} stroke={2} />
          )}
          <span
            className={clsx(
              classes.iconUnderline,
              !lastColor && classes.iconUnderlineEmpty,
              lastColor && isLightColor(lastColor) && classes.iconUnderlineLight,
            )}
            style={{ backgroundColor: lastColor || "transparent" }}
          />
        </button>
      </Tooltip>

      <Popover.Target>
        <button
          type="button"
          className={classes.chevronButton}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onOpenChange(!isOpen)}
          aria-label={label}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
        >
          <IconChevronDown size={12} stroke={2.4} />
        </button>
      </Popover.Target>
    </Group>
  );

  return (
    <Popover
      opened={isOpen}
      onChange={handleOpenChange}
      position="bottom-start"
      offset={6}
      width={rem(286)}
      shadow="md"
      trapFocus
      withinPortal
    >
      {trigger}

      <Popover.Dropdown className={classes.dropdown}>
        {view === "palette" ? (
          <ColorPalettePanel
            activeColor={activeColor}
            recentColors={recentColors}
            onApplyColor={applyColor}
            onOpenCustom={openCustomView}
          />
        ) : (
          <CustomColorPanel
            customColor={customColor}
            hexValue={hexValue}
            alpha={alpha}
            onBack={() => setView("palette")}
            onPickerChange={handlePickerChange}
            onHexChange={handleHexChange}
            onConfirm={applyCustomColor}
          />
        )}
      </Popover.Dropdown>
    </Popover>
  );
};
