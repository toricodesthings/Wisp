<script lang="ts">
    import { canExportNative, type ExportFormat } from "../../platform/notes.ts";
    import { availableFileFormats, type CopyKind } from "../../modules/noteExport.ts";
    import Menu, { type MenuItem } from "../Menu.svelte";

    type Props = {
        trigger?: HTMLElement | null;
        align?: "start" | "center" | "end";
        below?: boolean;
        oncopy: (kind: CopyKind) => void;
        onsave: (format: ExportFormat) => void;
        onclose: () => void;
    };

    let { trigger = null, align = "end", below = true, oncopy, onsave, onclose }: Props = $props();

    const FILE_LABELS: Record<ExportFormat, { label: string; ext: string }> = {
        md: { label: "Markdown", ext: ".md" },
        txt: { label: "Plain text", ext: ".txt" },
        docx: { label: "Word", ext: ".docx" },
        pdf: { label: "PDF", ext: ".pdf" },
    };

    const items = $derived.by<MenuItem[]>(() => {
        const files = availableFileFormats(canExportNative()).map((fmt, i) => ({
            id: `save:${fmt}`,
            label: FILE_LABELS[fmt].label,
            ext: FILE_LABELS[fmt].ext,
            icon: "file" as const,
            divider: i === 0,
            section: i === 0 ? "Save as file" : undefined,
        }));
        return [
            { id: "copy:markdown", label: "Copy as Markdown", icon: "copy", section: "Copy" },
            { id: "copy:text", label: "Copy as text", icon: "copy" },
            { id: "copy:rich", label: "Copy with formatting", icon: "copy" },
            ...files,
        ];
    });

    function pick(id: string) {
        if (id.startsWith("copy:")) oncopy(id.slice(5) as CopyKind);
        else if (id.startsWith("save:")) onsave(id.slice(5) as ExportFormat);
    }
</script>

<Menu {items} current="" width={236} {align} {below} {trigger} onpick={pick} {onclose} />
