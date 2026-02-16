import { execSync } from "child_process";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const addon = process.argv[2];
if (!addon) {
  console.error("Usage: node scripts/dev-ui.mjs <addon-name>");
  process.exit(1);
}

const uiDir = resolve(root, "packages", addon, "src/ui");
console.log(`Starting Vite dev server for ${addon}...`);
execSync(`npx vite --config vite.config.ts`, { cwd: uiDir, stdio: "inherit" });
