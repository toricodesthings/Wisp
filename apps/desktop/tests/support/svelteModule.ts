import { randomUUID } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compileModule } from "svelte/compiler";

export interface CompiledModule<T> {
    mod: T;
    cleanup: () => void;
}

export async function loadSvelteModule<T = Record<string, unknown>>(sourceUrl: URL): Promise<CompiledModule<T>> {
    const sourcePath = fileURLToPath(sourceUrl);
    const ts = readFileSync(sourcePath, "utf8");
    const js = compileModule(stripTypeScriptTypes(ts), {
        generate: "client",
        filename: basename(sourcePath).replace(/\.ts$/, ".js"),
    }).js.code;
    const tempPath = join(dirname(sourcePath), `.${basename(sourcePath)}.${randomUUID()}.compiled.mjs`);
    writeFileSync(tempPath, js);
    const cleanup = () => rmSync(tempPath, { force: true });
    try {
        const mod = (await import(pathToFileURL(tempPath).href)) as T;
        return { mod, cleanup };
    } catch (error) {
        cleanup();
        throw error;
    }
}
