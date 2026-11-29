import { InputRule, isNodeActive } from "@tiptap/core";
import { Blockquote } from "@tiptap/extension-blockquote";
import { canJoin } from "@tiptap/pm/transform";

/**
 * The "Gray" swatch of the editor text color palette (see
 * `apps/client/src/features/editor/components/bubble-menu/color-selector.tsx`).
 * It is applied as a regular `textStyle` color mark, exactly like picking the
 * color by hand, instead of being hard-coded into the blockquote rendering.
 */
export const QUOTE_TEXT_COLOR = "#A8A29E";

/** Same trigger as the upstream blockquote input rule: `>` then a space. */
const inputRegex = /^\s*>\s$/;

/**
 * Blockquote that starts out with the gray text color of the editor palette.
 *
 * Only the *typing* color is switched: a fresh quote sets the stored marks of
 * an empty cursor, so newly written characters are gray while any text that
 * already existed keeps its own colors. Because the color is an ordinary mark
 * that lives on the text, leaving the quote (or removing it) restores the
 * regular text color, and a color picked from the palette still wins.
 *
 * Quotes that already exist in a document are never touched: nothing looks at
 * or rewrites existing content.
 */
export const MutedBlockquote = Blockquote.extend({
  addCommands() {
    return {
      ...this.parent?.(),
      // `toggleBlockquote` sits behind every UI entry point that creates a
      // quote (shortcut, fixed toolbar, bubble menu, slash menu), so wrapping
      // it here covers all of them at once.
      toggleBlockquote:
        () =>
        ({ state, tr, dispatch, commands }) => {
          // `toggleWrap` lifts instead of wrapping when a quote is already
          // active; only a quote created by this call should switch color.
          const wasActive = isNodeActive(state, this.type);
          const cursorOnly = tr.selection.empty;

          if (!commands.toggleWrap(this.name)) {
            return false;
          }

          // With an empty cursor `setMark` only stores the marks to use for
          // the next typed characters, so existing text keeps its colors.
          if (
            dispatch &&
            !wasActive &&
            cursorOnly &&
            state.schema.marks.textStyle
          ) {
            commands.setMark("textStyle", { color: QUOTE_TEXT_COLOR });
          }

          return true;
        },
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: inputRegex,
        handler: ({ state, range, chain }) => {
          if (!state.schema.marks.textStyle) {
            return;
          }

          chain().deleteRange(range).setBlockquote().run();

          const { tr } = state;

          // Mirrors the upstream rule: typing `> ` directly below a quote
          // joins that quote instead of starting a second one. The existing
          // quote keeps the color it already has, so no mark is stored here.
          if (range.from > 0) {
            const before = tr.doc.resolve(range.from - 1).nodeBefore;

            if (before?.type === this.type && canJoin(tr.doc, range.from - 1)) {
              tr.join(range.from - 1);
              return;
            }
          }

          chain().setMark("textStyle", { color: QUOTE_TEXT_COLOR }).run();
        },
      }),
    ];
  },
});
