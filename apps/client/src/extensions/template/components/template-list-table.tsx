import {
  ActionIcon,
  Badge,
  Button,
  Group,
  Menu,
  Table,
  Text,
  UnstyledButton,
} from "@mantine/core";
import {
  IconDots,
  IconFileDots,
  IconLayoutGrid,
  IconPencil,
  IconTemplate,
  IconTrash,
  IconUserEdit,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { CustomAvatar } from "@/components/ui/custom-avatar.tsx";
import DocumentIconPicker from "@/components/ui/document-icon-picker";
import { EmptyState } from "@/components/ui/empty-state.tsx";
import PageListSkeleton from "@/components/ui/page-list-skeleton.tsx";
import { PageIcon } from "@/features/page/components/page-icon";
import { getInitialsColor } from "@/lib/get-initials-color.ts";
import { formattedDate } from "@/lib/time.ts";
import rowClasses from "@/components/ui/clickable-table-row.module.css";
import type { CustomTemplate } from "../types/custom-template.types";

export type TemplateListVariant = "all" | "workspace" | "space" | "mine";

function TemplateEmptyState({
  variant,
  hasSpaceFilter,
}: {
  variant: TemplateListVariant;
  hasSpaceFilter: boolean;
}) {
  const { t } = useTranslation();

  if (variant === "space" && !hasSpaceFilter) {
    return (
      <EmptyState
        icon={IconLayoutGrid}
        title={t("Select the space this template belongs to")}
        description={t("Templates belonging to a space will appear here.")}
      />
    );
  }

  if (variant === "workspace") {
    return (
      <EmptyState
        icon={IconFileDots}
        title={t("No workspace templates")}
        description={t("Templates available in all spaces will appear here.")}
      />
    );
  }

  if (variant === "space") {
    return (
      <EmptyState
        icon={IconTemplate}
        title={t("No space templates")}
        description={t("Templates in this space will appear here.")}
      />
    );
  }

  if (variant === "mine") {
    return (
      <EmptyState
        icon={IconUserEdit}
        title={t("No templates created")}
        description={t("Templates you create will appear here.")}
      />
    );
  }

  return (
    <EmptyState
      icon={IconTemplate}
      title={t("No templates available")}
      description={t("An overview of all templates will appear here.")}
    />
  );
}

interface TemplateListTableProps {
  variant: TemplateListVariant;
  templates: CustomTemplate[];
  isLoading: boolean;
  isError: boolean;
  hasSpaceFilter: boolean;
  hasNextPage?: boolean;
  isFetchingNextPage: boolean;
  onFetchNextPage: () => void;
  getSpaceLabel: (template: CustomTemplate) => string;
  canManageTemplate: (template: CustomTemplate) => boolean;
  onPreview: (templateId: string) => void;
  onEdit: (templateId: string) => void;
  onDelete: (template: CustomTemplate) => void;
  onChangeIcon: (template: CustomTemplate, icon: string | null) => void;
}

export function TemplateListTable({
  variant,
  templates,
  isLoading,
  isError,
  hasSpaceFilter,
  hasNextPage,
  isFetchingNextPage,
  onFetchNextPage,
  getSpaceLabel,
  canManageTemplate,
  onPreview,
  onEdit,
  onDelete,
  onChangeIcon,
}: TemplateListTableProps) {
  const { t } = useTranslation();

  if (isLoading) {
    return <PageListSkeleton />;
  }

  if (isError) {
    return <Text>{t("Failed to fetch templates")}</Text>;
  }

  if ((variant === "space" && !hasSpaceFilter) || templates.length === 0) {
    return (
      <TemplateEmptyState variant={variant} hasSpaceFilter={hasSpaceFilter} />
    );
  }

  const showSpaceColumn = variant === "all" || variant === "mine";

  return (
    <>
      <Table.ScrollContainer minWidth={560}>
        <Table
          highlightOnHover
          verticalSpacing="sm"
          style={{ tableLayout: "fixed", width: "100%" }}
        >
          <colgroup>
            <col style={{ width: 240 }} />
            <col style={{ width: 140 }} />
            <col />
            <col style={{ width: 44 }} />
          </colgroup>
          <Table.Tbody>
            {templates.map((template) => {
              const label = getSpaceLabel(template);
              const editable = canManageTemplate(template);
              return (
                <Table.Tr key={template.id} className={rowClasses.row}>
                  <Table.Td colSpan={showSpaceColumn ? 1 : 2}>
                    <Group wrap="nowrap" gap="xs" style={{ minWidth: 0 }}>
                      {editable ? (
                        <DocumentIconPicker
                          icon={template.icon}
                          triggerSize={18}
                          actionIconProps={{
                            size: "sm",
                            variant: "subtle",
                            c: "gray",
                          }}
                          onIconSelect={(nextIcon) =>
                            onChangeIcon(template, nextIcon)
                          }
                          onRemove={() => onChangeIcon(template, null)}
                        />
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: 22,
                            height: 22,
                            flexShrink: 0,
                          }}
                        >
                          <PageIcon icon={template.icon} size={18} />
                        </span>
                      )}

                      <UnstyledButton
                        className={rowClasses.link}
                        style={{
                          minWidth: 0,
                          flex: 1,
                          textAlign: "start",
                        }}
                        onClick={() => onPreview(template.id)}
                      >
                        <Text fw={500} size="md" lineClamp={1}>
                          {template.title || t("Untitled")}
                        </Text>
                      </UnstyledButton>
                    </Group>
                  </Table.Td>

                  {showSpaceColumn && (
                    <Table.Td>
                      <Badge
                        color={getInitialsColor(label)}
                        variant="light"
                        style={{ maxWidth: "100%" }}
                      >
                        {label}
                      </Badge>
                    </Table.Td>
                  )}

                  <Table.Td>
                    {variant === "mine" ? (
                      <Group justify="flex-end" gap={6} wrap="nowrap">
                        <Text
                          size="xs"
                          c="dimmed"
                          style={{ whiteSpace: "nowrap" }}
                        >
                          {t("Updated at")}
                        </Text>
                        <Text
                          size="xs"
                          c="dimmed"
                          fw={500}
                          style={{ whiteSpace: "nowrap" }}
                        >
                          {formattedDate(new Date(template.updatedAt))}
                        </Text>
                      </Group>
                    ) : (
                      <Group justify="flex-end" gap="sm" wrap="nowrap">
                        <Text
                          size="xs"
                          c="dimmed"
                          fw={500}
                          style={{ whiteSpace: "nowrap", flexShrink: 0 }}
                        >
                          {formattedDate(new Date(template.updatedAt))}
                        </Text>
                        {template.lastUpdatedBy && (
                          <Group
                            gap={6}
                            wrap="nowrap"
                            style={{ minWidth: 0 }}
                          >
                            <CustomAvatar
                              name={template.lastUpdatedBy.name}
                              avatarUrl={template.lastUpdatedBy.avatarUrl}
                              size={24}
                              radius="xl"
                              aria-hidden="true"
                            />
                            <Text size="sm" lineClamp={1}>
                              {template.lastUpdatedBy.name || t("You")}
                            </Text>
                          </Group>
                        )}
                      </Group>
                    )}
                  </Table.Td>

                  <Table.Td style={{ textAlign: "right" }}>
                    {editable && (
                      <Menu width={150} shadow="md" withArrow>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            size="sm"
                            aria-label={t("Template menu")}
                          >
                            <IconDots size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={<IconPencil size={14} />}
                            onClick={() => onEdit(template.id)}
                          >
                            {t("Edit")}
                          </Menu.Item>
                          <Menu.Item
                            color="red"
                            leftSection={<IconTrash size={14} />}
                            onClick={() => onDelete(template)}
                          >
                            {t("Delete")}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {hasNextPage && (
        <Button
          variant="subtle"
          fullWidth
          mt="sm"
          mb="xl"
          onClick={onFetchNextPage}
          loading={isFetchingNextPage}
        >
          {t("Load more")}
        </Button>
      )}
    </>
  );
}
