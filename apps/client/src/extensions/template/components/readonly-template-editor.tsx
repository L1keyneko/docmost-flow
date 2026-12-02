import "@/features/editor/styles/index.css";
import { useEffect, useMemo } from "react";
import type { AnyExtension } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { mainExtensions } from "@/features/editor/extensions/extensions";
import type { CustomTemplate } from "../types/custom-template.types";
import { resolveStaticTemplateContent } from "../template.utils";

interface ReadonlyTemplateEditorProps {
  template: CustomTemplate;
}

export default function ReadonlyTemplateEditor({
  template,
}: ReadonlyTemplateEditorProps) {
  const extensions = useMemo(() => [...(mainExtensions as AnyExtension[])], []);
  const staticContent = useMemo(
    () => resolveStaticTemplateContent(template),
    [template],
  );

  const editor = useEditor(
    {
      editable: false,
      extensions,
      content: staticContent,
      textDirection: "auto",
    },
    [extensions],
  );

  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.commands.setContent(staticContent);
    }
  }, [editor, template.id, staticContent]);

  if (!editor) return null;

  return <EditorContent editor={editor} />;
}
