import { execSync } from "child_process";
import { resolve, dirname } from "path";
import { existsSync } from "fs";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const addon = process.argv[2];
if (!addon) {
  console.error("Usage: node scripts/deploy.mjs <addon-name>");
  process.exit(1);
}

const addonDir = resolve(root, "packages", addon);
const claspFile = resolve(addonDir, ".clasp.json");

if (!existsSync(claspFile)) {
  console.error(`No .clasp.json found at ${claspFile}`);
  console.error(
    `Run: cd packages/${addon} && npx @google/clasp create --type forms --rootDir dist`,
  );
  process.exit(1);
}

// Build first
console.log("Building...");
execSync(`node scripts/build.mjs ${addon}`, { cwd: root, stdio: "inherit" });

// Push to Apps Script
console.log("\nPushing to Apps Script...");
execSync("npx @google/clasp push", { cwd: addonDir, stdio: "inherit" });

console.log("\nDeploy complete.");
