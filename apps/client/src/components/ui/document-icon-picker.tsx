import React, { ReactNode, Suspense, lazy, useCallback } from "react";
import { ActionIcon, Popover } from "@mantine/core";
import { useDisclosure, useWindowEvent } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import { PageIcon } from "@/features/page/components/page-icon";

// The panel pulls in the emoji dataset and both icon libraries, so keep it in
// its own chunk and only load it when the picker is actually opened.
const loadPanel = () =>
  import("@/features/page/components/document-icon-picker/document-icon-picker-panel");

const Panel = lazy(loadPanel);

export interface DocumentIconPickerProps {
  icon?: string | null;
  isBase?: boolean;
  readOnly?: boolean;
  trigger?: ReactNode;
  triggerSize?: number;
  actionIconProps?: {
    size?: string;
    variant?: string;
    c?: string;
    tabIndex?: number;
  };
  onIconSelect: (icon: string) => void;
  onRemove?: () => void;
}

function DocumentIconPicker({
  icon,
  isBase,
  readOnly,
  trigger,
  triggerSize = 18,
  actionIconProps,
  onIconSelect,
  onRemove,
}: DocumentIconPickerProps) {
  const { t } = useTranslation();
  const [opened, handlers] = useDisclosure(false);

  useWindowEvent("keydown", (event) => {
    if (opened && event.key === "Escape") {
      // The editor also listens for Escape (e.g. to exit selection mode).
      event.stopPropagation();
      handlers.close();
    }
  });

  const handlePrefetch = useCallback(() => {
    void loadPanel();
  }, []);

  const handleSelect = (nextIcon: string) => {
    onIconSelect(nextIcon);
  };

  const handleRemove = () => {
    onRemove?.();
    handlers.close();
  };

  return (
    <Popover
      opened={opened}
      onChange={(nextOpened) => {
        if (!nextOpened) {
          handlers.close();
        }
      }}
      onClose={handlers.close}
      onDismiss={handlers.close}
      position="bottom-start"
      width={424}
      offset={6}
      shadow="none"
      withinPortal
      disabled={readOnly}
      closeOnClickOutside
      closeOnEscape
    >
      <Popover.Target>
        <ActionIcon
          c={actionIconProps?.c || "gray"}
          variant={actionIconProps?.variant || "transparent"}
          size={actionIconProps?.size}
          tabIndex={actionIconProps?.tabIndex}
          onClick={handlers.toggle}
          onMouseEnter={handlePrefetch}
          onFocus={handlePrefetch}
          aria-label={t("Pick icon")}
          aria-haspopup="dialog"
          aria-expanded={opened}
        >
          {trigger ?? (
            <PageIcon icon={icon} isBase={isBase} size={triggerSize} />
          )}
        </ActionIcon>
      </Popover.Target>

      <Popover.Dropdown
        p={0}
        style={{
          border: "none",
          background: "transparent",
          boxShadow: "none",
        }}
      >
        {opened && (
          <Suspense fallback={null}>
            <Panel
              icon={icon}
              onSelect={handleSelect}
              onRemove={icon ? handleRemove : undefined}
            />
          </Suspense>
        )}
      </Popover.Dropdown>
    </Popover>
  );
}

export default DocumentIconPicker;
export { DocumentIconPicker };
