// Icons this design adds; set at run time so the app stays untouched until it is approved.
import { ICONS } from "../../../../../../apps/desktop/src/lib/ui/icons.ts";

const star = "m12 4.6 2.3 4.7 5.2.8-3.8 3.6.9 5.2-4.6-2.5-4.6 2.5.9-5.2-3.8-3.6 5.2-.8z";

Object.assign(ICONS, {
    mail: '<path d="M4.5 8A1.5 1.5 0 0 1 6 6.5h12A1.5 1.5 0 0 1 19.5 8v8a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 16zM5 8l7 5 7-5"/>',
    mailOpen: '<path d="M4.5 10 12 4.5l7.5 5.5v7.5A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5zM5 10.5l7 4.5 7-4.5"/>',
    archive: '<path d="M4.5 5.5h15v4h-15zM6 9.5V17a1.5 1.5 0 0 0 1.5 1.5h9A1.5 1.5 0 0 0 18 17V9.5M10 13h4"/>',
    starLine: `<path d="${star}"/>`,
    starFill: `<path d="${star}" fill="currentColor"/>`,
    reply: '<path d="M9.5 6 4.5 11l5 5M5 11h8.5a6 6 0 0 1 6 6v1"/>',
    inbox: '<path d="M4.5 13 7 5.5h10l2.5 7.5v4A1.5 1.5 0 0 1 18 18.5H6A1.5 1.5 0 0 1 4.5 17zM4.5 13H9l1 2.5h4l1-2.5h4.5"/>',
    tag: '<path d="M5 5h6.5l7.5 7.5-6.5 6.5L5 11.5zM8.6 8.6v0"/>',
    people: '<circle cx="9.5" cy="9" r="3"/><path d="M4 18.5a5.5 5.5 0 0 1 11 0M15.5 6.3a3 3 0 0 1 0 5.4M17 14a5.5 5.5 0 0 1 3 4.5"/>',
    pen: '<path d="M5 19l.8-3.8L16 5l3 3L8.8 18.200zM14 7l3 3"/>',
    clip: '<path d="m18.5 11.5-6.6 6.600a4 4 0 0 1-5.7-5.700l7-7a2.7 2.7 0 0 1 3.8 3.800l-6.8 6.800a1.3 1.3 0 0 1-1.9-1.900l6.2-6.1"/>',
});
