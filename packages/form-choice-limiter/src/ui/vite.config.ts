import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [preact(), viteSingleFile()],
  root: ".",
  build: {
    outDir: "dist",
    assetsInlineLimit: 100000,
  },
});
