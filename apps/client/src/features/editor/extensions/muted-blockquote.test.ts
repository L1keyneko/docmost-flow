import { Editor } from "@tiptap/core";
import { Color } from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import { StarterKit } from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";
import { MutedBlockquote, QUOTE_TEXT_COLOR } from "./muted-blockquote";

let editor: Editor | null = null;

const paragraph = (value: string) => ({
  type: "paragraph",
  content: [{ type: "text", text: value }],
});

const emptyParagraph = () => ({ type: "paragraph" });

const blockquote = (value: string) => ({
  type: "blockquote",
  content: [paragraph(value)],
});

/** jsdom normalizes hex colors, so compare through the same normalization. */
const GRAY = (() => {
  const probe = document.createElement("span");
  probe.style.color = QUOTE_TEXT_COLOR;
  return probe.style.color;
})();

function createEditor(content: object[]) {
  const element = document.createElement("div");
  document.body.appendChild(element);
  editor = new Editor({
    element,
    extensions: [
      StarterKit.configure({ blockquote: false, trailingNode: false }),
      TextStyle,
      Color,
      MutedBlockquote,
    ],
    content: { type: "doc", content },
  });
  return editor;
}

/** Types through the input rule pipeline first, then like the browser does. */
function typeText(e: Editor, from: number, text: string) {
  const { view } = e;
  const handled = view.someProp("handleTextInput", (handler) =>
    (handler as (v: unknown, f: number, t: number, s: string) => boolean)(
      view,
      from,
      from,
      text,
    ),
  );

  if (!handled) {
    const { state } = e;
    // `insertText` picks up `storedMarks` from the transaction, which the
    // transaction inherits from the current editor state.
    view.dispatch(state.tr.insertText(text, from, from));
  }

  return handled;
}

function typeAtCursor(e: Editor, text: string) {
  return typeText(e, e.state.selection.from, text);
}

function pressEnter(e: Editor) {
  e.view.dom.dispatchEvent(
    new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      bubbles: true,
      cancelable: true,
    }),
  );
}

function coloredTexts(e: Editor, color: string) {
  return Array.from(e.view.dom.querySelectorAll("span"))
    .filter((element) => (element as HTMLElement).style.color === color)
    .map((element) => element.textContent ?? "");
}

const grayTexts = (e: Editor) => coloredTexts(e, GRAY);

afterEach(() => {
  editor?.destroy();
  editor = null;
  document.body.innerHTML = "";
});

describe("muted blockquote", () => {
  it("types gray right after the toggle command created a quote", () => {
    const e = createEditor([emptyParagraph()]);

    e.commands.toggleBlockquote();
    typeAtCursor(e, "hello");

    expect(e.state.doc.firstChild?.type.name).toBe("blockquote");
    expect(grayTexts(e)).toEqual(["hello"]);
  });

  it("types gray right after '>' created a quote at the start of a block", () => {
    const e = createEditor([emptyParagraph()]);

    expect(typeAtCursor(e, "> ")).toBe(true);
    typeAtCursor(e, "hello");

    expect(e.state.doc.firstChild?.type.name).toBe("blockquote");
    expect(grayTexts(e)).toEqual(["hello"]);
  });

  it("keeps the gray color for the following lines of the quote", () => {
    const e = createEditor([emptyParagraph()]);

    typeAtCursor(e, "> ");
    typeAtCursor(e, "first");
    pressEnter(e);
    typeAtCursor(e, "second");

    expect(grayTexts(e)).toEqual(["first", "second"]);
  });

  it("falls back to the default color once the quote is left", () => {
    const e = createEditor([emptyParagraph()]);

    typeAtCursor(e, "> ");
    typeAtCursor(e, "inside");
    pressEnter(e);
    pressEnter(e);
    typeAtCursor(e, "outside");

    // Two paragraphs: the quote and the plain paragraph after it.
    expect(e.state.doc.childCount).toBe(2);
    expect(e.state.doc.child(1).type.name).toBe("paragraph");
    expect(grayTexts(e)).toEqual(["inside"]);
    expect(e.state.doc.child(1).textContent).toBe("outside");
    expect(e.state.storedMarks).toBeNull();
  });

  it("does not recolor text that already exists in a new quote", () => {
    const e = createEditor([paragraph("existing")]);

    e.commands.setTextSelection(e.state.doc.firstChild!.nodeSize - 1);
    e.commands.toggleBlockquote();
    typeAtCursor(e, " and new");

    expect(e.state.doc.firstChild?.type.name).toBe("blockquote");
    expect(grayTexts(e)).toEqual([" and new"]);
    expect(e.state.doc.firstChild?.textContent).toBe("existing and new");
  });

  it("leaves quotes that already exist in the document alone", () => {
    const e = createEditor([blockquote("old")]);

    // Typing inside an existing quote keeps the regular text color.
    e.commands.setTextSelection(6);
    typeAtCursor(e, " text");

    expect(e.state.doc.firstChild?.textContent).toBe("old text");
    expect(grayTexts(e)).toEqual([]);
    expect(e.getHTML()).not.toContain("color");

    // A quote created afterwards is gray, the old one still is not.
    const end = e.state.doc.child(0).nodeSize;
    e.commands.insertContentAt(end, emptyParagraph());
    e.commands.setTextSelection(end + 1);
    e.commands.toggleBlockquote();
    typeAtCursor(e, "new");

    expect(e.state.doc.child(0).textContent).toBe("old text");
    expect(e.state.doc.child(1).textContent).toBe("new");
    expect(grayTexts(e)).toEqual(["new"]);
  });

  it("joins a quote created right below an existing quote", () => {
    const e = createEditor([blockquote("old"), emptyParagraph()]);

    const afterOld = e.state.doc.child(0).nodeSize;
    e.commands.setTextSelection(afterOld + 1);
    typeAtCursor(e, "> ");
    typeAtCursor(e, "second");

    // Same as upstream: the new line becomes part of the existing quote
    // instead of starting a second one, and keeps its default color.
    expect(e.state.doc.childCount).toBe(1);
    expect(e.state.doc.child(0).type.name).toBe("blockquote");
    expect(e.state.doc.child(0).textContent).toBe("oldsecond");
    expect(grayTexts(e)).toEqual([]);
  });

  it("does not recolor a selected paragraph when the quote is toggled", () => {
    const e = createEditor([paragraph("selected")]);

    e.commands.setTextSelection({ from: 1, to: 9 });
    e.commands.toggleBlockquote();

    expect(e.state.doc.firstChild?.type.name).toBe("blockquote");
    expect(grayTexts(e)).toEqual([]);
  });

  it("lets an explicit palette color replace the gray text", () => {
    const e = createEditor([emptyParagraph()]);

    e.commands.toggleBlockquote();
    typeAtCursor(e, "hello");

    const red = document.createElement("span");
    red.style.color = "#e00000";
    e.commands.selectAll();
    e.commands.setColor("#e00000");

    expect(grayTexts(e)).toEqual([]);
    expect(coloredTexts(e, red.style.color)).toEqual(["hello"]);
  });

  it("keeps the gray color when the document html is loaded again", () => {
    const e = createEditor([emptyParagraph()]);

    typeAtCursor(e, "> ");
    typeAtCursor(e, "quoted");

    const html = e.getHTML();
    expect(html).toContain("color");

    e.commands.setContent(html);

    expect(e.state.doc.firstChild?.type.name).toBe("blockquote");
    expect(grayTexts(e)).toEqual(["quoted"]);
  });
});
