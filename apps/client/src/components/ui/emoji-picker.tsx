import React, { ReactNode, useState } from "react";
import { ActionIcon, Button, Popover, TextInput } from "@mantine/core";
import { useDisclosure, useWindowEvent } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { IconSearch } from "@tabler/icons-react";
import { EmojiGrid } from "@/features/page/components/document-icon-picker/emoji-grid";
import { pushFrequentEmoji } from "@/features/page/components/document-icon-picker/emoji-utils";
import classes from "@/features/page/components/document-icon-picker/document-icon-picker.module.css";

export interface EmojiPickerInterface {
  onEmojiSelect: (emoji: { native: string }) => void;
  icon: ReactNode;
  removeEmojiAction?: () => void;
  readOnly: boolean;
  actionIconProps?: {
    size?: string;
    variant?: string;
    c?: string;
    tabIndex?: number;
  };
}

/**
 * Compact emoji-only picker used by callouts, templates and announcements.
 * Page icons use `DocumentIconPicker` instead (emoji + icon libraries + upload).
 */
function EmojiPicker({
  onEmojiSelect,
  icon,
  removeEmojiAction,
  readOnly,
  actionIconProps,
}: EmojiPickerInterface) {
  const { t } = useTranslation();
  const [opened, handlers] = useDisclosure(false);
  const [query, setQuery] = useState("");

  useWindowEvent("keydown", (event) => {
    if (opened && event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      handlers.close();
    }
  });

  const handleSelect = (char: string) => {
    pushFrequentEmoji(char);
    onEmojiSelect({ native: char });
    handlers.close();
  };

  const handleRemoveEmoji = () => {
    removeEmojiAction?.();
    handlers.close();
  };

  return (
    <Popover
      opened={opened}
      onClose={handlers.close}
      width={336}
      position="bottom"
      disabled={readOnly}
      closeOnEscape={true}
      trapFocus={false}
    >
      <Popover.Target>
        <ActionIcon
          c={actionIconProps?.c || "gray"}
          variant={actionIconProps?.variant || "transparent"}
          size={actionIconProps?.size}
          tabIndex={actionIconProps?.tabIndex}
          onClick={handlers.toggle}
          aria-label={t("Pick emoji")}
          aria-haspopup="dialog"
          aria-expanded={opened}
        >
          {icon}
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown p={0}>
        <div style={{ width: 320 }}>
          <div className={classes.search}>
            <TextInput
              size="xs"
              className={classes.searchInput}
              placeholder={t("Filter…")}
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              leftSection={<IconSearch size={14} stroke={1.6} />}
              leftSectionWidth={30}
              radius="xl"
              variant="default"
            />
          </div>

          <div className={classes.body} style={{ height: 320 }}>
            <EmojiGrid query={query} onSelect={handleSelect} />
          </div>

          {removeEmojiAction && (
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                padding: "8px 12px",
                borderTop: "1px solid var(--mantine-color-default-border)",
              }}
            >
              <Button
                variant="default"
                c="gray"
                size="xs"
                onClick={handleRemoveEmoji}
              >
                {t("Remove")}
              </Button>
            </div>
          )}
        </div>
      </Popover.Dropdown>
    </Popover>
  );
}

export default EmojiPicker;
