import { lazy, Suspense, useEffect, useState } from "react";
import { Button } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import {
  IconTable,
  IconLayoutKanban,
  IconCalendar,
  IconForms,
  IconTemplate,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import { ErrorBoundary } from "react-error-boundary";
import { useConvertPageToBaseMutation } from "@/ee/base/queries/base-query";
import {
  pageEditorAtom,
  titleEditorAtom,
  yjsSyncedAtom,
} from "@/features/editor/atoms/editor-atoms";
import { useHasFeature } from "@/ee/hooks/use-feature";
import { Feature } from "@/ee/features";
import type { CustomTemplate } from "@/extensions/template/types/custom-template.types";
import { applyTemplateToPage } from "@/extensions/template/template.utils";
import { useCustomTemplates } from "@/extensions/template/use-custom-templates";
import { applyTemplate as applyOfficialTemplate } from "@/ee/template/services/template-service";
import type {
  ITemplate as OfficialTemplate,
  TemplateVariableValues as OfficialTemplateVariableValues,
} from "@/ee/template/types/template.types";
import { isBetaBaseForms } from "@/lib/config.ts";
import classes from "./empty-page-get-started.module.css";

const CustomTemplatePickerModal = lazy(
  () => import("@/extensions/template/components/template-picker-modal"),
);
const OfficialTemplatePickerModal = lazy(
  () => import("@/ee/template/components/template-picker-modal"),
);

type EmptyPageGetStartedProps = {
  pageId: string;
  spaceId: string;
  editable: boolean;
};

export function EmptyPageGetStarted({
  pageId,
  spaceId,
  editable,
}: EmptyPageGetStartedProps) {
  const { t } = useTranslation();
  const editor = useAtomValue(pageEditorAtom);
  const titleEditor = useAtomValue(titleEditorAtom);
  const isSynced = useAtomValue(yjsSyncedAtom);
  const hasBases = useHasFeature(Feature.BASES);
  const hasOfficialTemplates = useHasFeature(Feature.TEMPLATES);
  const customTemplates = useCustomTemplates();
  const convertMutation = useConvertPageToBaseMutation();
  const [
    templatePickerOpened,
    { open: openTemplatePicker, close: closeTemplatePicker },
  ] = useDisclosure(false);

  const [isEmpty, setIsEmpty] = useState(false);
  useEffect(() => {
    if (!editor) return;
    const sync = () => setIsEmpty(editor.isEmpty);
    sync();
    editor.on("update", sync);
    editor.on("create", sync);
    return () => {
      editor.off("update", sync);
      editor.off("create", sync);
    };
  }, [editor]);

  const handleUseCustomTemplate = async (template: CustomTemplate) => {
    if (!editor || editor.isDestroyed || !titleEditor || titleEditor.isDestroyed) {
      return false;
    }
    if (!editor.isEmpty) {
      notifications.show({
        message: t("This page is no longer empty"),
        color: "red",
      });
      return false;
    }

    if (!applyTemplateToPage(editor, titleEditor, template)) {
      notifications.show({
        message: t("This page is no longer empty"),
        color: "red",
      });
      return false;
    }
    return true;
  };

  const handleUseOfficialTemplate = async (
    template: OfficialTemplate,
    variableValues?: OfficialTemplateVariableValues,
  ) => {
    if (!editor || editor.isDestroyed || !titleEditor || titleEditor.isDestroyed) {
      return false;
    }
    if (!editor.isEmpty) {
      notifications.show({
        message: t("This page is no longer empty"),
        color: "red",
      });
      return false;
    }

    let templateToApply: OfficialTemplate;
    try {
      templateToApply = await applyOfficialTemplate({
        template,
        pageId,
        variableValues,
      });
    } catch {
      notifications.show({
        message: t("Failed to load template"),
        color: "red",
      });
      return false;
    }

    if (!applyTemplateToPage(editor, titleEditor, templateToApply)) {
      notifications.show({
        message: t("This page is no longer empty"),
        color: "red",
      });
      return false;
    }
    return true;
  };

  const chips = [
    ...(hasBases
      ? [
          {
            key: "base",
            label: t("Base"),
            icon: IconTable,
            color: "blue",
            onClick: () => convertMutation.mutate({ pageId }),
            disabled: convertMutation.isPending,
          },
          {
            key: "kanban",
            label: t("Kanban"),
            icon: IconLayoutKanban,
            color: "violet",
            onClick: () =>
              convertMutation.mutate({ pageId, template: "kanban" }),
            disabled: convertMutation.isPending,
          },
          {
            key: "calendar",
            label: t("Calendar"),
            icon: IconCalendar,
            color: "orange",
            onClick: () =>
              convertMutation.mutate({ pageId, template: "calendar" }),
            disabled: convertMutation.isPending,
          },
          ...(isBetaBaseForms()
            ? [
                {
                  key: "form",
                  label: t("Form"),
                  icon: IconForms,
                  color: "green",
                  onClick: () =>
                    convertMutation.mutate({ pageId, template: "form" }),
                  disabled: convertMutation.isPending,
                },
              ]
            : []),
        ]
      : []),
    ...(customTemplates || hasOfficialTemplates
      ? [
          {
            key: "template",
            label: t("Template"),
            icon: IconTemplate,
            color: "pink",
            onClick: openTemplatePicker,
            disabled: false,
          },
        ]
      : []),
  ];

  const showChips =
    editable && !!editor && isSynced && isEmpty && chips.length > 0;

  return (
    <>
      {showChips && (
        <div className={classes.wrapper} contentEditable={false}>
          <span className={classes.label}>{t("Get started with")}</span>
          <div className={classes.chipRow}>
            {chips.map((chip) => (
              <Button
                key={chip.key}
                variant="subtle"
                color="gray"
                size="sm"
                radius="md"
                className={classes.chip}
                leftSection={
                  <chip.icon
                    size={18}
                    color={`var(--mantine-color-${chip.color}-6)`}
                  />
                }
                onClick={chip.onClick}
                disabled={chip.disabled}
              >
                {chip.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {templatePickerOpened && (
        <ErrorBoundary fallbackRender={() => null}>
          <Suspense fallback={null}>
            {customTemplates ? (
              <CustomTemplatePickerModal
                opened={templatePickerOpened}
                onClose={closeTemplatePicker}
                initialSpaceId={spaceId}
                onUse={handleUseCustomTemplate}
              />
            ) : (
              <OfficialTemplatePickerModal
                opened={templatePickerOpened}
                onClose={closeTemplatePicker}
                initialSpaceId={spaceId}
                onUse={handleUseOfficialTemplate}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      )}
    </>
  );
}
