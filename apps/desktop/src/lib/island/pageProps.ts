import type { Reaction } from "../mascot/mood.ts";
import type { EmotionName } from "../mascot/rig.ts";
import type { Page } from "./Shelf.svelte";

export type PageProps = {
    onnavigate: (page: Page) => void;
    onlook?: (x: number | null, y?: number) => void;
    onfeel?: (emotion: EmotionName | null) => void;
    oncue?: (reaction: Reaction | null) => void;
    hidden?: boolean;
};
