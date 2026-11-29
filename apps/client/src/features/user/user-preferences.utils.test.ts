import { describe, expect, it } from "vitest";
import { isFloatingToolbarEnabled } from "@/features/user/user-preferences.utils";

describe("isFloatingToolbarEnabled", () => {
  it("keeps the floating toolbar enabled when the fixed toolbar is off", () => {
    expect(isFloatingToolbarEnabled({ editorToolbar: false })).toBe(true);
    expect(
      isFloatingToolbarEnabled({
        editorToolbar: false,
        editorFloatingToolbar: false,
      }),
    ).toBe(true);
  });

  it("keeps the floating toolbar enabled when there are no preferences", () => {
    expect(isFloatingToolbarEnabled(undefined)).toBe(true);
    expect(isFloatingToolbarEnabled(null)).toBe(true);
    expect(isFloatingToolbarEnabled({})).toBe(true);
  });

  it("defaults the floating toolbar to off when the fixed toolbar is on", () => {
    expect(isFloatingToolbarEnabled({ editorToolbar: true })).toBe(false);
    expect(
      isFloatingToolbarEnabled({
        editorToolbar: true,
        editorFloatingToolbar: undefined,
      }),
    ).toBe(false);
  });

  it("follows the saved preference when the fixed toolbar is on", () => {
    expect(
      isFloatingToolbarEnabled({
        editorToolbar: true,
        editorFloatingToolbar: true,
      }),
    ).toBe(true);
    expect(
      isFloatingToolbarEnabled({
        editorToolbar: true,
        editorFloatingToolbar: false,
      }),
    ).toBe(false);
  });
});
