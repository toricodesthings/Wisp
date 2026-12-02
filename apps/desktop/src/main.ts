import { isTauri } from "@tauri-apps/api/core";
import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";
import { installGlobalErrorHandlers } from "./lib/log";

if (!isTauri()) document.documentElement.dataset.preview = "";

installGlobalErrorHandlers();
if (import.meta.env.DEV) {
    void import("./lib/dev/bridge.ts").then((m) => m.startDevLogging());
}

export default mount(App, { target: document.getElementById("app")! });
