import { Comment, Highlight } from "@docmost/editor-ext";
import { Editor } from "@tiptap/core";
import { Color } from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import { StarterKit } from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { applyFormat, captureFormat } from "./format-painter";

let editor: Editor | null = null;

function createEditor(html: string) {
  editor = new Editor({
    extensions: [StarterKit, TextStyle, Color, Highlight, Comment],
    content: html,
  });
  return editor;
}

function select(from: number, to: number) {
  editor.commands.setTextSelection({ from, to });
}

function selectCursor(pos: number) {
  editor.commands.setTextSelection(pos);
}

/** Position of the first text node whose content is exactly `text`. */
function textRange(text: string) {
  let range: { from: number; to: number } = null;
  editor.state.doc.descendants((node, pos) => {
    if (!range && node.isText && node.text === text) {
      range = { from: pos, to: pos + text.length };
    }
  });
  if (!range) throw new Error(`text not found: ${text}`);
  return range;
}

function capturedMarks() {
  return captureFormat(editor).marks.map((mark) => ({
    name: mark.type.name,
    attrs: mark.attrs,
  }));
}

function markNamesAt(from: number, to: number) {
  const names = new Set<string>();
  editor.state.doc.nodesBetween(from, to, (node) => {
    if (node.isText) {
      node.marks.forEach((mark) => names.add(mark.type.name));
    }
  });
  return [...names];
}

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("captureFormat", () => {
  it("copies the union of the selected attributes", () => {
    createEditor(
      '<p><strong>a</strong><span style="color: #ff0000">b</span></p>',
    );
    select(1, 3);

    expect(capturedMarks()).toEqual([
      { name: "bold", attrs: {} },
      { name: "textStyle", attrs: { color: "#ff0000" } },
    ]);
  });

  it("keeps the last value of a conflicting attribute", () => {
    createEditor(
      '<p><span style="color: #ffd43b">a</span>' +
        '<span style="color: #ff0000">b</span></p>',
    );
    select(1, 3);

    expect(capturedMarks()).toEqual([
      { name: "textStyle", attrs: { color: "#ff0000" } },
    ]);
  });

  it("copies the marks active at the cursor when nothing is selected", () => {
    createEditor("<p><strong>ab</strong></p>");
    selectCursor(2);

    expect(capturedMarks()).toEqual([{ name: "bold", attrs: {} }]);
  });

  it("does not copy comment anchors as formatting", () => {
    createEditor(
      '<p><strong><span data-comment-id="c1">ab</span></strong></p>',
    );
    select(1, 3);

    expect(capturedMarks().map((mark) => mark.name)).toEqual(["bold"]);
  });

  it("does not copy hyperlink URLs as formatting", () => {
    createEditor(
      '<p><strong><a href="https://example.com">ab</a></strong></p>',
    );
    select(1, 3);

    expect(capturedMarks().map((mark) => mark.name)).toEqual(["bold"]);
  });

  it("copies highlight colors, keeping the last value", () => {
    createEditor(
      '<p><mark data-color="#ffd43b">a</mark>' +
        '<mark data-color="#ff0000">b</mark></p>',
    );
    select(1, 3);

    const highlight = capturedMarks().find((mark) => mark.name === "highlight");
    expect(highlight.attrs.color).toBe("#ff0000");
  });
});

describe("applyFormat", () => {
  it("paints the captured attributes over the stale ones", () => {
    createEditor(
      '<p><strong>a</strong><span style="color: #ff0000">b</span> ' +
        "<em>cd</em></p>",
    );
    select(1, 3);
    const format = captureFormat(editor);

    select(4, 6);
    expect(applyFormat(editor, format)).toBe(true);

    expect(markNamesAt(4, 6).sort()).toEqual(["bold", "textStyle"]);
    const color = editor.state.doc
      .nodeAt(4)
      .marks.find((mark) => mark.type.name === "textStyle").attrs.color;
    expect(color).toBe("#ff0000");
  });

  it("clears the target when the copied text is unformatted", () => {
    createEditor("<p>plain</p><p><strong>bold</strong></p>");
    const plain = textRange("plain");
    select(plain.from, plain.to);
    const format = captureFormat(editor);
    expect(format.marks).toEqual([]);

    const bold = textRange("bold");
    select(bold.from, bold.to);
    expect(applyFormat(editor, format)).toBe(true);
    expect(markNamesAt(bold.from, bold.to)).toEqual([]);
  });

  it("keeps comment anchors on the target text", () => {
    createEditor(
      '<p><strong>ab</strong> <span data-comment-id="c1">cd</span></p>',
    );
    const source = textRange("ab");
    select(source.from, source.to);
    const format = captureFormat(editor);

    const target = textRange("cd");
    select(target.from, target.to);
    applyFormat(editor, format);

    expect(markNamesAt(target.from, target.to).sort()).toEqual([
      "bold",
      "comment",
    ]);
  });

  it("preserves existing links on the target text without copying source hrefs", () => {
    createEditor(
      '<p><strong><a href="https://source.example">ab</a></strong> ' +
        '<a href="https://target.example">cd</a></p>',
    );
    const source = textRange("ab");
    select(source.from, source.to);
    const format = captureFormat(editor);

    const target = textRange("cd");
    select(target.from, target.to);
    applyFormat(editor, format);

    expect(markNamesAt(target.from, target.to).sort()).toEqual([
      "bold",
      "link",
    ]);
    const linkMark = editor.state.doc
      .nodeAt(target.from)
      .marks.find((mark) => mark.type.name === "link");
    expect(linkMark?.attrs.href).toBe("https://target.example");
  });

  it("does nothing without a selection", () => {
    createEditor("<p>abc</p>");
    selectCursor(2);

    expect(applyFormat(editor, { marks: [] })).toBe(false);
  });
});
