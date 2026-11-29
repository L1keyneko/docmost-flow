import { MantineProvider } from "@mantine/core";
import { Editor } from "@tiptap/core";
import { Color } from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import { StarterKit } from "@tiptap/starter-kit";
import { Highlight } from "@docmost/editor-ext";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorSelector } from "./color-selector";
import {
  isLightColor,
  isSameColor,
  persistLastColor,
  readLastColor,
  subscribeColorStore,
} from "./color-selector/color-utils";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (value: string) => value }),
}));

let editor: Editor | null = null;

function setMediaMatch() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

async function createEditor(content = "<p>hello world</p>") {
  const element = document.createElement("div");
  document.body.appendChild(element);
  editor = new Editor({
    element,
    extensions: [
      StarterKit.configure({ trailingNode: false }),
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
    ],
    content,
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return editor;
}

describe("color-utils", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("distinguishes no-fill from black and white while matching equivalent hex/rgb colors", () => {
    expect(isSameColor("", "#333333")).toBe(false);
    expect(isSameColor("", "#FFFFFF")).toBe(false);
    expect(isSameColor(null, "#333333")).toBe(false);
    expect(isSameColor("rgb(51, 51, 51)", "#333333")).toBe(true);
    expect(isSameColor("rgb(255, 255, 255)", "#FFFFFF")).toBe(true);
    expect(isLightColor("#FFFFFF")).toBe(true);
    expect(isLightColor("rgb(255, 255, 255)")).toBe(true);
    expect(isLightColor("#333333")).toBe(false);
  });

  it("notifies subscribers when the stored last color changes", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeColorStore("text", listener);

    persistLastColor("text", "#E48483");
    expect(readLastColor("text")).toBe("#E48483");
    expect(listener).toHaveBeenCalledTimes(1);

    persistLastColor("text", "");
    expect(readLastColor("text")).toBe("");
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
  });
});

describe("ColorSelector", () => {
  beforeEach(() => {
    setMediaMatch();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    editor?.destroy();
    editor = null;
    document.body.innerHTML = "";
  });

  it("hides the trigger underline color when set to no fill and syncs across toolbars", async () => {
    const e = await createEditor();
    e.commands.selectAll();
    persistLastColor("text", "#333333");

    render(
      <MantineProvider>
        <div data-testid="fixed-toolbar">
          <ColorSelector
            editor={e}
            target="text"
            isOpen={true}
            onOpenChange={vi.fn()}
          />
        </div>
        <div data-testid="bubble-toolbar">
          <ColorSelector
            editor={e}
            target="text"
            isOpen={false}
            onOpenChange={vi.fn()}
          />
        </div>
      </MantineProvider>,
    );

    const getUnderline = (testId: string) => {
      const container = screen.getByTestId(testId);
      const button = container.querySelector("button");
      return button?.querySelectorAll("span")[1] as HTMLElement;
    };

    expect(getUnderline("fixed-toolbar").style.backgroundColor).toBe(
      "rgb(51, 51, 51)",
    );
    expect(getUnderline("bubble-toolbar").style.backgroundColor).toBe(
      "rgb(51, 51, 51)",
    );

    fireEvent.click(screen.getByRole("button", { name: "No fill" }));

    expect(getUnderline("fixed-toolbar").style.backgroundColor).toBe(
      "transparent",
    );
    expect(getUnderline("bubble-toolbar").style.backgroundColor).toBe(
      "transparent",
    );
  });

  it("distinguishes no-fill from black text and white highlight in the palette", async () => {
    const e = await createEditor();
    e.commands.selectAll();

    const { rerender } = render(
      <MantineProvider>
        <ColorSelector
          editor={e}
          target="text"
          isOpen={true}
          onOpenChange={vi.fn()}
        />
      </MantineProvider>,
    );

    expect(
      screen
        .getByRole("button", { name: "No fill" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "#333333" })
        .getAttribute("aria-pressed"),
    ).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "#333333" }));
    rerender(
      <MantineProvider>
        <ColorSelector
          editor={e}
          target="text"
          isOpen={true}
          onOpenChange={vi.fn()}
        />
      </MantineProvider>,
    );

    expect(
      screen
        .getByRole("button", { name: "No fill" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "#333333" })
        .getAttribute("aria-pressed"),
    ).toBe("true");

    rerender(
      <MantineProvider>
        <ColorSelector
          editor={e}
          target="highlight"
          isOpen={true}
          onOpenChange={vi.fn()}
        />
      </MantineProvider>,
    );

    expect(
      screen
        .getByRole("button", { name: "No fill" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen
        .getByRole("button", { name: "#FFFFFF" })
        .getAttribute("aria-pressed"),
    ).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "#FFFFFF" }));
    rerender(
      <MantineProvider>
        <ColorSelector
          editor={e}
          target="highlight"
          isOpen={true}
          onOpenChange={vi.fn()}
        />
      </MantineProvider>,
    );

    expect(
      screen
        .getByRole("button", { name: "No fill" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(
      screen
        .getByRole("button", { name: "#FFFFFF" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("matches explicit text color override selector on dark highlights only when text color is set", async () => {
    const e = await createEditor();
    e.commands.selectAll();
    e.chain()
      .setMark("highlight", { color: "#333333", colorName: "" })
      .run();

    const darkMarkWithoutTextColor = e.view.dom.querySelector(
      'mark[data-color-tone="dark"]',
    );
    expect(darkMarkWithoutTextColor).not.toBeNull();
    expect(
      e.view.dom.querySelector(
        'span[style^="color:" i] mark[data-color-tone="dark"]',
      ),
    ).toBeNull();

    e.commands.selectAll();
    e.commands.setColor("#E48483");

    expect(
      e.view.dom.querySelector(
        'span[style^="color:" i] mark[data-color-tone="dark"]',
      ),
    ).not.toBeNull();

    e.commands.selectAll();
    e.commands.setColor("#333333");

    expect(
      e.view.dom.querySelector(
        'span[style^="color:" i] mark[data-color-tone="dark"]',
      ),
    ).not.toBeNull();

    e.commands.selectAll();
    e.commands.unsetColor();

    expect(
      e.view.dom.querySelector(
        'span[style^="color:" i] mark[data-color-tone="dark"]',
      ),
    ).toBeNull();
  });
});
