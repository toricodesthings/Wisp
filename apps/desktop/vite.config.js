import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
import { readReleaseInfo } from "./release-info.ts";

const host = process.env.TAURI_DEV_HOST;
const release = readReleaseInfo(new URL("../../", import.meta.url));

export default defineConfig(() => ({
    plugins: [tailwindcss(), svelte()],
    define: {
        __WISP_VERSION__: JSON.stringify(release.version),
        // Tauri's CLI sets TAURI_ENV_PLATFORM for `tauri dev` and `tauri build`; only the browser preview keeps fixtures.
        __WISP_PREVIEW__: JSON.stringify(!process.env.TAURI_ENV_PLATFORM),
    },
    clearScreen: false,
    server: {
        port: 1420,
        strictPort: true,
        host: host || "127.0.0.1",
        hmr: host ? { protocol: "ws", host, port: 1421 } : undefined,
        watch: { ignored: ["**/src-tauri/**"] },
    },
}));
