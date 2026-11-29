import { FC, KeyboardEvent, useRef } from "react";
import { IconCheck, IconChevronRight, IconPalette } from "@tabler/icons-react";
import { Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import clsx from "clsx";
import classes from "../color-selector.module.css";
import {
  PALETTE_COLORS,
  PALETTE_COLUMNS,
  getCheckColor,
  isLightColor,
  isSameColor,
} from "./color-utils";

interface ColorPalettePanelProps {
  activeColor: string;
  recentColors: string[];
  onApplyColor: (color: string) => void;
  onOpenCustom: () => void;
}

export const ColorPalettePanel: FC<ColorPalettePanelProps> = ({
  activeColor,
  recentColors,
  onApplyColor,
  onOpenCustom,
}) => {
  const { t } = useTranslation();
  const gridRef = useRef<HTMLDivElement>(null);

  const focusSwatch = (index: number) => {
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-color-index="${index}"]`)
      ?.focus();
  };

  const handleSwatchKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const last = PALETTE_COLORS.length - 1;
    let next = index;
    if (e.key === "ArrowRight") {
      next = Math.min(index + 1, last);
    } else if (e.key === "ArrowLeft") {
      next = Math.max(index - 1, 0);
    } else if (e.key === "ArrowDown") {
      next = Math.min(index + PALETTE_COLUMNS, last);
    } else if (e.key === "ArrowUp") {
      next = Math.max(index - PALETTE_COLUMNS, 0);
    } else {
      return;
    }
    e.preventDefault();
    if (next !== index) focusSwatch(next);
  };

  return (
    <div className={classes.panel} onMouseDown={(e) => e.preventDefault()}>
      <button
        type="button"
        className={classes.quickColor}
        aria-pressed={!activeColor}
        onClick={() => onApplyColor("")}
      >
        <span className={classes.noFillSwatch} aria-hidden />
        <span className={classes.quickColorLabel}>{t("No fill")}</span>
        {!activeColor && (
          <IconCheck
            size={14}
            stroke={2.2}
            className={classes.quickColorCheck}
          />
        )}
      </button>

      <div className={classes.palette} ref={gridRef}>
        {PALETTE_COLORS.map((color, index) => {
          const selected = isSameColor(activeColor, color);
          return (
            <button
              key={`${color}-${index}`}
              type="button"
              data-color-index={index}
              className={clsx(
                classes.swatch,
                isLightColor(color) && classes.swatchLight,
              )}
              style={{ backgroundColor: color }}
              aria-label={color}
              aria-pressed={selected}
              onClick={() => onApplyColor(color)}
              onKeyDown={(e) => handleSwatchKeyDown(e, index)}
            >
              {selected && (
                <IconCheck
                  size={12}
                  stroke={3}
                  color={getCheckColor(color)}
                />
              )}
            </button>
          );
        })}
      </div>

      <div className={classes.recentSection}>
        <Text size="xs" className={classes.recentTitle}>
          {t("Recent custom colors")}
        </Text>
        {recentColors.length > 0 ? (
          <div className={classes.recentRow}>
            {recentColors.map((color, index) => {
              const selected = isSameColor(activeColor, color);
              return (
                <button
                  key={`${color}-${index}`}
                  type="button"
                  className={clsx(
                    classes.swatch,
                    classes.recentSwatch,
                    isLightColor(color) && classes.swatchLight,
                  )}
                  style={{ backgroundColor: color }}
                  aria-label={color}
                  aria-pressed={selected}
                  onClick={() => onApplyColor(color)}
                >
                  {selected && (
                    <IconCheck
                      size={12}
                      stroke={3}
                      color={getCheckColor(color)}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <Text size="xs" className={classes.emptyText}>
            {t("None yet")}
          </Text>
        )}
      </div>

      <button
        type="button"
        className={classes.moreColor}
        onClick={onOpenCustom}
      >
        <IconPalette size={16} stroke={1.8} />
        <span className={classes.moreColorLabel}>{t("Custom color")}</span>
        <IconChevronRight size={14} stroke={2} />
      </button>
    </div>
  );
};
