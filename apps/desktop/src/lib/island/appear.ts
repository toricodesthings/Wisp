import { fade, type TransitionConfig } from "svelte/transition";
import { still } from "../ui/motion.ts";

export const arrive = (node: Element): TransitionConfig => fade(node, { delay: still() ? 0 : 60, duration: 160 });

export const leave = (node: Element): TransitionConfig => fade(node, { duration: 100 });
