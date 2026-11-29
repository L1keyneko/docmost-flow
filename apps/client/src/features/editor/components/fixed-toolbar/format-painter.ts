import type { Editor } from "@tiptap/core";
import type { Mark, MarkType } from "@tiptap/pm/model";

export interface CapturedMark {
  type: MarkType;
  attrs: Record<string, any>;
}

export interface CapturedFormat {
  /** Inline marks copied from the source selection, in document order. */
  marks: CapturedMark[];
}

/**
 * Marks that anchor data or navigation targets instead of describing how the
 * text looks. Copying a comment mark would re-anchor the comment to unrelated
 * text, and copying a link mark would turn unrelated text into a hyperlink
 * pointing at the source URL, so the format painter ignores both (preserving
 * any existing comments or links on the target text).
 */
const NON_FORMATTING_MARKS = new Set(["comment", "link"]);

function isPaintingMark(editor: Editor, markType: MarkType): boolean {
  return (
    !editor.extensionManager.nonClearableMarks.includes(markType.name) &&
    !NON_FORMATTING_MARKS.has(markType.name)
  );
}

function paintingMarkTypes(editor: Editor): MarkType[] {
  return Object.values(editor.schema.marks).filter((markType) =>
    isPaintingMark(editor, markType),
  );
}

/**
 * Records the inline formatting that the format painter hands to the next
 * selection.
 *
 * The marks of every text node in the selection are merged in document order:
 * attributes that only occur once are all kept (bold on the first character and
 * red on the second produce bold + red), while conflicting attributes keep the
 * value of the last text (yellow then red produces red). With a collapsed
 * selection the marks active at the cursor are recorded instead.
 */
export function captureFormat(editor: Editor): CapturedFormat {
  const { state } = editor;
  const { selection } = state;
  const captured = new Map<string, CapturedMark>();

  const merge = (mark: Mark) => {
    if (!isPaintingMark(editor, mark.type)) return;

    const current = captured.get(mark.type.name);
    captured.set(mark.type.name, {
      type: mark.type,
      attrs: { ...current?.attrs, ...mark.attrs },
    });
  };

  if (selection.empty) {
    const marks =
      state.storedMarks ?? state.doc.resolve(selection.from).marks();
    marks.forEach(merge);
  } else {
    state.doc.nodesBetween(selection.from, selection.to, (node) => {
      if (node.isText) {
        node.marks.forEach(merge);
      }
    });
  }

  return { marks: [...captured.values()] };
}

/**
 * Copies a captured format onto the current selection. Mark types that the
 * format painter manages are cleared first so the painted text looks exactly
 * like the recorded text instead of keeping stale attributes.
 *
 * Returns false when there is nothing to paint (collapsed selection or the
 * transaction would not change the document).
 */
export function applyFormat(editor: Editor, format: CapturedFormat): boolean {
  if (editor.isDestroyed) return false;

  const { state } = editor;
  const { selection } = state;
  if (selection.empty) return false;

  const tr = state.tr;
  const markTypes = paintingMarkTypes(editor);

  selection.ranges.forEach(({ $from, $to }) => {
    markTypes.forEach((markType) => {
      tr.removeMark($from.pos, $to.pos, markType);
    });
    format.marks.forEach(({ type, attrs }) => {
      tr.addMark($from.pos, $to.pos, type.create(attrs));
    });
  });

  if (!tr.docChanged) return false;

  editor.view.dispatch(tr);
  return true;
}
