import { snippetOf, titleOf, type Ink, type NotesIndex, type ProseDoc } from "./notes.ts";

export type SeededNotes = {
    index: NotesIndex;
    bodies: Record<string, ProseDoc>;
};

const h1 = (text: string) => ({ type: "heading", attrs: { level: 1 }, content: [{ type: "text", text }] });
const h2 = (text: string) => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const todo = (items: [string, boolean][]) => ({
    type: "taskList",
    content: items.map(([text, checked]) => ({
        type: "taskItem",
        attrs: { checked },
        content: [p(text)],
    })),
});

export function buildSeededNotes(now = Date.now()): SeededNotes {
    const mins = (m: number) => now - m * 60_000;
    const days = (d: number) => now - d * 86_400_000;

    const specs: {
        id: string;
        ink: Ink | null;
        pinned: boolean;
        updated: number;
        doc: ProseDoc;
    }[] = [
        {
            id: "11111111-1111-4111-8111-111111111101",
            ink: "blue",
            pinned: true,
            updated: mins(2),
            doc: {
                type: "doc",
                content: [
                    h1("Wisp 1.2 plan"),
                    {
                        type: "paragraph",
                        content: [
                            { type: "text", text: "Ship notes before the holidays. Keep it " },
                            { type: "text", text: "small and calm", marks: [{ type: "bold" }] },
                            { type: "text", text: ": one page, autosave, nothing to configure." },
                        ],
                    },
                    h2("This week"),
                    todo([
                        ["Pick a wireframe direction", true],
                        ["Write the 1.2.0 plan", false],
                        ["Cache notes on disk, beside settings", false],
                    ]),
                    h2("Open questions"),
                    {
                        type: "bulletList",
                        content: [
                            {
                                type: "listItem",
                                content: [p("How much formatting before it starts to feel like Word")],
                            },
                            {
                                type: "listItem",
                                content: [
                                    {
                                        type: "paragraph",
                                        content: [
                                            {
                                                type: "text",
                                                text: "Does a pinned note belong in Peek?",
                                                marks: [{ type: "highlight" }],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111102",
            ink: "green",
            pinned: true,
            updated: mins(140),
            doc: {
                type: "doc",
                content: [
                    h1("Groceries"),
                    todo([
                        ["Oat milk", false],
                        ["Eggs", false],
                        ["Spinach", true],
                        ["Coffee beans", true],
                        ["Basmati rice", false],
                        ["Lemons", false],
                    ]),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111103",
            ink: "orange",
            pinned: false,
            updated: days(1),
            doc: {
                type: "doc",
                content: [
                    h1("Call with landlord"),
                    p("Thursday at 4 pm. Ask about the bedroom radiator and when the lease renews."),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111104",
            ink: "pink",
            pinned: false,
            updated: days(2),
            doc: {
                type: "doc",
                content: [
                    h1("Gift ideas"),
                    p("Mom: the linen apron from the market, good olive oil. Sam: a film camera strap."),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111105",
            ink: "yellow",
            pinned: false,
            updated: days(4),
            doc: {
                type: "doc",
                content: [
                    h1("Lines worth keeping"),
                    p("“Slow is smooth, smooth is fast.” From the climbing gym chalkboard."),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111106",
            ink: "blue",
            pinned: false,
            updated: days(5),
            doc: {
                type: "doc",
                content: [
                    h1("Standup, Dec 1"),
                    p("Finance search shipped. Next: notes wireframes, then the GPU temperature fix."),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111107",
            ink: null,
            pinned: false,
            updated: days(8),
            doc: {
                type: "doc",
                content: [
                    h1("Lemon pasta"),
                    p("Zest two lemons, 60 g parmesan, a ladle of pasta water. Toss off the heat."),
                ],
            },
        },
        {
            id: "11111111-1111-4111-8111-111111111108",
            ink: null,
            pinned: false,
            updated: days(13),
            doc: {
                type: "doc",
                content: [h1("Guest Wi-Fi"), p("Network is Maple-Guest. The password is on the fridge card.")],
            },
        },
    ];

    const bodies: Record<string, ProseDoc> = {};
    const notes = specs.map((s) => {
        bodies[s.id] = s.doc;
        return {
            id: s.id,
            ink: s.ink,
            pinned: s.pinned,
            created: s.updated,
            updated: s.updated,
            title: titleOf(s.doc),
            snippet: snippetOf(s.doc),
        };
    });

    return {
        index: {
            v: 1,
            inks: { blue: "Work", green: "Home", pink: "Personal" },
            notes,
            recent: specs.slice(0, 3).map((s) => s.id),
        },
        bodies,
    };
}
