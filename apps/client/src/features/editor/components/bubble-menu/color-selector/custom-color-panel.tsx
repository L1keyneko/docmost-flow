import { FC } from "react";
import { IconChevronLeft } from "@tabler/icons-react";
import {
  ActionIcon,
  Button,
  ColorPicker,
  Group,
  Text,
  TextInput,
  rem,
  useComputedColorScheme,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import classes from "../color-selector.module.css";
import {
  blendOver,
  getCheckColor,
  parseCssColor,
  toCssColor,
  toRgbaColor,
} from "./color-utils";

interface CustomColorPanelProps {
  customColor: string;
  hexValue: string;
  alpha: number;
  onBack: () => void;
  onPickerChange: (hex: string, alpha: number) => void;
  onHexChange: (value: string) => void;
  onConfirm: () => void;
}

export const CustomColorPanel: FC<CustomColorPanelProps> = ({
  customColor,
  hexValue,
  alpha,
  onBack,
  onPickerChange,
  onHexChange,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const colorScheme = useComputedColorScheme("light", {
    getInitialValueInEffect: true,
  });

  const customPreviewColor = toCssColor(customColor, alpha);
  const confirmTextColor = getCheckColor(
    alpha >= 100
      ? customColor
      : blendOver(
          customColor,
          alpha,
          colorScheme === "dark" ? "#242424" : "#FFFFFF",
        ),
  );

  return (
    <div className={classes.customPanel}>
      <Group gap={rem(4)} wrap="nowrap" className={classes.customHeader}>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="sm"
          aria-label={t("Back")}
          onClick={onBack}
        >
          <IconChevronLeft size={16} />
        </ActionIcon>
        <Text size="sm" fw={600}>
          {t("Custom color")}
        </Text>
      </Group>

      <ColorPicker
        format="rgba"
        value={toRgbaColor(customColor, alpha)}
        onChange={(value) => {
          const parsed = parseCssColor(value);
          if (!parsed) return;
          onPickerChange(parsed.hex, parsed.alpha);
        }}
        fullWidth
        size="sm"
        swatches={[]}
        alphaLabel={t("Opacity")}
      />

      <div className={classes.alphaRow}>
        <Text size="xs" className={classes.alphaLabel}>
          {t("Opacity")}
        </Text>
        <Text size="xs" className={classes.alphaValue}>
          {alpha}%
        </Text>
      </div>

      <TextInput
        size="xs"
        value={hexValue}
        onChange={(event) => onHexChange(event.currentTarget.value)}
        placeholder="#000000"
        leftSection={
          <span
            className={classes.hexPreview}
            style={{ backgroundColor: customPreviewColor }}
          />
        }
        aria-label={t("Custom color")}
      />

      <Button
        size="xs"
        fullWidth
        onClick={onConfirm}
        style={{
          backgroundColor: customPreviewColor,
          color: confirmTextColor,
        }}
      >
        {t("Confirm")}
      </Button>
    </div>
  );
};
