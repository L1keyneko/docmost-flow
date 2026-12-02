import type { AnyExtension, Editor } from "@tiptap/core";
import { UndoRedo } from "@tiptap/extensions";
import { mainExtensions } from "@/features/editor/extensions/extensions";
import SlashCommand, {
  SlashCommandExtension,
} from "@/features/editor/extensions/slash-command";
import { TemplatePlaceholder } from "@/features/editor/extensions/template-placeholder";
import getSuggestionItems from "@/features/editor/components/slash-menu/menu-items";
import renderItems from "@/features/editor/components/slash-menu/render-items";

const DISALLOWED_SLASH_TITLES = new Set([
  "Synced block",
  "Base (Inline)",
  "Kanban",
  "Calendar",
  "Form",
  "SharePoint file",
]);

const StaticTemplateSlashCommand = SlashCommandExtension.configure({
  suggestion: {
    items: ({ query, editor }: { query: string; editor: Editor }) =>
      getSuggestionItems({
        query,
        editor,
        excludeItems: DISALLOWED_SLASH_TITLES,
      }),
    render: renderItems,
  },
});

/**
 * Community-only TipTap extension set for custom static templates.
 * Intentionally omits dynamic template variables so the editor stays strictly
 * within community modules and never pulls in EE template extensions.
 */
export function createCustomTemplateExtensions(
  onEditPlaceholder: () => void,
): AnyExtension[] {
  const base = (mainExtensions as AnyExtension[]).filter(
    (ext) =>
      ext !== SlashCommand &&
      ext !== TemplatePlaceholder &&
      ext.name !== "slash-command" &&
      ext.name !== "templatePlaceholder",
  );

  return [
    ...base,
    TemplatePlaceholder.configure({ onEdit: onEditPlaceholder }),
    StaticTemplateSlashCommand,
    UndoRedo,
  ];
}
