import type { ModuleId } from "../settings.ts";
import type { IconName } from "../ui/icons.ts";

export const MODULE_TABS: Record<ModuleId, { id: ModuleId; label: string; icon: IconName }> = {
    clock: { id: "clock", label: "Clock", icon: "clock" },
    weather: { id: "weather", label: "Weather", icon: "partly" },
    music: { id: "music", label: "Music", icon: "music" },
    finance: { id: "finance", label: "Finance", icon: "finance" },
    system: { id: "system", label: "System", icon: "chip" },
    notes: { id: "notes", label: "Notes", icon: "notes" },
};
