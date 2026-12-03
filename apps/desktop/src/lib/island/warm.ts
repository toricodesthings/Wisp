import type { Page } from "./state.ts";

export const warmKey = Symbol("warm-page");
export type Warm = (page: Page) => void;
