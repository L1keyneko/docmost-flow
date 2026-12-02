import { Button, Menu, Text } from "@mantine/core";
import { IconChevronDown } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { CustomAvatar } from "@/components/ui/custom-avatar.tsx";
import { AvatarIconType } from "@/features/attachments/types/attachment.types";

interface SpaceOption {
  id: string;
  name: string;
  logo?: string;
}

interface TemplateSpaceFilterMenuProps {
  spaces: SpaceOption[];
  selectedSpace?: SpaceOption;
  onSelectSpace: (spaceId: string) => void;
}

export function TemplateSpaceFilterMenu({
  spaces,
  selectedSpace,
  onSelectSpace,
}: TemplateSpaceFilterMenuProps) {
  const { t } = useTranslation();

  return (
    <Menu
      width={250}
      shadow="md"
      withArrow
      position="bottom-end"
      closeOnItemClick
    >
      <Menu.Target>
        <Button
          variant="subtle"
          size="compact-sm"
          color="gray"
          rightSection={<IconChevronDown size={14} />}
        >
          <Text size="sm" fw={500}>
            {selectedSpace ? selectedSpace.name : t("Select a space")}
          </Text>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {spaces.length === 0 ? (
          <Menu.Item disabled>{t("No spaces yet")}</Menu.Item>
        ) : (
          spaces.map((space) => (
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
              onClick={() => onSelectSpace(space.id)}
            >
              {space.name}
            </Menu.Item>
          ))
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
