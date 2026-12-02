import { atom } from "jotai";

export const TEMPLATE_TABS = ["all", "workspace", "space", "mine"] as const;

export type TemplateTab = (typeof TEMPLATE_TABS)[number];

export const templateTabAtom = atom<TemplateTab>("all");

/**
 * Space picked in the "Space templates" tab.
 * Cleared every time the library is opened from the main sidebar.
 */
export const templateSpaceFilterAtom = atom(null as string | null);
