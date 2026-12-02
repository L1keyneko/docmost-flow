import { Editor } from "@tiptap/core";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/main.tsx", () => ({
  queryClient: {
    getQueryData: vi.fn(),
    invalidateQueries: vi.fn(),
    prefetchInfiniteQuery: vi.fn(),
  },
}));

import { createCustomTemplateExtensions } from "./custom-template-extensions";

const createdEditors: Editor[] = [];

afterEach(() => {
  createdEditors.splice(0).forEach((editor) => editor.destroy());
});

describe("createCustomTemplateExtensions", () => {
  it("instantiates a TipTap editor cleanly without duplicate plugin keys or EE variable commands", () => {
    const onEditPlaceholder = vi.fn();
    const extensions = createCustomTemplateExtensions(onEditPlaceholder);

    const slashCount = extensions.filter(
      (ext) => ext.name === "slash-command",
    ).length;
    expect(slashCount).toBe(1);

    const editor = new Editor({
      extensions,
      content: { type: "doc", content: [{ type: "paragraph" }] },
    });
    createdEditors.push(editor);

    expect(editor.isDestroyed).toBe(false);
    expect(
      (editor.commands as Record<string, unknown>).insertTemplateVariable,
    ).toBeUndefined();
    expect(typeof editor.commands.editTemplatePlaceholder).toBe("function");
  });
});
