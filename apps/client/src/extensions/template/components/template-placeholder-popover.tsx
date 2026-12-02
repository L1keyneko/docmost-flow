import { useCallback, useEffect, useState, type MutableRefObject } from "react";
import { ActionIcon, Group, Paper, TextInput, Tooltip } from "@mantine/core";
import { IconCheck, IconTrash, IconX } from "@tabler/icons-react";
import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useTranslation } from "react-i18next";

interface TemplatePlaceholderPopoverProps {
  editor: Editor;
  onClose: () => void;
  saveRef: MutableRefObject<(() => void) | null>;
}

function findSelectedPlaceholderPos(editor: Editor): {
  pos: number;
  hint: string;
} | null {
  const { selection, doc } = editor.state;
  const type = editor.schema.nodes.templatePlaceholder;
  if (!type) return null;

  if (selection instanceof NodeSelection && selection.node.type === type) {
    return {
      pos: selection.from,
      hint: String(selection.node.attrs.hint ?? ""),
    };
  }

  const { $from } = selection;
  if ($from.nodeAfter?.type === type) {
    return {
      pos: $from.pos,
      hint: String($from.nodeAfter.attrs.hint ?? ""),
    };
  }
  if ($from.nodeBefore?.type === type) {
    return {
      pos: $from.pos - $from.nodeBefore.nodeSize,
      hint: String($from.nodeBefore.attrs.hint ?? ""),
    };
  }

  let found: { pos: number; hint: string } | null = null;
  doc.nodesBetween(selection.from, selection.to, (node, pos) => {
    if (found) return false;
    if (node.type === type) {
      found = { pos, hint: String(node.attrs.hint ?? "") };
      return false;
    }
    return true;
  });
  return found;
}

export function TemplatePlaceholderPopover({
  editor,
  onClose,
  saveRef,
}: TemplatePlaceholderPopoverProps) {
  const { t } = useTranslation();
  const initial = findSelectedPlaceholderPos(editor);
  const [hint, setHint] = useState(initial?.hint ?? "");
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );

  useEffect(() => {
    const target = findSelectedPlaceholderPos(editor);
    if (!target) {
      onClose();
      return;
    }
    setHint(target.hint);
    try {
      const posCoords = editor.view.coordsAtPos(target.pos);
      setCoords({
        top: posCoords.bottom + 8,
        left: Math.max(16, posCoords.left),
      });
    } catch {
      setCoords(null);
    }
  }, [editor, onClose]);

  const commitHint = useCallback(() => {
    const target = findSelectedPlaceholderPos(editor);
    if (!target) return;
    const trimmed = hint.trim();
    const { tr } = editor.state;
    const node = editor.state.doc.nodeAt(target.pos);
    if (!node || node.type.name !== "templatePlaceholder") return;

    if (!trimmed) {
      tr.delete(target.pos, target.pos + node.nodeSize);
    } else if (trimmed !== target.hint) {
      tr.setNodeMarkup(target.pos, undefined, { ...node.attrs, hint: trimmed });
    }
    if (tr.docChanged) {
      editor.view.dispatch(tr);
    }
  }, [editor, hint]);

  useEffect(() => {
    saveRef.current = commitHint;
    return () => {
      saveRef.current = null;
    };
  }, [commitHint, saveRef]);

  const handleSave = () => {
    commitHint();
    onClose();
    editor.commands.focus();
  };

  const handleRemove = () => {
    const target = findSelectedPlaceholderPos(editor);
    if (target) {
      const node = editor.state.doc.nodeAt(target.pos);
      if (node) {
        editor.view.dispatch(
          editor.state.tr.delete(target.pos, target.pos + node.nodeSize),
        );
      }
    }
    onClose();
    editor.commands.focus();
  };

  if (!coords) return null;

  return (
    <Paper
      shadow="md"
      withBorder
      p="xs"
      radius="md"
      style={{
        position: "fixed",
        top: coords.top,
        left: coords.left,
        zIndex: 300,
        minWidth: 280,
      }}
    >
      <Group gap="xs" wrap="nowrap">
        <TextInput
          size="xs"
          style={{ flex: 1 }}
          placeholder={t("Placeholder text")}
          value={hint}
          autoFocus
          onChange={(e) => setHint(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSave();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              onClose();
              editor.commands.focus();
            }
          }}
        />
        <Tooltip label={t("Save")}>
          <ActionIcon size="sm" variant="filled" onClick={handleSave}>
            <IconCheck size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={t("Delete")}>
          <ActionIcon size="sm" variant="subtle" color="red" onClick={handleRemove}>
            <IconTrash size={14} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={t("Close")}>
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            onClick={() => {
              onClose();
              editor.commands.focus();
            }}
          >
            <IconX size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Paper>
  );
}
