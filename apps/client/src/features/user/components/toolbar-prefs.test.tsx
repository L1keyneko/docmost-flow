import { MantineProvider } from "@mantine/core";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createStore, Provider } from "jotai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { currentUserAtom } from "@/features/user/atoms/current-user-atom";
import { ICurrentUser, IUser } from "@/features/user/types/user.types";
import FixedToolbarPref from "@/features/user/components/fixed-toolbar-pref";
import FloatingToolbarPref from "@/features/user/components/floating-toolbar-pref";

const { updateUserMock } = vi.hoisted(() => ({ updateUserMock: vi.fn() }));

vi.mock("@/features/user/services/user-service", () => ({
  updateUser: updateUserMock,
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (label: string) => label }),
}));

function makeUser(preferences: IUser["settings"]["preferences"]): IUser {
  return {
    id: "user-1",
    name: "Jane Doe",
    settings: { preferences },
  } as IUser;
}

function renderToolbarPrefs(user: IUser) {
  const store = createStore();
  store.set(currentUserAtom, {
    user,
    workspace: { id: "workspace-1" },
  } as ICurrentUser);

  render(
    <MantineProvider env="test">
      <Provider store={store}>
        <FixedToolbarPref />
        <FloatingToolbarPref />
      </Provider>
    </MantineProvider>,
  );

  return {
    store,
    fixed: screen.getByLabelText("Toggle fixed editor toolbar"),
    floating: screen.getByLabelText("Toggle floating editor toolbar"),
  };
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  updateUserMock.mockReset();
  vi.unstubAllGlobals();
});

describe("editor toolbar preferences", () => {
  it("locks the floating toolbar on while the fixed toolbar is off", () => {
    const { fixed, floating } = renderToolbarPrefs(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: false,
      }),
    );

    expect((fixed as HTMLInputElement).checked).toBe(false);
    expect((floating as HTMLInputElement).checked).toBe(true);
    expect((floating as HTMLInputElement).disabled).toBe(true);
  });

  it("turns the floating toolbar off when the fixed toolbar is enabled", async () => {
    const { fixed, floating } = renderToolbarPrefs(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: false,
      }),
    );
    updateUserMock.mockResolvedValue(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: true,
        editorFloatingToolbar: false,
      }),
    );

    fireEvent.click(fixed);

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith({
        editorToolbar: true,
        editorFloatingToolbar: false,
      }),
    );
    await waitFor(() =>
      expect((floating as HTMLInputElement).disabled).toBe(false),
    );
    expect((floating as HTMLInputElement).checked).toBe(false);
  });

  it("saves the floating toolbar once the fixed toolbar is on", async () => {
    const { floating } = renderToolbarPrefs(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: true,
        editorFloatingToolbar: false,
      }),
    );
    updateUserMock.mockResolvedValue(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: true,
        editorFloatingToolbar: true,
      }),
    );

    fireEvent.click(floating);

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith({
        editorFloatingToolbar: true,
      }),
    );
    await waitFor(() =>
      expect((floating as HTMLInputElement).checked).toBe(true),
    );
  });

  it("locks the floating toolbar on again when the fixed toolbar is disabled", async () => {
    const { fixed, floating } = renderToolbarPrefs(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: true,
        editorFloatingToolbar: false,
      }),
    );
    updateUserMock.mockResolvedValue(
      makeUser({
        fullPageWidth: false,
        pageEditMode: "edit",
        editorToolbar: false,
      }),
    );

    fireEvent.click(fixed);

    await waitFor(() =>
      expect(updateUserMock).toHaveBeenCalledWith({ editorToolbar: false }),
    );
    await waitFor(() =>
      expect((floating as HTMLInputElement).checked).toBe(true),
    );
    expect((floating as HTMLInputElement).disabled).toBe(true);
  });
});
