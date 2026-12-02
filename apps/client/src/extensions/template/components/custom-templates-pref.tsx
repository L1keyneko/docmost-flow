import { userAtom } from "@/features/user/atoms/current-user-atom.ts";
import { updateUser } from "@/features/user/services/user-service.ts";
import { Switch, Text } from "@mantine/core";
import { useAtom } from "jotai/index";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ResponsiveSettingsRow,
  ResponsiveSettingsContent,
  ResponsiveSettingsControl,
} from "@/components/ui/responsive-settings-row";

export default function CustomTemplatesPref() {
  const { t } = useTranslation();

  return (
    <ResponsiveSettingsRow>
      <ResponsiveSettingsContent>
        <Text size="md">{t("Use custom templates")}</Text>
        <Text size="sm" c="dimmed">
          {t("When disabled, the official templates will be used.")}
        </Text>
      </ResponsiveSettingsContent>

      <ResponsiveSettingsControl>
        <CustomTemplatesToggle />
      </ResponsiveSettingsControl>
    </ResponsiveSettingsRow>
  );
}

function CustomTemplatesToggle() {
  const { t } = useTranslation();
  const [user, setUser] = useAtom(userAtom);
  const [checked, setChecked] = useState(
    user?.settings?.preferences?.useCustomTemplates !== false,
  );

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.checked;
    setChecked(value);
    try {
      const updatedUser = await updateUser({ useCustomTemplates: value });
      setUser(updatedUser);
    } catch {
      setChecked(!value);
    }
  };

  return (
    <Switch
      labelPosition="left"
      defaultChecked={checked}
      onChange={handleChange}
      aria-label={t("Toggle custom templates")}
    />
  );
}
