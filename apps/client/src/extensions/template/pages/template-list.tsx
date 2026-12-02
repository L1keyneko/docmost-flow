import { useState } from "react";
import { Box, Button, Container, Group, Tabs, Text, Title } from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { useAtom, useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  IconFileDots,
  IconLayoutGrid,
  IconTemplate,
  IconUser,
} from "@tabler/icons-react";
import { DocumentTitle } from "@/components/ui/document-title.tsx";
import useUserRole from "@/hooks/use-user-role";
import { userAtom } from "@/features/user/atoms/current-user-atom";
import { useGetSpacesQuery } from "@/features/space/queries/space-query";
import { SpaceRole } from "@/lib/types.ts";
import {
  useCustomTemplateListQuery,
  useDeleteCustomTemplateMutation,
  useUpdateCustomTemplateMutation,
  type CustomTemplateListFilter,
} from "../queries/custom-template-queries";
import type { CustomTemplate } from "../types/custom-template.types";
import {
  templateSpaceFilterAtom,
  templateTabAtom,
  type TemplateTab,
} from "../atoms/template-list-atoms";
import TemplatePickerModal from "../components/template-picker-modal";
import CreateTemplateModal from "../components/create-template-modal";
import {
  TemplateListTable,
  type TemplateListVariant,
} from "../components/template-list-table";
import { TemplateSpaceFilterMenu } from "../components/template-space-filter-menu";

export default function TemplateList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAdmin: isWorkspaceAdmin } = useUserRole();
  const user = useAtomValue(userAtom);
  const [activeTab, setActiveTab] = useAtom(templateTabAtom);
  const [spaceFilter, setSpaceFilter] = useAtom(templateSpaceFilterAtom);

  const [createModalOpened, setCreateModalOpened] = useState(false);
  const [previewTemplateId, setPreviewTemplateId] = useState<string | null>(
    null,
  );

  const spaceAwaitingSelection = activeTab === "space" && !spaceFilter;
  const contentTab: TemplateListVariant = activeTab;

  const queryParams: CustomTemplateListFilter = (() => {
    if (contentTab === "space" && spaceFilter) {
      return { scope: "space", spaceId: spaceFilter };
    }
    return { scope: contentTab === "mine" ? "mine" : contentTab };
  })();

  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useCustomTemplateListQuery(queryParams, { enabled: !spaceAwaitingSelection });

  const { data: spaces } = useGetSpacesQuery({ limit: 100 });
  const deleteTemplateMutation = useDeleteCustomTemplateMutation();
  const updateTemplateMutation = useUpdateCustomTemplateMutation();

  const templates = data?.pages.flatMap((p) => p.items) ?? [];
  const spaceItems = spaces?.items ?? [];

  const spaceNameMap = new Map(spaceItems.map((s) => [s.id, s.name]));
  const spaceRoleMap = new Map(
    spaceItems.map((s) => [s.id, s.membership?.role]),
  );

  const canManageTemplate = (template: CustomTemplate) => {
    if (template.spaceId) {
      const role = spaceRoleMap.get(template.spaceId);
      return role === SpaceRole.ADMIN || role === SpaceRole.WRITER;
    }
    return isWorkspaceAdmin || template.creatorId === user?.id;
  };

  const spaceLabel = (template: CustomTemplate) =>
    template.spaceId
      ? (spaceNameMap.get(template.spaceId) ?? t("Space"))
      : t("All");

  const handleDelete = (template: CustomTemplate) => {
    modals.openConfirmModal({
      title: t("Are you sure you want to delete this template?"),
      centered: true,
      labels: { confirm: t("Delete"), cancel: t("Cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => deleteTemplateMutation.mutate(template.id),
    });
  };

  const handleChangeIcon = async (
    template: CustomTemplate,
    nextIcon: string | null,
  ) => {
    try {
      await updateTemplateMutation.mutateAsync({
        templateId: template.id,
        icon: nextIcon,
      });
    } catch {
      notifications.show({
        message: t("Failed to update template"),
        color: "red",
      });
    }
  };

  const previewTemplate = templates.find((tpl) => tpl.id === previewTemplateId);
  const selectedSpace = spaceFilter
    ? spaceItems.find((s) => s.id === spaceFilter)
    : undefined;

  return (
    <>
      <DocumentTitle title={t("Templates")} />

      <Container size="800" pt="xl">
        <Group justify="space-between" mb="xl">
          <Title order={1} size="h3">
            {t("Templates")}
          </Title>
          <Button onClick={() => setCreateModalOpened(true)}>
            {t("New template")}
          </Button>
        </Group>

        <Group justify="space-between" mb="md" wrap="nowrap" align="center">
          <Tabs
            color="dark"
            value={activeTab}
            onChange={(value) => value && setActiveTab(value as TemplateTab)}
            style={{ flex: 1 }}
          >
            <Tabs.List>
              <Tabs.Tab value="all" leftSection={<IconTemplate size={16} />}>
                <Text size="sm" fw={500}>
                  {t("All templates")}
                </Text>
              </Tabs.Tab>
              <Tabs.Tab
                value="workspace"
                leftSection={<IconFileDots size={16} />}
              >
                <Text size="sm" fw={500}>
                  {t("Workspace templates")}
                </Text>
              </Tabs.Tab>
              <Tabs.Tab
                value="space"
                leftSection={<IconLayoutGrid size={16} />}
              >
                <Text size="sm" fw={500}>
                  {t("Space templates")}
                </Text>
              </Tabs.Tab>
              <Tabs.Tab value="mine" leftSection={<IconUser size={16} />}>
                <Text size="sm" fw={500}>
                  {t("Created by me")}
                </Text>
              </Tabs.Tab>
            </Tabs.List>
          </Tabs>

          {activeTab === "space" && (
            <TemplateSpaceFilterMenu
              spaces={spaceItems}
              selectedSpace={selectedSpace}
              onSelectSpace={setSpaceFilter}
            />
          )}
        </Group>

        <Box mt="md">
          <TemplateListTable
            variant={contentTab}
            templates={templates}
            isLoading={isLoading}
            isError={isError}
            hasSpaceFilter={Boolean(spaceFilter)}
            hasNextPage={hasNextPage}
            isFetchingNextPage={isFetchingNextPage}
            onFetchNextPage={() => fetchNextPage()}
            getSpaceLabel={spaceLabel}
            canManageTemplate={canManageTemplate}
            onPreview={setPreviewTemplateId}
            onEdit={(id) => navigate(`/templates/${id}`)}
            onDelete={handleDelete}
            onChangeIcon={handleChangeIcon}
          />
        </Box>
      </Container>

      <CreateTemplateModal
        opened={createModalOpened}
        onClose={() => setCreateModalOpened(false)}
        defaultSpaceId={activeTab === "space" ? spaceFilter : null}
      />

      <TemplatePickerModal
        opened={Boolean(previewTemplateId)}
        onClose={() => setPreviewTemplateId(null)}
        libraryMode
        initialTemplateId={previewTemplateId}
        initialSpaceId={activeTab === "space" ? spaceFilter : null}
        initialSection={
          activeTab === "workspace"
            ? "workspace"
            : activeTab === "space" && spaceFilter
              ? "space"
              : "all"
        }
        onDelete={handleDelete}
      />
    </>
  );
}
