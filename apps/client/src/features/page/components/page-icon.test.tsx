// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, waitFor } from "@testing-library/react";

const iconLibraryMocks = vi.hoisted(() => ({
  getIconViewBox: vi.fn(),
  loadIconForToken: vi.fn(),
  lookupIconBody: vi.fn(),
}));

vi.mock("./document-icon-picker/icon-library", () => ({
  getIconViewBox: iconLibraryMocks.getIconViewBox,
  loadIconForToken: iconLibraryMocks.loadIconForToken,
  lookupIconBody: iconLibraryMocks.lookupIconBody,
}));

vi.mock("./document-icon-picker/icon-token", async () => {
  const actual = await vi.importActual<
    typeof import("./document-icon-picker/icon-token")
  >("./document-icon-picker/icon-token");
  return {
    ...actual,
    getPageIconImageUrl: (fileName: string) =>
      `/api/attachments/public/page-icon/${fileName}`,
  };
});

import { PageIcon } from "./page-icon";

describe("PageIcon", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    iconLibraryMocks.getIconViewBox.mockReturnValue("0 0 24 24");
    iconLibraryMocks.loadIconForToken.mockResolvedValue(undefined);
    iconLibraryMocks.lookupIconBody.mockReturnValue(null);
  });

  it("uses the library viewBox instead of a hardcoded 24x24 box", () => {
    iconLibraryMocks.lookupIconBody.mockReturnValue('<path d="M0 0h16v16H0z"/>');
    iconLibraryMocks.getIconViewBox.mockReturnValue("0 0 16 16");

    const { container } = render(<PageIcon icon="ri:home-line" size={20} />);
    const svg = container.querySelector("svg");

    expect(svg).not.toBeNull();
    expect(svg?.getAttribute("viewBox")).toBe("0 0 16 16");
    expect(iconLibraryMocks.getIconViewBox).toHaveBeenCalledWith("remix");
  });

  it("loads only the matching token chunk and swallows chunk load failures cleanly", async () => {
    iconLibraryMocks.loadIconForToken.mockRejectedValueOnce(
      new Error("ChunkLoadError"),
    );

    const { container } = render(<PageIcon icon="ri:home-fill" />);

    await waitFor(() => {
      expect(iconLibraryMocks.loadIconForToken).toHaveBeenCalledWith(
        "remix",
        "home-fill",
      );
    });

    // Keeps the empty placeholder without throwing an unhandled rejection.
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("span")).not.toBeNull();
  });

  it("falls back to the default document icon when an uploaded image fails to load", () => {
    const { container, rerender } = render(
      <PageIcon icon="img:3f1c2f9e-1f7c-4c3d-9a21-8b3f0f2f6a11.png" />,
    );

    const img = container.querySelector("img");
    expect(img).not.toBeNull();

    fireEvent.error(img!);

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();

    // Switching to another uploaded image resets the error fallback state.
    rerender(
      <PageIcon icon="img:aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.png" />,
    );
    expect(container.querySelector("img")).not.toBeNull();
  });
});

describe("icon-library chunk readiness notification", () => {
  it("marks remix fill ready before notifying subscribers", async () => {
    const iconLibrary = await vi.importActual<
      typeof import("./document-icon-picker/icon-library")
    >("./document-icon-picker/icon-library");

    let observedReadyOnNotify = false;
    const unsubscribe = iconLibrary.subscribeIconSets(() => {
      if (
        iconLibrary.isIconSetLoaded("remix", {
          variant: "fill",
          includeCategories: true,
        })
      ) {
        observedReadyOnNotify = true;
      }
    });

    try {
      await iconLibrary.loadIconSet("remix", {
        variant: "fill",
        includeCategories: true,
      });
      expect(observedReadyOnNotify).toBe(true);
    } finally {
      unsubscribe();
    }
  });
});
