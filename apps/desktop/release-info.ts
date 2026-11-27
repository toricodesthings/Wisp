// @ts-expect-error type error without @types/node package
import { readFileSync } from "node:fs";

const MAX_BULLET_LENGTH = 120;

export function versionLabel(version: string): string {
    return version.startsWith("0.") ? `v${version} Beta` : `v${version}`;
}

export function checkChangelog(markdown: string, version: string): void {
    const tooLong = markdown
        .split(/\r?\n/)
        .filter((line) => line.startsWith("- ") && line.length - 2 > MAX_BULLET_LENGTH);
    if (tooLong.length > 0) {
        throw new Error(
            `CHANGELOG.md bullets must be ${MAX_BULLET_LENGTH} characters or fewer:\n${tooLong.join("\n")}`,
        );
    }
    if (!new RegExp(`^## \\[${version.replaceAll(".", "\\.")}\\]`, "m").test(markdown)) {
        throw new Error(`CHANGELOG.md has no "## [${version}]" release for the root package.json version.`);
    }
}

export function readReleaseInfo(repoRoot: URL) {
    const { version } = JSON.parse(readFileSync(new URL("package.json", repoRoot), "utf8")) as { version?: string };
    if (!version) throw new Error('Root package.json is missing "version".');
    checkChangelog(readFileSync(new URL("CHANGELOG.md", repoRoot), "utf8"), version);
    return { version: versionLabel(version), semver: version };
}
