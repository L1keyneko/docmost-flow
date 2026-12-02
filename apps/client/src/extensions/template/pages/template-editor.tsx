import "@/features/editor/styles/index.css";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Container, Textarea } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { IconMoodSmile } from "@tabler/icons-react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { DocumentTitle } from "@/components/ui/document-title.tsx";
import DocumentIconPicker from "@/components/ui/document-icon-picker";
import { PageIcon } from "@/features/page/components/page-icon";
import { FixedToolbar } from "@/features/editor/components/fixed-toolbar/fixed-toolbar";
import { EditorBubbleMenu } from "@/features/editor/components/bubble-menu/bubble-menu";
import { EditorLinkMenu } from "@/features/editor/components/link/link-menu";
import TableMenu from "@/features/editor/components/table/table-menu.tsx";
import { TableHandlesLayer } from "@/features/editor/components/table/handle/table-handles-layer";
import CalloutMenu from "@/features/editor/components/callout/callout-menu.tsx";
import ColumnsMenu from "@/features/editor/components/columns/columns-menu.tsx";
import ImageMenu from "@/features/editor/components/image/image-menu.tsx";
import VideoMenu from "@/features/editor/components/video/video-menu.tsx";
import PdfMenu from "@/features/editor/components/pdf/pdf-menu.tsx";
import ExcalidrawMenu from "@/features/editor/components/excalidraw/excalidraw-menu-lazy";
import DrawioMenu from "@/features/editor/components/drawio/drawio-menu";
import { IntegrationPasteMenu } from "@/features/editor/components/integration-link/integration-paste-menu.tsx";
import LightboxView, {
  getLightboxClickRequest,
} from "@/features/editor/components/common/lightbox-view";
import {
  handleFileDrop,
  handlePaste,
} from "@/features/editor/components/common/editor-paste-handler.tsx";
import { lightboxRequestAtom } from "@/features/editor/atoms/editor-atoms";
import {
  useGetSpacesQuery,
  useUnlistedSpaceQuery,
} from "@/features/space/queries/space-query";
import {
  userAtom,
  workspaceAtom,
} from "@/features/user/atoms/current-user-atom";
import useUserRole from "@/hooks/use-user-role";
import { SpaceRole } from "@/lib/types.ts";
import { platformModifierKey } from "@/lib";
import { createCustomTemplateExtensions } from "../editor/custom-template-extensions";
import {
  customTemplateKeys,
  useCustomTemplateDetailQuery,
  useUpdateCustomTemplateMutation,
} from "../queries/custom-template-queries";
import {
  resolveStaticTemplateContent,
  stripUploadPlaceholders,
} from "../template.utils";
import { CustomTemplateHeader } from "../components/custom-template-header";
import TemplateMeta from "../components/template-meta";
import { TemplatePlaceholderPopover } from "../components/template-placeholder-popover";
import classes from "./template-editor.module.css";

const SAVED_NOTICE_DURATION_MS = 5000;

function hasVisibleOverlay(): boolean {
  if (document.querySelector("#slash-command")) {
    return true;
  }
  const overlaySelectors = [
    '[aria-modal="true"]',
    '[role="dialog"]',
    '[data-portal] [role="menu"]',
    '[data-portal] [role="listbox"]',
  ];
  return overlaySelectors.some((selector) =>
    Array.from(document.querySelectorAll(selector)).some(
      (node) => node.getClientRects().length > 0,
    ),
  );
}

export default function TemplateEditor() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { templateId } = useParams<{ templateId: string }>();
  const { isAdmin: isWorkspaceAdmin } = useUserRole();
  const user = useAtomValue(userAtom);
  const workspace = useAtomValue(workspaceAtom);

  const showFixedToolbar =
    user?.settings?.preferences?.editorToolbar ?? false;
  const fullPageWidth = user?.settings?.preferences?.fullPageWidth ?? false;

  const { data: template } = useCustomTemplateDetailQuery(templateId);
  const { data: spacesData } = useGetSpacesQuery({ limit: 100 });
  const updateMutation = useUpdateCustomTemplateMutation();

  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState<string | null>(null);
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const [scopeMenuOpened, setScopeMenuOpened] = useState(false);
  const [showSavedNotice, setShowSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [
    placeholderOpened,
    { open: openPlaceholder, close: closePlaceholder },
  ] = useDisclosure(false);

  const [lightboxRequest, setLightboxRequest] = useAtom(lightboxRequestAtom);

  const editorRef = useRef<Editor | null>(null);
  const hydratedIdRef = useRef<string | null>(null);
  const savePlaceholderRef = useRef<(() => void) | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);

  const draftRef = useRef<{
    title: string;
    icon: string | null;
    spaceId: string | null;
  }>({ title: "", icon: null, spaceId: null });
  draftRef.current = { title, icon, spaceId };

  const extensions = useMemo(
    () => createCustomTemplateExtensions(openPlaceholder),
    [openPlaceholder],
  );

  const editor = useEditor({
    extensions,
    content: "",
    textDirection: "auto",
    editorProps: {
      scrollThreshold: 80,
      scrollMargin: 80,
      handleDOMEvents: {
        keydown: (_view, event) => {
          if (["ArrowUp", "ArrowDown", "Enter"].includes(event.key)) {
            if (document.querySelector("#slash-command")) {
              return true;
            }
          }
          return false;
        },
      },
      handleDoubleClickOn: (_view, _pos, node) => {
        const req = getLightboxClickRequest(node);
        if (!req) return false;
        setLightboxRequest(req);
        return true;
      },
      handlePaste: (_view, event) => {
        if (!editorRef.current || !templateId) return false;
        return handlePaste(editorRef.current, event, { templateId }, user?.id);
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (!editorRef.current || !templateId) return false;
        return handleFileDrop(editorRef.current, event, moved, { templateId });
      },
    },
    onCreate({ editor: instance }) {
      (instance.storage as unknown as Record<string, unknown>).templateId =
        templateId;
      editorRef.current = instance;
    },
  });

  useLayoutEffect(() => {
    if (editor && !editor.isDestroyed) {
      (editor.storage as unknown as Record<string, unknown>).templateId =
        templateId;
      editorRef.current = editor;
    }
  }, [editor, templateId]);

  useEffect(() => {
    return () => {
      setLightboxRequest(null);
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, [setLightboxRequest]);

  useEffect(() => {
    if (
      !template ||
      !editor ||
      editor.isDestroyed ||
      hydratedIdRef.current === template.id
    ) {
      return;
    }
    hydratedIdRef.current = template.id;
    closePlaceholder();
    setTitle(template.title || "");
    setIcon(template.icon ?? null);
    setSpaceId(template.spaceId ?? null);
    editor.commands.setContent(resolveStaticTemplateContent(template));
  }, [template, editor, closePlaceholder]);

  const allSpaces = spacesData?.items ?? [];
  const { data: unlistedSpace } = useUnlistedSpaceQuery(spaceId, allSpaces);

  const editableSpaces = useMemo(
    () =>
      allSpaces
        .filter(
          (space) =>
            space.membership?.role === SpaceRole.ADMIN ||
            space.membership?.role === SpaceRole.WRITER,
        )
        .map((space) => ({
          id: space.id,
          name: space.name,
          logo: space.logo,
        })),
    [allSpaces],
  );

  const currentSpaceName = useMemo(() => {
    if (spaceId === null) return null;
    const match = allSpaces.find((space) => space.id === spaceId);
    return match?.name ?? unlistedSpace?.name ?? null;
  }, [spaceId, allSpaces, unlistedSpace]);

  const persistTemplate = useCallback(async (): Promise<boolean> => {
    if (!templateId || !editor || editor.isDestroyed || savingRef.current) {
      return false;
    }
    savePlaceholderRef.current?.();
    savingRef.current = true;
    setSaving(true);
    try {
      const current = draftRef.current;
      await updateMutation.mutateAsync({
        templateId,
        title: current.title,
        icon: current.icon,
        spaceId: current.spaceId,
        content: stripUploadPlaceholders(editor.getJSON()),
      });
      return true;
    } catch (error) {
      const apiMsg = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message;
      notifications.show({
        message: apiMsg ? t(apiMsg) : t("Failed to update template"),
        color: "red",
      });
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [editor, templateId, updateMutation, t]);

  const handleManualSave = useCallback(async () => {
    const ok = await persistTemplate();
    if (!ok) return;
    setShowSavedNotice(true);
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = setTimeout(() => {
      setShowSavedNotice(false);
    }, SAVED_NOTICE_DURATION_MS);
  }, [persistTemplate]);

  const handleSaveAndExit = useCallback(async () => {
    const ok = await persistTemplate();
    if (!ok) return;
    await queryClient.invalidateQueries({
      queryKey: customTemplateKeys.lists(),
      refetchType: "all",
    });
    navigate("/templates");
  }, [persistTemplate, queryClient, navigate]);

  const handleCloseWithoutSaving = useCallback(() => {
    navigate("/templates");
  }, [navigate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (platformModifierKey(event) && event.code === "KeyS") {
        event.preventDefault();
        event.stopPropagation();
        void handleManualSave();
        return;
      }

      if (event.key === "Escape") {
        if (
          event.defaultPrevented ||
          placeholderOpened ||
          scopeMenuOpened ||
          lightboxRequest ||
          hasVisibleOverlay()
        ) {
          return;
        }
        event.preventDefault();
        handleCloseWithoutSaving();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleManualSave,
    handleCloseWithoutSaving,
    placeholderOpened,
    scopeMenuOpened,
    lightboxRequest,
  ]);

  return (
    <>
      <DocumentTitle title={title || t("Edit template")} />

      <CustomTemplateHeader
        workspaceName={workspace?.name}
        workspaceLogo={workspace?.logo}
        spaceId={spaceId}
        currentSpaceName={currentSpaceName}
        editableSpaces={editableSpaces}
        canSelectGlobal={isWorkspaceAdmin}
        icon={icon}
        title={title}
        saving={saving}
        showSavedNotice={showSavedNotice}
        scopeMenuOpened={scopeMenuOpened}
        onScopeMenuChange={setScopeMenuOpened}
        onScopeSelect={setSpaceId}
        onSaveAndExit={handleSaveAndExit}
        onCloseWithoutSaving={handleCloseWithoutSaving}
      />

      {showFixedToolbar && editor && (
        <FixedToolbar editor={editor} templateMode withSpacer={false} />
      )}

      <Container
        fluid={fullPageWidth}
        size={!fullPageWidth ? 900 : undefined}
        px={0}
        className={clsx(
          classes.pageCanvas,
          showFixedToolbar && classes.pageCanvasWithToolbar,
        )}
      >
        <div className={classes.documentHeader}>
          <div className={classes.iconRow}>
            <DocumentIconPicker
              icon={icon}
              onIconSelect={(nextIcon) => setIcon(nextIcon)}
              onRemove={() => setIcon(null)}
              trigger={
                icon ? (
                  <PageIcon icon={icon} size={36} />
                ) : (
                  <IconMoodSmile size={22} stroke={1.5} />
                )
              }
              actionIconProps={
                icon
                  ? { size: "2.5rem", variant: "transparent" }
                  : { size: "md", variant: "subtle", c: "gray" }
              }
            />
          </div>

          <Textarea
            autosize
            variant="unstyled"
            classNames={{ input: classes.titleTextarea }}
            placeholder={t("Untitled")}
            value={title}
            onChange={(e) =>
              setTitle(e.currentTarget.value.replace(/[\r\n]+/g, " "))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (editor && !editor.isDestroyed) {
                  editor.commands.focus("start");
                }
              }
            }}
          />

          {template && <TemplateMeta template={template} />}
        </div>

        <EditorContent
          editor={editor}
          data-editing-placeholder={placeholderOpened || undefined}
        />

        {editor && (
          <>
            {placeholderOpened ? (
              <TemplatePlaceholderPopover
                editor={editor}
                onClose={closePlaceholder}
                saveRef={savePlaceholderRef}
              />
            ) : (
              <EditorBubbleMenu editor={editor} templateMode />
            )}
            <EditorLinkMenu editor={editor} />
            <TableMenu editor={editor} />
            <TableHandlesLayer editor={editor} />
            <CalloutMenu editor={editor} />
            <ColumnsMenu editor={editor} />
            <ImageMenu editor={editor} />
            <VideoMenu editor={editor} />
            <PdfMenu editor={editor} />
            <ExcalidrawMenu editor={editor} />
            <DrawioMenu editor={editor} />
            <IntegrationPasteMenu editor={editor} />
            <LightboxView
              editor={editor}
              open={Boolean(lightboxRequest)}
              src={lightboxRequest?.src ?? ""}
              type={lightboxRequest?.type ?? "image"}
              onClose={() => setLightboxRequest(null)}
            />
          </>
        )}

        <div
          className={classes.editorBottomPad}
          onClick={() => {
            if (editor && !editor.isDestroyed) {
              editor.commands.focus("end");
            }
          }}
        />
      </Container>
    </>
  );
}
