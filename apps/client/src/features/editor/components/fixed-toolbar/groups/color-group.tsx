import { FC, useEffect, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  ColorSelector,
  type ColorTarget,
} from "@/features/editor/components/bubble-menu/color-selector";

interface Props {
  editor: Editor | null;
}

export const ColorGroup: FC<Props> = ({ editor }) => {
  const [openTarget, setOpenTarget] = useState<ColorTarget | null>(null);

  useEffect(() => {
    if (!openTarget) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenTarget(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [openTarget]);

  return (
    <>
      <ColorSelector
        editor={editor}
        target="text"
        isOpen={openTarget === "text"}
        onOpenChange={(open) => setOpenTarget(open ? "text" : null)}
      />
      <ColorSelector
        editor={editor}
        target="highlight"
        isOpen={openTarget === "highlight"}
        onOpenChange={(open) => setOpenTarget(open ? "highlight" : null)}
      />
    </>
  );
};
