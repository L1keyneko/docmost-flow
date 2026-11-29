import { userAtom } from "@/features/user/atoms/current-user-atom";
import { updateUser } from "@/features/user/services/user-service";
import { isFloatingToolbarEnabled } from "@/features/user/user-preferences.utils";
import { Switch, Text } from "@mantine/core";
import { useAtom } from "jotai";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ResponsiveSettingsRow,
  ResponsiveSettingsContent,
  ResponsiveSettingsControl,
} from "@/components/ui/responsive-settings-row";

export default function FloatingToolbarPref() {
  const { t } = useTranslation();
  const [user, setUser] = useAtom(userAtom);
  const preferences = user?.settings?.preferences;
  const fixedToolbarEnabled = preferences?.editorToolbar ?? false;
  const floatingToolbarEnabled = isFloatingToolbarEnabled(preferences);
  const [checked, setChecked] = useState(floatingToolbarEnabled);

  useEffect(() => {
    setChecked(floatingToolbarEnabled);
  }, [floatingToolbarEnabled]);

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.checked;
    setChecked(value);
    try {
      const updatedUser = await updateUser({ editorFloatingToolbar: value });
      setUser(updatedUser);
    } catch {
      setChecked(!value);
    }
  };

  return (
    <ResponsiveSettingsRow>
      <ResponsiveSettingsContent>
        <Text size="md">{t("Floating editor toolbar")}</Text>
        <Text size="sm" c="dimmed">
          {t("Show a formatting toolbar when text is selected.")}
        </Text>
      </ResponsiveSettingsContent>

      <ResponsiveSettingsControl>
        <Switch
          labelPosition="left"
          checked={checked}
          disabled={!fixedToolbarEnabled}
          onChange={handleChange}
          aria-label={t("Toggle floating editor toolbar")}
        />
      </ResponsiveSettingsControl>
    </ResponsiveSettingsRow>
  );
}
