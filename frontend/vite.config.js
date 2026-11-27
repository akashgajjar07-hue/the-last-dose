import { defineConfig } from "vite";
// base './' keeps every asset path relative, so the site works at
// https://<user>.github.io/the-last-dose/ (project pages) and locally.
export default defineConfig({ base: "./", build: { outDir: "dist", assetsInlineLimit: 0 } });
