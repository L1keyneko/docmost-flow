import {
  ActionIcon,
  Button,
  Divider,
  Group,
  Menu,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  IconCaretDownFilled,
  IconCheck,
  IconCircleCheck,
  IconX,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { CustomAvatar } from "@/components/ui/custom-avatar.tsx";
import { AvatarIconType } from "@/features/attachments/types/attachment.types";
import { PageIcon } from "@/features/page/components/page-icon";
import classes from "../pages/template-editor.module.css";

export interface EditableSpaceItem {
  id: string;
  name: string;
  logo?: string;
}

export interface CustomTemplateHeaderProps {
  workspaceName?: string;
  workspaceLogo?: string;
  spaceId: string | null;
  currentSpaceName: string | null;
  editableSpaces: EditableSpaceItem[];
  canSelectGlobal: boolean;
  icon: string | null;
  title: string;
  saving: boolean;
  showSavedNotice: boolean;
  scopeMenuOpened: boolean;
  onScopeMenuChange: (opened: boolean) => void;
  onScopeSelect: (spaceId: string | null) => void;
  onSaveAndExit: () => void;
  onCloseWithoutSaving: () => void;
}

export function CustomTemplateHeader({
  workspaceName,
  workspaceLogo,
  spaceId,
  currentSpaceName,
  editableSpaces,
  canSelectGlobal,
  icon,
  title,
  saving,
  showSavedNotice,
  scopeMenuOpened,
  onScopeMenuChange,
  onScopeSelect,
  onSaveAndExit,
  onCloseWithoutSaving,
}: CustomTemplateHeaderProps) {
  const { t } = useTranslation();

  const scopeButtonLabel =
    spaceId === null ? t("All") : (currentSpaceName ?? t("Space"));

  return (
    <header className={classes.topBar}>
      <div className={classes.topBarLeft}>
        <Menu
          opened={scopeMenuOpened}
          onChange={onScopeMenuChange}
          width={240}
          position="bottom-start"
          shadow="md"
          withArrow
          closeOnItemClick
        >
          <Menu.Target>
            <UnstyledButton
              className={classes.scopeTrigger}
              aria-label={t("Template scope")}
            >
              <Text size="sm" fw={500} lineClamp={1}>
                {scopeButtonLabel}
              </Text>
              <IconCaretDownFilled size={12} className={classes.scopeCaret} />
            </UnstyledButton>
          </Menu.Target>

          <Menu.Dropdown>
            <Menu.Label>{t("Template scope")}</Menu.Label>
            {canSelectGlobal && (
              <Menu.Item
                leftSection={
                  <CustomAvatar
                    name={workspaceName || t("Workspace")}
                    avatarUrl={workspaceLogo}
                    type={AvatarIconType.WORKSPACE_ICON}
                    variant="filled"
                    size={20}
                  />
                }
                rightSection={
                  spaceId === null ? <IconCheck size={14} /> : undefined
                }
                onClick={() => onScopeSelect(null)}
              >
                {t("All")}
              </Menu.Item>
            )}

            {canSelectGlobal && editableSpaces.length > 0 && <Menu.Divider />}

            {editableSpaces.map((space) => (
              <Menu.Item
                key={space.id}
                leftSection={
                  <CustomAvatar
                    name={space.name}
                    avatarUrl={space.logo}
                    type={AvatarIconType.SPACE_ICON}
                    color="initials"
                    variant="filled"
                    size={20}
                  />
                }
                rightSection={
                  spaceId === space.id ? <IconCheck size={14} /> : undefined
                }
                onClick={() => onScopeSelect(space.id)}
              >
                {space.name}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu>

        <Text size="sm" c="dimmed" className={classes.breadcrumbSep}>
          /
        </Text>

        <div className={classes.headerDocTitle}>
          <PageIcon icon={icon} size={18} />
          <Text size="sm" fw={500} truncate="end">
            {title || t("Untitled")}
          </Text>
        </div>
      </div>

      <Group gap="xs" wrap="nowrap" className={classes.topBarRight}>
        {showSavedNotice && (
          <Group gap={4} wrap="nowrap" className={classes.savedNotice}>
            <IconCircleCheck size={15} color="var(--mantine-color-green-6)" />
            <Text size="xs" c="green.6" fw={500}>
              {t("Saved successfully")}
            </Text>
          </Group>
        )}

        <Button
          size="xs"
          variant="filled"
          color="blue"
          loading={saving}
          onClick={onSaveAndExit}
        >
          {t("Save")}
        </Button>

        <Divider orientation="vertical" my={6} />

        <Tooltip label={t("Close without saving")} openDelay={300} withArrow>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="md"
            aria-label={t("Close without saving")}
            onClick={onCloseWithoutSaving}
          >
            <IconX size={18} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </header>
  );
}
