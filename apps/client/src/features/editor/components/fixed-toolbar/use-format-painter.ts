import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  applyFormat,
  captureFormat,
  type CapturedFormat,
} from "./format-painter";

/**
 * Keys that can move or extend the keyboard selection. Their keyup marks the
 * end of a keyboard selection gesture.
 */
const SELECTION_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Shift",
  "Control",
  "Alt",
  "Meta",
]);

/** Safety net for selection changes that no pointer/key event reported. */
const FALLBACK_DELAY = 500;

export function useFormatPainter(editor: Editor | null) {
  const [isPainting, setIsPainting] = useState(false);
  const formatRef = useRef<CapturedFormat | null>(null);
  const selectionChangedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingApply = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    clearPendingApply();
    formatRef.current = null;
    selectionChangedRef.current = false;
    setIsPainting(false);
  }, [clearPendingApply]);

  // Never carry a captured format over to another document.
  useEffect(() => {
    cancel();
  }, [editor, cancel]);

  const toggle = useCallback(() => {
    if (!editor || editor.isDestroyed) return;

    if (formatRef.current) {
      cancel();
      return;
    }

    formatRef.current = captureFormat(editor);
    selectionChangedRef.current = false;
    setIsPainting(true);
  }, [editor, cancel]);

  const applyPendingFormat = useCallback(() => {
    clearPendingApply();

    if (!editor || editor.isDestroyed) return;

    const format = formatRef.current;
    // Only paint a selection the user made after arming the painter; otherwise
    // a toolbar click on the still selected source text would paint it too.
    if (!format || !selectionChangedRef.current) return;
    if (editor.state.selection.empty) return;

    // Disarm before dispatching: painting marks triggers another selection
    // update that must not re-apply the captured format.
    formatRef.current = null;
    selectionChangedRef.current = false;
    applyFormat(editor, format);
    setIsPainting(false);
  }, [editor, clearPendingApply]);

  useEffect(() => {
    if (!editor || !isPainting) return;

    const onSelectionUpdate = () => {
      selectionChangedRef.current = true;
      clearPendingApply();
      // A pointer drag reports many selection updates; falling back only after
      // the gestures stops keeps the whole final selection.
      timerRef.current = setTimeout(applyPendingFormat, FALLBACK_DELAY);
    };
    const onPointerUp = () => applyPendingFormat();
    const onKeyUp = (event: KeyboardEvent) => {
      if (SELECTION_KEYS.has(event.key)) {
        applyPendingFormat();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        cancel();
      }
    };

    editor.on("selectionUpdate", onSelectionUpdate);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keyup", onKeyUp);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      editor.off("selectionUpdate", onSelectionUpdate);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("keyup", onKeyUp);
      document.removeEventListener("keydown", onKeyDown);
      clearPendingApply();
    };
  }, [editor, isPainting, applyPendingFormat, cancel, clearPendingApply]);

  return { isPainting, toggle, cancel };
}
