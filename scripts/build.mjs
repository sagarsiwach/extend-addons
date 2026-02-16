import { build } from "esbuild";
import { GasPlugin } from "esbuild-gas-plugin";
import { cpSync, existsSync, mkdirSync, rmSync, readdirSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const addon = process.argv[2];
if (!addon) {
  console.error("Usage: node scripts/build.mjs <addon-name>");
  console.error("Example: node scripts/build.mjs form-choice-limiter");
  process.exit(1);
}

const addonDir = resolve(root, "packages", addon);
const distDir = resolve(addonDir, "dist");

if (!existsSync(addonDir)) {
  console.error(`Add-on not found: ${addonDir}`);
  process.exit(1);
}

// Clean dist
if (existsSync(distDir)) {
  rmSync(distDir, { recursive: true });
}
mkdirSync(distDir, { recursive: true });

// 1. Bundle server-side code to single .gs-compatible file
console.log(`Building server code for ${addon}...`);
await build({
  entryPoints: [resolve(addonDir, "src/server/main.ts")],
  bundle: true,
  outfile: resolve(distDir, "Code.js"),
  format: "iife",
  target: "es2020",
  plugins: [GasPlugin],
});

// 2. Copy appsscript.json to dist (required by clasp)
cpSync(
  resolve(addonDir, "appsscript.json"),
  resolve(distDir, "appsscript.json"),
);

// 3. If sidebar HTML exists (built by Vite), copy to dist
const sidebarHtml = resolve(addonDir, "src/ui/dist/index.html");
if (existsSync(sidebarHtml)) {
  cpSync(sidebarHtml, resolve(distDir, "sidebar.html"));
  console.log("Copied sidebar.html to dist/");
}

console.log(`\nBuild complete: ${distDir}`);
console.log("Files:");
readdirSync(distDir).forEach((f) => console.log(`  ${f}`));
