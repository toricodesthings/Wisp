// Serves the repo root so wireframe options run the real app. From the repo root:
//   pnpm --filter @wisp/desktop exec vite -c ../../developer-docs/design/wireframes/app-kit/vite.config.mjs
// The app's own preview mode supplies every fixture, so no module is swapped out.
import { fileURLToPath } from "node:url";
import app from "../../../../apps/desktop/vite.config.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const desktop = `${root}apps/desktop/src/main.ts`;

export default (env) => {
    const base = app(env);
    return {
        ...base,
        root,
        plugins: [
            ...base.plugins,
            {
                // Kit files live outside the app, so resolve their packages as the app would.
                name: "wisp-kit-resolve",
                enforce: "pre",
                resolveId(id, importer, options) {
                    if (!importer?.includes("/developer-docs/") || !/^[@a-z]/.test(id)) return null;
                    return this.resolve(id, desktop, { ...options, skipSelf: true });
                },
            },
        ],
        // Pre-bundled Svelte for app files and raw Svelte for kit files would be two runtimes: clicks go dead.
        optimizeDeps: { exclude: ["svelte"] },
        server: { ...base.server, port: 1430 },
    };
};
