import React, { useCallback, useRef } from "react";

const DRAG_THRESHOLD_PX = 4;

/**
 * Adds mouse drag-to-scroll and vertical-wheel horizontal scrolling to a
 * horizontally scrollable bar without interfering with clicks, text inputs,
 * or right-click menus.
 */
export function useDragScroll() {
  const suppressClickRef = useRef(false);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }

      const container = event.currentTarget;
      if (container.scrollWidth <= container.clientWidth) {
        return;
      }

      const startX = event.clientX;
      const startScrollLeft = container.scrollLeft;
      let dragged = false;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        if (!dragged && Math.abs(dx) >= DRAG_THRESHOLD_PX) {
          dragged = true;
          container.dataset.dragScrolling = "true";
        }
        if (dragged) {
          container.scrollLeft = startScrollLeft - dx;
        }
      };

      const handlePointerEnd = () => {
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerEnd);
        window.removeEventListener("pointercancel", handlePointerEnd);
        delete container.dataset.dragScrolling;
        if (dragged) {
          suppressClickRef.current = true;
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
        }
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerEnd);
      window.addEventListener("pointercancel", handlePointerEnd);
    },
    [],
  );

  const onClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      }
    },
    [],
  );

  const onWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      event.currentTarget.scrollLeft += event.deltaY;
    }
  }, []);

  return {
    onPointerDown,
    onClickCapture,
    onWheel,
  };
}
