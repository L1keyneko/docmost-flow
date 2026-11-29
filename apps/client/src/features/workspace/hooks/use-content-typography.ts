import { useEffect } from "react";
import { useAtom } from "jotai";
import { workspaceAtom } from "@/features/user/atoms/current-user-atom.ts";

// Keep these names in sync with apps/client/src/features/editor/styles/core.css
const LINE_HEIGHT_VAR = "--docmost-content-line-height";
const PARAGRAPH_SPACING_VAR = "--docmost-content-paragraph-spacing";

/**
 * Applies the workspace-wide typography settings as CSS variables, so every
 * page picks them up without the editor needing to know about them.
 */
export function useContentTypography() {
  const [workspace] = useAtom(workspaceAtom);
  const lineHeight = workspace?.settings?.typography?.lineHeight;
  const paragraphSpacing = workspace?.settings?.typography?.paragraphSpacing;

  useEffect(() => {
    const root = document.documentElement;

    if (typeof lineHeight === "number") {
      root.style.setProperty(LINE_HEIGHT_VAR, String(lineHeight));
    } else {
      root.style.removeProperty(LINE_HEIGHT_VAR);
    }

    if (typeof paragraphSpacing === "number") {
      root.style.setProperty(PARAGRAPH_SPACING_VAR, `${paragraphSpacing}em`);
    } else {
      root.style.removeProperty(PARAGRAPH_SPACING_VAR);
    }
  }, [lineHeight, paragraphSpacing]);
}
