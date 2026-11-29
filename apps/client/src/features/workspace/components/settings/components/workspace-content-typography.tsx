import { Group, SegmentedControl, Stack, Text } from "@mantine/core";
import { useAtom } from "jotai";
import { workspaceAtom } from "@/features/user/atoms/current-user-atom.ts";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { updateWorkspace } from "@/features/workspace/services/workspace-service.ts";
import { IWorkspaceUpdatePayload } from "@/features/workspace/types/workspace.types.ts";
import { notifications } from "@mantine/notifications";
import { getApiErrorMessage } from "@/lib/api-error.ts";

// Keep these in sync with the CSS fallbacks in
// apps/client/src/features/editor/styles/core.css
const DEFAULT_LINE_HEIGHT = 1.65;
const DEFAULT_PARAGRAPH_SPACING = 0.5;

const LINE_HEIGHT_OPTIONS = [
  { label: "1.5", value: "1.5" },
  { label: "1.65", value: "1.65" },
  { label: "1.8", value: "1.8" },
  { label: "2", value: "2" },
];

const PARAGRAPH_SPACING_OPTIONS = [
  { label: "0.25", value: "0.25" },
  { label: "0.5", value: "0.5" },
  { label: "0.75", value: "0.75" },
  { label: "1", value: "1" },
];

export default function WorkspaceContentTypography() {
  const { t } = useTranslation();

  return (
    <div>
      <Text size="md">{t("Content typography")}</Text>
      <Text size="sm" c="dimmed">
        {t("Applies to every page in this workspace.")}
      </Text>

      <Stack mt="sm" gap="md">
        <TypographyControl
          label={t("Line height")}
          description={t("Vertical space between lines inside a paragraph.")}
          options={LINE_HEIGHT_OPTIONS}
          defaultValue={DEFAULT_LINE_HEIGHT}
          field="contentLineHeight"
          settingKey="lineHeight"
        />
        <TypographyControl
          label={t("Paragraph spacing")}
          description={t(
            "Vertical space between paragraphs and other content blocks.",
          )}
          options={PARAGRAPH_SPACING_OPTIONS}
          defaultValue={DEFAULT_PARAGRAPH_SPACING}
          field="contentParagraphSpacing"
          settingKey="paragraphSpacing"
        />
      </Stack>
    </div>
  );
}

function TypographyControl({
  label,
  description,
  options,
  defaultValue,
  field,
  settingKey,
}: {
  label: string;
  description: string;
  options: { label: string; value: string }[];
  defaultValue: number;
  field: "contentLineHeight" | "contentParagraphSpacing";
  settingKey: "lineHeight" | "paragraphSpacing";
}) {
  const { t } = useTranslation();
  const [workspace, setWorkspace] = useAtom(workspaceAtom);
  const storedValue = workspace?.settings?.typography?.[settingKey];
  const currentValue = String(storedValue ?? defaultValue);
  const [value, setValue] = useState<string>(currentValue);

  const handleChange = async (newValue: string) => {
    const prevValue = value;
    setValue(newValue);
    const payload: IWorkspaceUpdatePayload = {};
    payload[field] = Number(newValue);
    try {
      const updatedWorkspace = await updateWorkspace(payload);
      setWorkspace(updatedWorkspace);
    } catch (err) {
      setValue(prevValue);
      notifications.show({
        message: getApiErrorMessage(err, t("Failed to update setting")),
        color: "red",
      });
    }
  };

  useEffect(() => {
    if (currentValue !== value) {
      setValue(currentValue);
    }
  }, [currentValue, value]);

  return (
    <Group justify="space-between" wrap="nowrap" gap="xl">
      <div>
        <Text size="sm" fw={500}>
          {label}
        </Text>
        <Text size="xs" c="dimmed">
          {description}
        </Text>
      </div>

      <SegmentedControl
        aria-label={label}
        value={value}
        onChange={handleChange}
        data={options}
      />
    </Group>
  );
}
