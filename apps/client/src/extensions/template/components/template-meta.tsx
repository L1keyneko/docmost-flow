import { Group, Text } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useTimeAgo } from "@/hooks/use-time-ago";
import type { CustomTemplate } from "../types/custom-template.types";

interface TemplateMetaProps {
  template: CustomTemplate;
}

export default function TemplateMeta({ template }: TemplateMetaProps) {
  const { t } = useTranslation();
  const updatedAgo = useTimeAgo(template.updatedAt);

  const editorName = template.lastUpdatedBy?.name || template.creator?.name;

  return (
    <Group gap="xs" mt={4}>
      <Text size="xs" c="dimmed">
        {editorName
          ? t("Edited by {{name}} {{time}}", {
              name: editorName,
              time: updatedAgo,
            })
          : t("Updated {{date}}", { date: updatedAgo })}
      </Text>
    </Group>
  );
}
