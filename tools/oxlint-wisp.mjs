// Oxlint hands a plugin only a .svelte file's <script>, so these rules re-parse the whole file with svelte/compiler.
// shortcut: jsPlugins is alpha in oxlint 1.x, run these visitors from a script if an upgrade breaks it

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { parse } = createRequire(new URL("../apps/desktop/package.json", import.meta.url))("svelte/compiler");

const parsed = new Map();
function svelte(context) {
    const file = context.physicalFilename;
    if (!file.endsWith(".svelte")) return null;
    if (!parsed.has(file)) {
        const source = readFileSync(file, "utf8");
        parsed.set(file, { source, ast: parse(source, { modern: true }) });
    }
    return parsed.get(file);
}

const lineOf = (source, offset) => source.slice(0, offset).split("\n").length;

const isObject = (value) => Boolean(value) && typeof value === "object";
const SKIPPED = new Set(["parent", "metadata"]);

function walk(node, visit, parent = null) {
    if (!isObject(node)) return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, visit, parent));
    const typed = typeof node.type === "string";
    if (typed) visit(node, parent);
    for (const key in node) {
        if (!SKIPPED.has(key) && isObject(node[key])) walk(node[key], visit, typed ? node : parent);
    }
}

function strings(node, out = []) {
    walk(node, (n) => {
        if (n.type === "Literal" && typeof n.value === "string") out.push(n.value);
        else if (n.type === "TemplateElement") out.push(n.value.cooked ?? n.value.raw);
        else if (n.type === "Text") out.push(n.data);
    });
    return out;
}

const tokens = (text) => text.split(/\s+/).filter(Boolean);
const utility = (token) => token.slice(token.lastIndexOf(":") + 1).replace(/^!/, "");

function svelteRule(messages, check) {
    return {
        meta: { type: "suggestion", messages },
        create(context) {
            return {
                Program(program) {
                    const file = svelte(context);
                    if (!file) return;
                    const report = (messageId, offset, data = {}) =>
                        context.report({
                            node: program,
                            messageId,
                            data: { ...data, line: lineOf(file.source, offset) },
                        });
                    check({ ...file, file: context.physicalFilename, report });
                },
            };
        },
    };
}

function elements(ast, visit) {
    walk(ast.fragment, (n) => {
        if (n.type === "RegularElement" || n.type === "Component" || n.type === "SvelteElement") visit(n);
    });
}

const attr = (el, name) => el.attributes.find((a) => a.type === "Attribute" && a.name === name);

const isClassAttribute = (a) => a.type === "Attribute" && a.name === "class" && a.value !== true;

function classTokens(ast, visit) {
    elements(ast, (el) => {
        for (const a of el.attributes) {
            if (a.type === "ClassDirective") visit(a.name, a.start);
            if (!isClassAttribute(a)) continue;
            for (const t of strings(a.value).flatMap(tokens)) visit(utility(t), a.start, t);
        }
    });
}

function declarations(ast, visit) {
    walk(ast.css, (n) => {
        if (n.type === "Declaration") visit(n.property.toLowerCase(), n.value, n.start);
    });
}

const PALETTE =
    "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone";
const RAW_CLASS = [
    /^(bg|from|to|via|border|ring|text|fill|stroke|shadow|outline)-(white|black)(\/|$)/,
    new RegExp(
        `^(bg|text|border|ring|from|to|via|fill|stroke|shadow|outline|accent|caret|decoration)-(${PALETTE})-\\d{2,3}(\\/|$)`,
    ),
    /-\[(#|rgba?\(|hsla?\(|oklch\(|oklab\()/,
];
const HEX = /#[0-9a-f]{3,8}\b/i;
const NEUTRAL = /^rgba?\(\s*(0\s*,?\s*0\s*,?\s*0|255\s*,?\s*255\s*,?\s*255)\s*[,/]/i;
const COLOR_FN = /\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*\)/gi;

const rawColour = (value) => HEX.test(value) || [...value.matchAll(COLOR_FN)].some(([fn]) => !NEUTRAL.test(fn));

const surfaceTokens = svelteRule(
    {
        css: "{{prop}}: {{value}} is a one-off colour; use an app.css token (line {{line}}).",
        cls: '"{{token}}" is a raw colour utility; use an app.css token (line {{line}}).',
        literal: '"{{value}}" is a one-off colour; use an app.css token (line {{line}}).',
    },
    ({ ast, report }) => {
        declarations(ast, (prop, value, at) => {
            if (rawColour(value)) report("css", at, { prop, value });
        });
        classTokens(ast, (token, at) => {
            if (RAW_CLASS.some((re) => re.test(token))) report("cls", at, { token });
        });
        walk(ast.fragment, (n, parent) => {
            const inAttr = n.type === "Text" && /^(Attribute|StyleDirective)$/.test(parent?.type);
            const value = n.type === "Literal" ? n.value : inAttr ? n.data : null;
            if (typeof value === "string" && rawColour(value)) report("literal", n.start, { value });
        });
    },
);

const surfaceLiterals = {
    meta: { type: "suggestion", messages: { literal: '"{{value}}" is a one-off colour; use an app.css token.' } },
    create(context) {
        if (!context.physicalFilename.endsWith(".svelte")) return {};
        return {
            Literal(n) {
                if (typeof n.value === "string" && rawColour(n.value))
                    context.report({ node: n, messageId: "literal", data: { value: n.value } });
            },
        };
    },
};

const focusRing = svelteRule(
    {
        css: "{{prop}} restyles focus; the ring lives in app.css (line {{line}}).",
        cls: '"{{token}}" hides the focus ring; it lives in app.css (line {{line}}).',
    },
    ({ ast, source, report }) => {
        declarations(ast, (prop, value, at) => {
            if (prop.startsWith("outline")) report("css", at, { prop });
        });
        walk(ast.css, (rule) => {
            if (rule.type !== "Rule" || !/:focus/.test(source.slice(rule.prelude.start, rule.prelude.end))) return;
            for (const d of rule.block.children)
                if (d.type === "Declaration" && /^(box-shadow|border(-color)?)$/.test(d.property.toLowerCase()))
                    report("css", d.start, { prop: d.property });
        });
        classTokens(ast, (token, at) => {
            if (/^(outline-none|outline-hidden|outline-0|focus-visible:.*|focus:.*)$/.test(token))
                report("cls", at, { token });
        });
    },
);

const layers = svelteRule(
    {
        css: "z-index: {{value}}; use a --layer-* token, or -1 to 10 inside one component (line {{line}}).",
        cls: '"{{token}}": use a --layer-* token, or -1 to 10 inside one component (line {{line}}).',
    },
    ({ ast, report }) => {
        declarations(ast, (prop, value, at) => {
            if (prop !== "z-index" || /^var\(--layer-[a-z-]+\)$/.test(value)) return;
            const n = Number(value);
            if (!Number.isInteger(n) || n < -1 || n > 10) report("css", at, { value });
        });
        classTokens(ast, (token, at) => {
            const m = /^-?z-(\d+|\[.*\])$/.exec(token);
            if (m && !(Number(m[1]) <= 10)) report("cls", at, { token });
        });
    },
);

const MOTION_CLASS = /^(transition(-[a-z]+)?|animate-.+)$/;
const isMotion = (prop, value) =>
    /^(transition|transition-duration|animation|animation-name|animation-duration)$/.test(prop) &&
    !/^(none|0m?s)$/.test(value.trim());

const motion = svelteRule(
    {
        reduced: "This file animates but never handles @media (prefers-reduced-motion: reduce) (line {{line}}).",
        calm: 'This file animates but never handles :root[data-calm="true"] (line {{line}}).',
        all: "Transition named properties, never all (line {{line}}).",
        bareEase: "Use var(--ease-fold) or var(--ease-unfold), not {{curve}} (line {{line}}).",
        easeIn: "ease-in starts slow and feels laggy; use ease-out or an --ease-* spring (line {{line}}).",
    },
    ({ ast, source, report }) => {
        let first = null;
        declarations(ast, (prop, value, at) => {
            if (isMotion(prop, value)) first ??= at;
            if (/^transition(-property)?$/.test(prop) && /(^|[\s,])all\b/.test(value)) report("all", at);
            if (/^(transition|animation)(-timing-function)?$/.test(prop)) {
                if (/\bease-in\b(?!-)/.test(value)) report("easeIn", at);
                const bare = /(^|[\s,])ease(?![-\w])|cubic-bezier\(/.exec(value);
                if (bare) report("bareEase", at, { curve: bare[0].trim() });
            }
        });
        classTokens(ast, (token, at) => {
            if (MOTION_CLASS.test(token)) first ??= at;
            if (token === "transition-all") report("all", at);
            if (token === "ease-in") report("easeIn", at);
        });
        if (first === null) return;
        if (!source.includes("prefers-reduced-motion")) report("reduced", first);
        if (!source.includes("data-calm")) report("calm", first);
    },
);

const fonts = svelteRule(
    { font: "{{prop}}: {{value}}; Wisp has two fonts, var(--font-display) and var(--font-sans) (line {{line}})." },
    ({ ast, report }) => {
        declarations(ast, (prop, value, at) => {
            if (prop === "font-family" && !/^(var\(--font-[a-z]+\)|inherit)$/.test(value))
                report("font", at, { prop, value });
            if (prop === "font" && /["']|\b(serif|sans-serif|monospace|system-ui)\b/.test(value))
                report("font", at, { prop, value });
        });
        classTokens(ast, (token, at) => {
            if (/^font-\[["'a-z]/.test(token)) report("font", at, { prop: "class", value: token });
        });
    },
);

const radius = svelteRule(
    { radius: "{{prop}}: {{value}}; corners from 8px up use a --r-* token from app.css (line {{line}})." },
    ({ ast, report }) => {
        declarations(ast, (prop, value, at) => {
            if (!/^(border(-[a-z]+)*|--[a-z-]+)-radius$/.test(prop) || value.includes("var(")) return;
            const sizes = [...value.matchAll(/([\d.]+)px/g)].map((m) => Number(m[1]));
            if (sizes.some((px) => px >= 8 && px < 99)) report("radius", at, { prop, value });
        });
    },
);

const noDomTitle = svelteRule(
    { title: "A native title tooltip is slow, unstyled and missing on touch; use aria-label (line {{line}})." },
    ({ ast, report }) => {
        elements(ast, (el) => {
            const isDom = el.type === "RegularElement" && el.name !== "iframe";
            const t = attr(el, "title");
            if (t && (isDom || el.name === "Button" || el.name === "Pressable")) report("title", t.start);
        });
    },
);

const iconLabel = svelteRule(
    { label: "An icon-only <Button> needs an aria-label (line {{line}})." },
    ({ ast, report }) => {
        elements(ast, (el) => {
            if (el.type !== "Component" || el.name !== "Button") return;
            if (attr(el, "aria-label") || attr(el, "aria-labelledby")) return;
            if (el.attributes.some((a) => a.type === "SpreadAttribute")) return;
            let text = false;
            walk(el.fragment, (n) => {
                if ((n.type === "Text" && n.data.trim()) || n.type === "ExpressionTag") text = true;
            });
            if (!text) report("label", el.start);
        });
    },
);

const primitives = svelteRule(
    {
        tab: 'role="{{role}}" hand-rolls a switcher; use ui/primitives/Segmented (line {{line}}).',
        cls: '"{{token}}" is a primitive\'s look; use ui/primitives/Button or Segmented (line {{line}}).',
    },
    ({ ast, report }) => {
        elements(ast, (el) => {
            const role = attr(el, "role");
            const value = role && role.value !== true ? strings(role.value).join("") : "";
            if (value === "tab" || value === "tablist") report("tab", role.start, { role: value });
        });
        classTokens(ast, (token, at) => {
            if (token === "control" || token === "lit" || token === "seg") report("cls", at, { token });
        });
    },
);

const rawControls = svelteRule(
    { raw: "Raw <{{tag}}>; compose a ui/primitives control (line {{line}})." },
    ({ ast, report }) => {
        elements(ast, (el) => {
            if (/^(button|input|select|dialog)$/.test(el.name)) report("raw", el.start, { tag: el.name });
        });
    },
);

const searchField = svelteRule(
    { search: "Use Search; it is the only search field (line {{line}})." },
    ({ ast, report, file }) => {
        if (file.endsWith("ui/primitives/Search.svelte")) return;
        elements(ast, (el) => {
            const type = attr(el, "type");
            if (el.name === "input" && type && type.value !== true && strings(type.value).join("") === "search")
                report("search", el.start);
        });
    },
);

const keycap = svelteRule(
    { cls: 'Use <kbd>; keycaps are styled in app.css, not "{{token}}" (line {{line}}).' },
    ({ ast, report }) => {
        elements(ast, (el) => {
            const cls = attr(el, "class");
            if (el.name === "kbd" || !cls || cls.value === true) return;
            for (const text of strings(cls.value))
                for (const t of tokens(text))
                    if (/(^|-)(kbd|keycap)$/.test(utility(t))) report("cls", cls.start, { token: t });
        });
    },
);

const SWITCHER_HOMES =
    /(primitives[\\/]|ui[\\/]Tabs\.svelte$|mascot[\\/]TintPicker\.svelte$|pages[\\/]Weather\.svelte$)/;
const switcher = svelteRule(
    { group: "Use Segmented for a choice between options (line {{line}})." },
    ({ ast, report, file }) => {
        if (SWITCHER_HOMES.test(file)) return;
        elements(ast, (el) => {
            const role = attr(el, "role");
            const value = role && role.value !== true ? strings(role.value).join("") : "";
            if (!/^(group|radiogroup|tablist)$/.test(value)) return;
            const each = el.fragment.nodes.find((n) => n.type === "EachBlock");
            let button = false;
            walk(each?.body, (n) => {
                if (
                    (n.name === "button" || n.name === "Pressable") &&
                    (attr(n, "aria-pressed") || attr(n, "aria-checked"))
                )
                    button = true;
            });
            if (button) report("group", el.start);
        });
    },
);

const noArbitrary = svelteRule(
    { cls: '"{{token}}" is a one-off Tailwind value; use the scale, a primitive size or scoped CSS (line {{line}}).' },
    ({ ast, report }) => {
        classTokens(ast, (_, at, raw) => {
            if (raw?.includes("[")) report("cls", at, { token: raw });
        });
    },
);

const BANNER = /^\s*(\/\/|\/\*+|\*|<!--)\s*[-=*#~_]{3,}/;

const noBanner = {
    meta: {
        type: "suggestion",
        messages: { banner: "Section banner on line {{line}}; let names and files do the grouping." },
    },
    create(context) {
        return {
            Program(program) {
                const source = svelte(context)?.source ?? context.sourceCode.text;
                const hit = source.split("\n").findIndex((l) => BANNER.test(l));
                if (hit >= 0) context.report({ node: program, messageId: "banner", data: { line: hit + 1 } });
            },
        };
    },
};

const LOADING_COPY = /\b(Loading|Searching|Looking for|Fetching)\b[^<]*(…|\.\.\.)/;

const noLoadingCopy = svelteRule(
    { copy: "Show a Skeleton twin while loading, not text (line {{line}})." },
    ({ ast, report }) => {
        walk(ast.fragment, (n) => {
            if (n.type === "Text" && LOADING_COPY.test(n.data)) report("copy", n.start);
        });
    },
);

const testsDir = {
    meta: { type: "suggestion", messages: { place: "Tests live in the app's tests/ folder, never next to source." } },
    create(context) {
        return /[\\/]src[\\/].*\.(test|spec)\.[cm]?[jt]s$/.test(context.physicalFilename)
            ? { Program: (node) => context.report({ node, messageId: "place" }) }
            : {};
    },
};

export default {
    meta: { name: "wisp" },
    rules: {
        "surface-tokens": surfaceTokens,
        "surface-literals": surfaceLiterals,
        "focus-ring": focusRing,
        layers,
        motion,
        fonts,
        radius,
        "no-dom-title": noDomTitle,
        "icon-label": iconLabel,
        primitives,
        "raw-controls": rawControls,
        "search-field": searchField,
        keycap,
        switcher,
        "no-arbitrary": noArbitrary,
        "no-banner": noBanner,
        "no-loading-copy": noLoadingCopy,
        "tests-dir": testsDir,
    },
};
