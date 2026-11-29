import {
  ResponsiveSettingsContent,
  ResponsiveSettingsControl,
  ResponsiveSettingsRow,
} from "@/components/ui/responsive-settings-row";
import { userAtom } from "@/features/user/atoms/current-user-atom.ts";
import { updateUser } from "@/features/user/services/user-service.ts";
import { Switch, Text } from "@mantine/core";
import { useAtom } from "jotai";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export default function HidePaidFeaturesPref() {
  const { t } = useTranslation();

  return (
    <ResponsiveSettingsRow>
      <ResponsiveSettingsContent>
        <Text size="md">{t("Hide paid license features")}</Text>
        <Text size="sm" c="dimmed">
          {t(
            "Hides the entry points that require a paid license, such as templates, API keys, audit logs and page verification.",
          )}
        </Text>
      </ResponsiveSettingsContent>

      <ResponsiveSettingsControl>
        <HidePaidFeaturesToggle />
      </ResponsiveSettingsControl>
    </ResponsiveSettingsRow>
  );
}

function HidePaidFeaturesToggle() {
  const { t } = useTranslation();
  const [user, setUser] = useAtom(userAtom);
  const [checked, setChecked] = useState(
    user?.settings?.preferences?.hidePaidFeatures !== false,
  );

  useEffect(() => {
    setChecked(user?.settings?.preferences?.hidePaidFeatures !== false);
  }, [user?.settings?.preferences?.hidePaidFeatures]);

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.checked;
    setChecked(value);
    try {
      const updatedUser = await updateUser({ hidePaidFeatures: value });
      setUser(updatedUser);
    } catch {
      setChecked(!value);
    }
  };

  return (
    <Switch
      labelPosition="left"
      checked={checked}
      onChange={handleChange}
      aria-label={t("Toggle hide paid license features")}
    />
  );
}
