import { useEffect, useMemo, useState } from "react";
import { Button, Group, Modal, Select, Stack } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useGetSpacesQuery } from "@/features/space/queries/space-query";
import useUserRole from "@/hooks/use-user-role";
import { SpaceRole } from "@/lib/types.ts";
import { useCreateCustomTemplateMutation } from "../queries/custom-template-queries";

const GLOBAL_SCOPE_VALUE = "__global__";

export interface CreateTemplateModalProps {
  opened: boolean;
  onClose: () => void;
  /** Pre-selected space when triggered from the Space templates tab with an active space filter. */
  defaultSpaceId?: string | null;
}

export default function CreateTemplateModal({
  opened,
  onClose,
  defaultSpaceId,
}: CreateTemplateModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isAdmin: isWorkspaceAdmin } = useUserRole();
  const createMutation = useCreateCustomTemplateMutation();
  const { data: spacesData } = useGetSpacesQuery({ limit: 100 });

  const editableSpaces = useMemo(
    () =>
      (spacesData?.items ?? []).filter(
        (space) =>
          space.membership?.role === SpaceRole.ADMIN ||
          space.membership?.role === SpaceRole.WRITER,
      ),
    [spacesData],
  );

  const scopeOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [];
    if (isWorkspaceAdmin) {
      options.push({ value: GLOBAL_SCOPE_VALUE, label: t("All") });
    }
    for (const space of editableSpaces) {
      options.push({ value: space.id, label: space.name });
    }
    return options;
  }, [isWorkspaceAdmin, editableSpaces, t]);

  const resolvedDefaultValue = useMemo(() => {
    if (
      defaultSpaceId &&
      editableSpaces.some((space) => space.id === defaultSpaceId)
    ) {
      return defaultSpaceId;
    }
    if (isWorkspaceAdmin) {
      return GLOBAL_SCOPE_VALUE;
    }
    return editableSpaces[0]?.id ?? null;
  }, [defaultSpaceId, editableSpaces, isWorkspaceAdmin]);

  const [selectedScope, setSelectedScope] = useState<string | null>(
    resolvedDefaultValue,
  );

  useEffect(() => {
    if (opened) {
      setSelectedScope(resolvedDefaultValue);
    }
  }, [opened, resolvedDefaultValue]);

  const handleSubmit = async () => {
    if (!selectedScope) return;
    try {
      const created = await createMutation.mutateAsync({
        spaceId: selectedScope === GLOBAL_SCOPE_VALUE ? null : selectedScope,
      });
      onClose();
      navigate(`/templates/${created.id}`);
    } catch {
      // Failure notification is emitted by the mutation hook.
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("New template")}
      centered
      closeButtonProps={{ "aria-label": t("Close") }}
    >
      <Stack gap="md">
        <Select
          label={t("Space")}
          description={t("Choose which space this template belongs to")}
          placeholder={t("Select a space")}
          data={scopeOptions}
          value={selectedScope}
          allowDeselect={false}
          defaultDropdownOpened={false}
          searchable
          onChange={(nextValue) => {
            if (nextValue) {
              setSelectedScope(nextValue);
            }
          }}
          comboboxProps={{
            withinPortal: true,
            position: "bottom",
            middlewares: { flip: false, shift: true },
          }}
        />

        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t("Cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            loading={createMutation.isPending}
            disabled={!selectedScope}
          >
            {t("Create")}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
