import type { Editor, JSONContent } from "@tiptap/core";
import type { CustomTemplate } from "./types/custom-template.types";

const EMPTY_DOC: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

/**
 * Normalizes stored template JSON for static rendering and page application.
 * Legacy variable nodes, if any exist in historical data, degrade cleanly into
 * plain text using their label.
 */
function sanitizeStaticNode(node: JSONContent): JSONContent {
  if (node.type === "templateVariable") {
    const label =
      typeof node.attrs?.name === "string" ? node.attrs.name : "";
    return {
      type: "text",
      text: label,
      ...(node.marks ? { marks: node.marks } : {}),
    };
  }

  if (!Array.isArray(node.content)) {
    return node;
  }

  const sanitizedChildren = node.content.map(sanitizeStaticNode);
  if (node.type === "doc" && sanitizedChildren.length === 0) {
    return { ...node, content: [{ type: "paragraph" }] };
  }

  return { ...node, content: sanitizedChildren };
}

export function resolveStaticTemplateContent(
  template: Pick<CustomTemplate, "content">,
): JSONContent {
  const raw = template.content as JSONContent | null | undefined;
  if (!raw || typeof raw !== "object") {
    return EMPTY_DOC;
  }
  return sanitizeStaticNode(raw);
}

export function applyTemplateToPage(
  editor: Editor,
  titleEditor: Editor,
  template: Pick<CustomTemplate, "title" | "content">,
): boolean {
  if (!editor.isEmpty) {
    return false;
  }

  if (titleEditor.isEmpty && template.title) {
    titleEditor.commands.setContent(template.title, { emitUpdate: true });
  }
  editor.commands.setContent(resolveStaticTemplateContent(template));
  return true;
}

export function stripUploadPlaceholders(content: JSONContent): JSONContent {
  if (!Array.isArray(content.content)) {
    return content;
  }
  return {
    ...content,
    content: content.content.map((child) =>
      child.attrs?.placeholder
        ? { type: "paragraph" }
        : stripUploadPlaceholders(child),
    ),
  };
}

export const withoutUploadPlaceholders = stripUploadPlaceholders;
