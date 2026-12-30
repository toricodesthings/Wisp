# Mascot: what a change hits

Open the cards named in each row before editing. Hits are first-order only.

| If you change | Open these cards | First-order hits |
| --- | --- | --- |
| An emotion's params or a new emotion | [emotions](../objects/mascot/emotions.md), [rig](../objects/mascot/rig.md) | `developer-docs/design/mascot/final/rig.js` EMOTIONS, `apps/desktop/src/lib/mascot/rig.ts`, `tests/unit/lib/mascot/rig.test.ts`, callback eyes if happy or neutral |
| A transitional stop or its hold | [emotions](../objects/mascot/emotions.md), [wisp-instance](../objects/mascot/wisp-instance.md) | `rig.ts` route, `wisp.ts`, `tests/unit/lib/mascot/rig.test.ts` |
| Spring stiffness, group delays or blink timing | [wisp-instance](../objects/mascot/wisp-instance.md) | `wisp.ts`, `tests/unit/lib/mascot/rig.test.ts` |
| The drawing (render, STYLE, TINTS) | [rig](../objects/mascot/rig.md), [reference-rig](../objects/mascot/reference-rig.md) | `rig.js` first, then `rig.ts`, `tests/unit/lib/mascot/rig.test.ts`, callback eye SVGs, `tests/unit/lib/accent.test.ts` for TINTS |
| The mood ladder or its inputs | [mood](../objects/mascot/mood.md) | `mood.ts`, `Island.svelte`, `tests/unit/lib/mascot/mood.test.ts` |
| Sleep or night thresholds | [mood](../objects/mascot/mood.md) | `mood.ts`, `Island.svelte`, `tests/unit/lib/mascot/mood.test.ts` |
| Typing holds or the desktop-typing hook | [mood](../objects/mascot/mood.md) | `mood.ts`, `Island.svelte`, `island.rs`, `platform/window.ts` |
| A one-shot reaction or its duration | [reactions](../objects/mascot/reactions.md) | `mood.ts`, callers in `Island.svelte`, `Weather.svelte`, `Finance.svelte`, `tests/unit/lib/mascot/mood.test.ts` |
| A page's held expression | [held-moods](../objects/mascot/held-moods.md) | `mood.ts`, the page (`Finance.svelte`, `System.svelte`, `Weather.svelte`, `Profile.svelte`), `tests/unit/lib/modules/system.test.ts` |
| Resting-face sliders (FACE keys, ranges) | [resting-face](../objects/mascot/resting-face.md) | `face.ts`, `rig.ts` RANGES, `settings.ts`, `tests/unit/lib/settings.test.ts` |
| Gaze mapping (gazeFor, ATTENTION, track) | [eye-gaze](../objects/mascot/eye-gaze.md) | `rig.ts`, `rig.js`, `wisp.ts`, `tests/unit/lib/mascot/rig.test.ts` |
| Cursor stream gating or rate | [eye-gaze](../objects/mascot/eye-gaze.md) | `island.rs`, `Island.svelte`, `platform/window.ts` |
| The Rest level of detail (lodFor) | [rest-detail](../objects/mascot/rest-detail.md) | `wisp.ts`, `Island.svelte`, `tests/unit/lib/island/notch.test.ts`, `rig.ts` rest branches |
| Wisp.svelte props | [wisp-component](../objects/mascot/wisp-component.md) | `Wisp.svelte`, `Island.svelte`, `Customize.svelte` |
| The design source (rig.js, export) | [reference-rig](../objects/mascot/reference-rig.md) | `rig.ts`, tests, callback eyes (process: [mascot-rig-sync](../processes/mascot-rig-sync.md)) |
