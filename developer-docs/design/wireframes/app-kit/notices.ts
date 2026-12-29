// Sample notifications for the notification wireframes. The real app shows each app's own Windows icon.
import type { IconName } from "../../../../apps/desktop/src/lib/ui/icons.ts";

export type Notice = {
    id: number;
    app: string;
    icon: IconName;
    hue: string;
    title: string;
    body: string;
    /** Minutes ago. */
    ago: number;
    actions: string[];
    /** Windows keeps calls and reminders up until you answer. */
    hold?: boolean;
};

// Drawn by each option's own icons.ts until the app has them.
const icon = (name: string) => name as IconName;

const DISCORD = { app: "Discord", icon: icon("chat"), hue: "#5865f2" };
const OUTLOOK = { app: "Outlook", icon: icon("mail"), hue: "#1f7fd4" };
const CALENDAR = { app: "Calendar", icon: icon("calendar"), hue: "#c4623a" };
const TEAMS = { app: "Teams", icon: icon("phone"), hue: "#6a62c8" };
const STEAM = { app: "Steam", icon: icon("export"), hue: "#3a6f95" };

export const MESSAGE: Omit<Notice, "id"> = {
    ...DISCORD, title: "Maya Chen", ago: 0, actions: [],
    body: "Train gets in at 6:40. Want to grab dinner before the show, or meet at the doors?",
};
export const MAIL: Omit<Notice, "id"> = {
    ...OUTLOOK, title: "Priya Nair", ago: 0, actions: ["Mark as read", "Flag"],
    body: "Lease renewal: the signed copy is attached. Could you check page 3 before Friday?",
};
export const CALL: Omit<Notice, "id"> = {
    ...TEAMS, title: "Jonas Weber", ago: 0, actions: ["Accept", "Decline"], hold: true,
    body: "Incoming call",
};
export const EARLIER: Notice[] = [
    { ...DISCORD, id: 1, title: "Maya Chen", ago: 4, actions: [], body: "I found the tickets, they were in the other bag" },
    { ...CALENDAR, id: 2, title: "Dentist", ago: 12, actions: [], body: "Tomorrow, 9:30 AM · Bloor Street Dental" },
    { ...DISCORD, id: 3, title: "Film club", ago: 26, actions: [], body: "Sam: voting closes tonight, it's a tie so far" },
    { ...OUTLOOK, id: 4, title: "Library", ago: 71, actions: [], body: "Two items are due on Thursday. You can renew both online." },
    { ...STEAM, id: 5, title: "Download complete", ago: 154, actions: [], body: "Outer Wilds is ready to play" },
];

export const when = (min: number) => (min < 1 ? "now" : min < 60 ? `${min} min` : `${Math.floor(min / 60)} hr`);
