import SettingsTitle from "@/components/settings/settings-title.tsx";
import WorkspaceNameForm from "@/features/workspace/components/settings/components/workspace-name-form";
import WorkspaceIcon from "@/features/workspace/components/settings/components/workspace-icon.tsx";
import { useTranslation } from "react-i18next";
import { isBetaPublicSpaces, isCloud } from "@/lib/config.ts";
import ManageHostname from "@/ee/components/manage-hostname.tsx";
import { Divider } from "@mantine/core";
import AllowMemberTemplates from "@/ee/security/components/allow-member-templates.tsx";
import WorkspaceDefaultPageEditMode from "@/features/workspace/components/settings/components/workspace-default-page-edit-mode.tsx";
import WorkspaceContentTypography from "@/features/workspace/components/settings/components/workspace-content-typography.tsx";
import WorkspaceDefaultLanguage from "@/features/workspace/components/settings/components/workspace-default-language.tsx";
import PersonalSpacesSetting from "@/ee/personal-space/components/personal-spaces-setting.tsx";
import AllowPublicSpaces from "@/features/workspace/components/settings/components/allow-public-spaces.tsx";
import { DocumentTitle } from "@/components/ui/document-title.tsx";
import useUserRole from "@/hooks/use-user-role.tsx";
import { useHidePaidFeatures } from "@/features/user/hooks/use-hide-paid-features";

export default function WorkspaceSettings() {
  const { t } = useTranslation();
  const { isAdmin } = useUserRole();
  const hidePaidFeatures = useHidePaidFeatures();

  return (
    <>
      <DocumentTitle title="Workspace Settings" />
      <SettingsTitle title={t("General")} />
      <WorkspaceIcon />
      <WorkspaceNameForm />

      {isAdmin && (
        <>
          {!hidePaidFeatures && (
            <>
              <Divider my="md" />
              <AllowMemberTemplates />

              <Divider my="md" />
              <PersonalSpacesSetting />
            </>
          )}

          {isBetaPublicSpaces() && (
            <>
              <Divider my="md" />
              <AllowPublicSpaces />
            </>
          )}

          {isCloud() && (
            <>
              <Divider my="md" />
              <ManageHostname />
            </>
          )}

          <Divider my="md" />
          <WorkspaceDefaultLanguage />

          <Divider my="md" />
          <WorkspaceDefaultPageEditMode />

          <Divider my="md" />
          <WorkspaceContentTypography />
        </>
      )}
    </>
  );
}
