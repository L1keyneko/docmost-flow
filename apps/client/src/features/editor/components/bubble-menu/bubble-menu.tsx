import { BubbleMenu, BubbleMenuProps } from "@tiptap/react/menus";
import { isNodeSelection, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { FC, useEffect, useRef, useState } from "react";
import {
  IconBold,
  IconCode,
  IconCursorText,
  IconEraser,
  IconItalic,
  IconStrikethrough,
  IconUnderline,
  IconMessage,
  IconSparkles,
} from "@tabler/icons-react";
import clsx from "clsx";
import classes from "./bubble-menu.module.css";
import { ActionIcon, Button, rem, Tooltip } from "@mantine/core";
import { ColorSelector } from "./color-selector";
import { NodeSelector } from "./node-selector";
import { TextAlignmentSelector } from "./text-alignment-selector";
import {
  draftCommentIdAtom,
  showCommentPopupAtom,
} from "@/features/comment/atoms/comment-atom";
import { useAtom, useAtomValue } from "jotai";
import { v7 as uuid7 } from "uuid";
import {
  isCellSelection,
  isEditorReady,
  isTextSelected,
} from "@docmost/editor-ext";
import { LinkSelector } from "@/features/editor/components/bubble-menu/link-selector.tsx";
import { useTranslation } from "react-i18next";
import {
  showAiMenuAtom,
  showLinkMenuAtom,
} from "@/features/editor/atoms/editor-atoms";
import {
  userAtom,
  workspaceAtom,
} from "@/features/user/atoms/current-user-atom";
import { isFloatingToolbarEnabled } from "@/features/user/user-preferences.utils";

export interface BubbleMenuItem {
  name: string;
  isActive: () => boolean;
  command: () => void;
  icon: typeof IconBold;
}

type EditorBubbleMenuProps = Omit<BubbleMenuProps, "children" | "editor"> & {
  editor: Editor | null;
  templateMode?: boolean;
};

export const EditorBubbleMenu: FC<EditorBubbleMenuProps> = (props) => {
  const { templateMode = false } = props;
  const { t } = useTranslation();
  const [showAiMenu, setShowAiMenu] = useAtom(showAiMenuAtom);
  const [showCommentPopup, setShowCommentPopup] = useAtom(showCommentPopupAtom);
  const workspace = useAtomValue(workspaceAtom);
  const isGenerativeAiEnabled = workspace?.settings?.ai?.generative === true;
  const user = useAtomValue(userAtom);
  const floatingToolbarEnabled = isFloatingToolbarEnabled(
    user?.settings?.preferences,
  );
  const [, setDraftCommentId] = useAtom(draftCommentIdAtom);
  const showCommentPopupRef = useRef(showCommentPopup);
  const showAiMenuRef = useRef(showAiMenu);
  const [showLinkMenu] = useAtom(showLinkMenuAtom);
  const showLinkMenuRef = useRef(showLinkMenu);

  useEffect(() => {
    showCommentPopupRef.current = showCommentPopup;
  }, [showCommentPopup]);

  useEffect(() => {
    showAiMenuRef.current = showAiMenu;
  }, [showAiMenu]);

  useEffect(() => {
    showLinkMenuRef.current = showLinkMenu;
  }, [showLinkMenu]);

  const editorState = useEditorState({
    editor: props.editor,
    selector: (ctx) => {
      if (!props.editor) {
        return null;
      }

      return {
        isBold: ctx.editor.isActive("bold"),
        isItalic: ctx.editor.isActive("italic"),
        isUnderline: ctx.editor.isActive("underline"),
        isStrike: ctx.editor.isActive("strike"),
        isCode: ctx.editor.isActive("code"),
        canEditPlaceholder:
          templateMode &&
          !ctx.editor.state.selection.empty &&
          ctx.editor.can().editTemplatePlaceholder(),
      };
    },
  });

  const items: BubbleMenuItem[] = [
    {
      name: "Bold",
      isActive: () => editorState?.isBold,
      command: () => props.editor.chain().focus().toggleBold().run(),
      icon: IconBold,
    },
    {
      name: "Italic",
      isActive: () => editorState?.isItalic,
      command: () => props.editor.chain().focus().toggleItalic().run(),
      icon: IconItalic,
    },
    {
      name: "Underline",
      isActive: () => editorState?.isUnderline,
      command: () => props.editor.chain().focus().toggleUnderline().run(),
      icon: IconUnderline,
    },
    {
      name: "Strike",
      isActive: () => editorState?.isStrike,
      command: () => props.editor.chain().focus().toggleStrike().run(),
      icon: IconStrikethrough,
    },
    {
      name: "Code",
      isActive: () => editorState?.isCode,
      command: () => props.editor.chain().focus().toggleCode().run(),
      icon: IconCode,
    },
  ];

  const selectionAction = templateMode ? "Turn into placeholder" : "Comment";
  const SelectionIcon = templateMode ? IconCursorText : IconMessage;
  const onSelectionAction = () => {
    if (!isEditorReady(props.editor)) return;
    if (templateMode) {
      props.editor.commands.editTemplatePlaceholder();
      return;
    }
    props.editor.chain().focus().setCommentDecoration().run();
    setDraftCommentId(uuid7());
    setShowCommentPopup(true);
  };

  const bubbleMenuProps: EditorBubbleMenuProps = {
    ...props,
    shouldShow: ({ state, editor }) => {
      const { selection } = state;
      const { empty } = selection;

      if (
        !editor.isEditable ||
        editor.isActive("image") ||
        empty ||
        isNodeSelection(selection) ||
        isCellSelection(selection) ||
        showAiMenuRef.current ||
        showLinkMenuRef.current ||
        showCommentPopupRef?.current
      ) {
        return false;
      }
      return isTextSelected(editor);
    },
    options: {
      placement: "top",
      offset: 8,
      onHide: () => {
        setIsNodeSelectorOpen(false);
        setIsTextAlignmentOpen(false);
        setIsColorSelectorOpen(false);
        setIsHighlightSelectorOpen(false);
      },
    },
  };

  const [isNodeSelectorOpen, setIsNodeSelectorOpen] = useState(false);
  const [isTextAlignmentSelectorOpen, setIsTextAlignmentOpen] = useState(false);
  const [isColorSelectorOpen, setIsColorSelectorOpen] = useState(false);
  const [isHighlightSelectorOpen, setIsHighlightSelectorOpen] = useState(false);

  // Hide the bubble menu immediately when AI menu is shown
  if (showAiMenu || showLinkMenu) return;

  return (
    <BubbleMenu
      {...bubbleMenuProps}
      style={{ zIndex: 199, position: "relative" }}
    >
      <div className={classes.bubbleMenu}>
        {isGenerativeAiEnabled && (
          <>
            <Button
              variant="default"
              className={clsx(classes.buttonRoot)}
              radius="0"
              leftSection={<IconSparkles size={16} />}
              onClick={() => {
                setShowAiMenu(true);
              }}
            >
              {t("Ask AI")}
            </Button>
            <div className={classes.divider} />
          </>
        )}
        {floatingToolbarEnabled && (
          <>
            <NodeSelector
              editor={props.editor}
              isOpen={isNodeSelectorOpen}
              setIsOpen={() => {
                setIsNodeSelectorOpen(!isNodeSelectorOpen);
                setIsTextAlignmentOpen(false);
                setIsColorSelectorOpen(false);
                setIsHighlightSelectorOpen(false);
              }}
            />

            <div className={classes.divider} />

            <Tooltip
              label={t("Clear formatting")}
              withArrow
              withinPortal={false}
            >
              <ActionIcon
                variant="default"
                size="lg"
                radius="0"
                aria-label={t("Clear formatting")}
                style={{ border: "none" }}
                onClick={() => {
                  if (!isEditorReady(props.editor)) return;
                  props.editor.chain().focus().unsetAllMarks().run();
                }}
              >
                <IconEraser size={16} stroke={2} />
              </ActionIcon>
            </Tooltip>

            <div className={classes.divider} />

            <ActionIcon.Group>
              {items.map((item, index) => (
                <Tooltip
                  key={index}
                  label={t(item.name)}
                  withArrow
                  withinPortal={false}
                >
                  <ActionIcon
                    key={index}
                    variant="default"
                    size="lg"
                    radius="0"
                    aria-label={t(item.name)}
                    className={clsx({ [classes.active]: item.isActive() })}
                    style={{ border: "none" }}
                    onClick={() =>
                      isEditorReady(props.editor) && item.command()
                    }
                  >
                    <item.icon style={{ width: rem(16) }} stroke={2} />
                  </ActionIcon>
                </Tooltip>
              ))}
            </ActionIcon.Group>

            <ColorSelector
              editor={props.editor}
              target="text"
              isOpen={isColorSelectorOpen}
              onOpenChange={(open) => {
                setIsColorSelectorOpen(open);
                if (!open) return;
                setIsHighlightSelectorOpen(false);
                setIsNodeSelectorOpen(false);
                setIsTextAlignmentOpen(false);
              }}
            />

            <ColorSelector
              editor={props.editor}
              target="highlight"
              isOpen={isHighlightSelectorOpen}
              onOpenChange={(open) => {
                setIsHighlightSelectorOpen(open);
                if (!open) return;
                setIsColorSelectorOpen(false);
                setIsNodeSelectorOpen(false);
                setIsTextAlignmentOpen(false);
              }}
            />

            <div className={classes.divider} />

            <TextAlignmentSelector
              editor={props.editor}
              isOpen={isTextAlignmentSelectorOpen}
              setIsOpen={() => {
                setIsTextAlignmentOpen(!isTextAlignmentSelectorOpen);
                setIsNodeSelectorOpen(false);
                setIsColorSelectorOpen(false);
                setIsHighlightSelectorOpen(false);
              }}
            />

            <div className={classes.divider} />
          </>
        )}

        <LinkSelector />

        <Tooltip label={t(selectionAction)} withArrow withinPortal={false}>
          <ActionIcon
            variant="default"
            size="lg"
            radius="6px"
            aria-label={t(selectionAction)}
            style={{ border: "none" }}
            disabled={templateMode && !editorState?.canEditPlaceholder}
            onMouseDown={
              templateMode ? (event) => event.preventDefault() : undefined
            }
            onClick={onSelectionAction}
          >
            <SelectionIcon size={16} stroke={2} />
          </ActionIcon>
        </Tooltip>
      </div>
    </BubbleMenu>
  );
};
