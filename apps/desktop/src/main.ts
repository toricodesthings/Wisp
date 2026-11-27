import { isTauri } from "@tauri-apps/api/core";
import { mount } from "svelte";
import App from "./App.svelte";
import "./app.css";

if (!isTauri()) document.documentElement.dataset.preview = "";

export default mount(App, { target: document.getElementById("app")! });
