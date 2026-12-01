import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Pinned PawnIO releases, shipped byte-for-byte unmodified (see THIRD_PARTY_NOTICES.md).
const SETUP = {
    url: "https://github.com/namazso/PawnIO.Setup/releases/download/2.2.0/PawnIO_setup.exe",
    sha256: "1f519a22e47187f70a1379a48ca604981c4fcf694f4e65b734aaa74a9fba3032",
};
const MODULES = {
    url: "https://github.com/namazso/PawnIO.Modules/releases/download/0.2.12/release_0_2_12.zip",
    sha256: "09698897ce19b92f1043a2e322cfcf0b1fe823e0b576971b178a65244fb0af9d",
    files: ["AMDFamily17.bin", "IntelMSR.bin", "COPYING"],
};

const dir = fileURLToPath(new URL("../src-tauri/resources/pawnio/", import.meta.url));
const want = ["PawnIO_setup.exe", ...MODULES.files];

async function get({ url, sha256 }) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const bytes = Buffer.from(await res.arrayBuffer());
    const got = createHash("sha256").update(bytes).digest("hex");
    if (got !== sha256) throw new Error(`${url}: SHA-256 ${got}, expected ${sha256}`);
    return bytes;
}

if (process.platform === "win32" && !want.every((f) => existsSync(join(dir, f)))) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "PawnIO_setup.exe"), await get(SETUP));
    const zip = join(dir, "modules.zip");
    writeFileSync(zip, await get(MODULES));
    // Windows' own bsdtar reads zip; Git's GNU tar earlier on PATH would not.
    execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), [
        "-xf",
        zip,
        "-C",
        dir,
        ...MODULES.files,
    ]);
    rmSync(zip);
}
