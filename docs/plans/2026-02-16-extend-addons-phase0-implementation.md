# Extend Add-ons: Phase 0 Dev Infrastructure - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Scaffold a monorepo with local TypeScript development, testing, sidebar UI dev server, and Apps Script deployment pipeline -- so add-ons can be built, tested, and deployed without touching the browser-based Apps Script editor.

**Architecture:** pnpm monorepo with shared packages. Each add-on has server-side logic (TypeScript bundled via esbuild + esbuild-gas-plugin to .gs), a sidebar UI (Vite + Preact bundled to single HTML), and Google service mocks for local testing with Vitest. Deployment via clasp CLI.

**Tech Stack:** pnpm, TypeScript, esbuild + esbuild-gas-plugin, Vite, Preact, Vitest, clasp

---

## Task 1: Initialize Monorepo Root

**Files:**
- Create: `~/Developer/extend-addons/package.json`
- Create: `~/Developer/extend-addons/pnpm-workspace.yaml`
- Create: `~/Developer/extend-addons/tsconfig.json`
- Create: `~/Developer/extend-addons/.gitignore`

**Step 1: Create directory and initialize git**

```bash
mkdir -p ~/Developer/extend-addons
cd ~/Developer/extend-addons
git init
```

**Step 2: Create pnpm-workspace.yaml**

```yaml
packages:
  - "packages/*"
```

**Step 3: Create root package.json**

```json
{
  "name": "extend-addons",
  "private": true,
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "node scripts/build.mjs",
    "dev:ui": "node scripts/dev-ui.mjs"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "vitest": "^3.0.0",
    "esbuild": "^0.24.0",
    "esbuild-gas-plugin": "^0.8.0",
    "@anthropic-ai/claude-code": "latest"
  }
}
```

**Step 4: Create root tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "jsx": "react-jsx",
    "jsxImportSource": "preact"
  },
  "exclude": ["node_modules", "dist"]
}
```

**Step 5: Create .gitignore**

```
node_modules/
dist/
.clasp.json
*.js.map
.DS_Store
```

**Step 6: Install dependencies**

```bash
cd ~/Developer/extend-addons
pnpm install
```

**Step 7: Commit**

```bash
git add -A
git commit -m "chore: initialize monorepo root with pnpm workspace"
```

---

## Task 2: Create Shared Package

**Files:**
- Create: `~/Developer/extend-addons/packages/shared/package.json`
- Create: `~/Developer/extend-addons/packages/shared/tsconfig.json`
- Create: `~/Developer/extend-addons/packages/shared/src/types.ts`
- Create: `~/Developer/extend-addons/packages/shared/src/index.ts`

**Step 1: Create shared package.json**

```json
{
  "name": "@extend-addons/shared",
  "version": "0.1.0",
  "private": true,
  "main": "src/index.ts",
  "types": "src/index.ts"
}
```

**Step 2: Create shared tsconfig.json**

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src"]
}
```

**Step 3: Create shared types**

`packages/shared/src/types.ts`:

```typescript
/** Configuration for a single choice limit */
export interface ChoiceLimit {
  /** The form item (question) ID */
  itemId: number;
  /** The choice value string */
  choiceValue: string;
  /** Maximum allowed responses for this choice */
  limit: number;
  /** Current count of responses */
  current: number;
}

/** All limits for a form */
export interface FormLimits {
  formId: string;
  limits: ChoiceLimit[];
}

/** Result of checking a form submission against limits */
export interface LimitCheckResult {
  allowed: boolean;
  /** Which choices exceeded their limit */
  exceeded: Array<{
    itemId: number;
    choiceValue: string;
    limit: number;
    current: number;
  }>;
}

/** Storage interface -- abstracts PropertiesService for testing */
export interface StorageAdapter {
  get(key: string): string | null;
  set(key: string, value: string): void;
  delete(key: string): void;
}
```

**Step 4: Create shared index**

`packages/shared/src/index.ts`:

```typescript
export * from "./types";
```

**Step 5: Commit**

```bash
git add packages/shared
git commit -m "feat: add shared package with core types"
```

---

## Task 3: Create Google Service Mocks

**Files:**
- Create: `~/Developer/extend-addons/packages/shared/src/mocks/FormApp.ts`
- Create: `~/Developer/extend-addons/packages/shared/src/mocks/PropertiesService.ts`
- Create: `~/Developer/extend-addons/packages/shared/src/mocks/index.ts`
- Create: `~/Developer/extend-addons/packages/shared/src/mocks/HtmlService.ts`

**Step 1: Create FormApp mock**

`packages/shared/src/mocks/FormApp.ts`:

```typescript
export interface MockFormItem {
  id: number;
  title: string;
  type: "MULTIPLE_CHOICE" | "CHECKBOX" | "LIST";
  choices: string[];
}

export interface MockForm {
  id: string;
  title: string;
  items: MockFormItem[];
}

export function createMockFormApp(form: MockForm) {
  const items = form.items.map((item) => ({
    getId: () => item.id,
    getTitle: () => item.title,
    getType: () => ({ name: () => item.type }),
    asMultipleChoiceItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
    asCheckboxItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
    asListItem: () => ({
      getChoices: () =>
        item.choices.map((c) => ({
          getValue: () => c,
        })),
    }),
  }));

  return {
    getActiveForm: () => ({
      getId: () => form.id,
      getTitle: () => form.title,
      getItems: () => items,
    }),
  };
}
```

**Step 2: Create PropertiesService mock**

`packages/shared/src/mocks/PropertiesService.ts`:

```typescript
import type { StorageAdapter } from "../types";

export function createMockStorage(
  initial: Record<string, string> = {},
): StorageAdapter {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get: (key: string) => store.get(key) ?? null,
    set: (key: string, value: string) => {
      store.set(key, value);
    },
    delete: (key: string) => {
      store.delete(key);
    },
  };
}
```

**Step 3: Create HtmlService mock**

`packages/shared/src/mocks/HtmlService.ts`:

```typescript
export function createMockHtmlService() {
  return {
    createHtmlOutputFromFile: (filename: string) => ({
      setTitle: (title: string) => ({
        setWidth: (width: number) => ({ getContent: () => `<html>${filename}</html>` }),
      }),
    }),
    createHtmlOutput: (html: string) => ({
      setTitle: (title: string) => ({
        setWidth: (width: number) => ({ getContent: () => html }),
      }),
    }),
  };
}
```

**Step 4: Create mocks index**

`packages/shared/src/mocks/index.ts`:

```typescript
export { createMockFormApp } from "./FormApp";
export type { MockForm, MockFormItem } from "./FormApp";
export { createMockStorage } from "./PropertiesService";
export { createMockHtmlService } from "./HtmlService";
```

**Step 5: Update shared index to export mocks**

`packages/shared/src/index.ts`:

```typescript
export * from "./types";
export * from "./mocks";
```

**Step 6: Commit**

```bash
git add packages/shared/src/mocks
git commit -m "feat: add Google service mocks for local testing"
```

---

## Task 4: Scaffold Form Choice Limiter Add-on

**Files:**
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/package.json`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/tsconfig.json`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/appsscript.json`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/server/storage.ts`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/server/limits.ts`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/server/main.ts`

**Step 1: Create package.json**

```json
{
  "name": "@extend-addons/form-choice-limiter",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "build": "node ../../scripts/build.mjs form-choice-limiter",
    "build:ui": "vite build src/ui",
    "dev:ui": "vite src/ui",
    "deploy": "node ../../scripts/build.mjs form-choice-limiter && cd dist && npx @google/clasp push"
  },
  "dependencies": {
    "@extend-addons/shared": "workspace:*"
  },
  "devDependencies": {
    "preact": "^10.25.0",
    "vite": "^6.1.0",
    "@preact/preset-vite": "^2.9.0"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "dist"
  },
  "include": ["src"]
}
```

**Step 3: Create appsscript.json (Apps Script manifest)**

```json
{
  "timeZone": "Asia/Kolkata",
  "dependencies": {},
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "addOns": {
    "common": {
      "name": "Form Choice Limiter by Extend",
      "logoUrl": "https://extend.tools/logo-32.png",
      "homepageTrigger": {
        "runFunction": "onHomepage"
      }
    },
    "forms": {
      "onOpenTriggerFunction": "onOpen",
      "formSubmitTriggerFunction": "onFormSubmit"
    }
  },
  "oauthScopes": [
    "https://www.googleapis.com/auth/forms.currentonly",
    "https://www.googleapis.com/auth/script.container.ui"
  ]
}
```

**Step 4: Create storage adapter (server-side)**

`packages/form-choice-limiter/src/server/storage.ts`:

```typescript
import type { StorageAdapter } from "@extend-addons/shared";

/**
 * Production storage using Apps Script PropertiesService.
 * In tests, use createMockStorage() instead.
 */
export function createPropertiesStorage(): StorageAdapter {
  const props = PropertiesService.getScriptProperties();
  return {
    get: (key: string) => props.getProperty(key),
    set: (key: string, value: string) => props.setProperty(key, value),
    delete: (key: string) => props.deleteProperty(key),
  };
}
```

**Step 5: Create limits logic (pure business logic)**

`packages/form-choice-limiter/src/server/limits.ts`:

```typescript
import type {
  ChoiceLimit,
  FormLimits,
  LimitCheckResult,
  StorageAdapter,
} from "@extend-addons/shared";

const LIMITS_KEY_PREFIX = "limits_";

/** Get all limits for a form */
export function getFormLimits(
  storage: StorageAdapter,
  formId: string,
): FormLimits {
  const raw = storage.get(LIMITS_KEY_PREFIX + formId);
  if (!raw) {
    return { formId, limits: [] };
  }
  return JSON.parse(raw) as FormLimits;
}

/** Save limits for a form */
export function saveFormLimits(
  storage: StorageAdapter,
  formLimits: FormLimits,
): void {
  storage.set(LIMITS_KEY_PREFIX + formLimits.formId, JSON.stringify(formLimits));
}

/** Set a limit for a specific choice */
export function setChoiceLimit(
  storage: StorageAdapter,
  formId: string,
  itemId: number,
  choiceValue: string,
  limit: number,
): void {
  const formLimits = getFormLimits(storage, formId);
  const existing = formLimits.limits.find(
    (l) => l.itemId === itemId && l.choiceValue === choiceValue,
  );
  if (existing) {
    existing.limit = limit;
  } else {
    formLimits.limits.push({ itemId, choiceValue, limit, current: 0 });
  }
  saveFormLimits(storage, formLimits);
}

/** Increment count for selected choices and check limits */
export function processSubmission(
  storage: StorageAdapter,
  formId: string,
  selections: Array<{ itemId: number; choiceValue: string }>,
): LimitCheckResult {
  const formLimits = getFormLimits(storage, formId);
  const exceeded: LimitCheckResult["exceeded"] = [];

  for (const selection of selections) {
    const limit = formLimits.limits.find(
      (l) =>
        l.itemId === selection.itemId &&
        l.choiceValue === selection.choiceValue,
    );
    if (limit) {
      limit.current++;
      if (limit.current > limit.limit) {
        exceeded.push({
          itemId: limit.itemId,
          choiceValue: limit.choiceValue,
          limit: limit.limit,
          current: limit.current,
        });
      }
    }
  }

  saveFormLimits(storage, formLimits);
  return { allowed: exceeded.length === 0, exceeded };
}

/** Get remaining spots for all limited choices in a form */
export function getRemainingSpots(
  storage: StorageAdapter,
  formId: string,
): Array<{ itemId: number; choiceValue: string; remaining: number }> {
  const formLimits = getFormLimits(storage, formId);
  return formLimits.limits.map((l) => ({
    itemId: l.itemId,
    choiceValue: l.choiceValue,
    remaining: Math.max(0, l.limit - l.current),
  }));
}
```

**Step 6: Create main entry point (Apps Script glue)**

`packages/form-choice-limiter/src/server/main.ts`:

```typescript
import { createPropertiesStorage } from "./storage";
import {
  getFormLimits,
  setChoiceLimit,
  processSubmission,
  getRemainingSpots,
} from "./limits";

// These functions are exposed as top-level Apps Script functions
// via esbuild-gas-plugin

function onOpen(_e: GoogleAppsScript.Events.FormsOnOpen) {
  FormApp.getUi()
    .createMenu("Choice Limiter")
    .addItem("Configure Limits", "showSidebar")
    .addToUi();
}

function showSidebar() {
  const html = HtmlService.createHtmlOutputFromFile("sidebar")
    .setTitle("Choice Limiter");
  FormApp.getUi().showSidebar(html);
}

function onFormSubmit(e: GoogleAppsScript.Events.FormsOnFormSubmit) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const response = e.response;
  const itemResponses = response.getItemResponses();

  const selections = itemResponses.map((ir) => ({
    itemId: ir.getItem().getId(),
    choiceValue: String(ir.getResponse()),
  }));

  processSubmission(storage, formId, selections);
}

// API functions called from sidebar via google.script.run
function getFormConfig() {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const items = form.getItems();

  const formItems = items
    .filter((item) => {
      const type = item.getType().name();
      return (
        type === "MULTIPLE_CHOICE" || type === "CHECKBOX" || type === "LIST"
      );
    })
    .map((item) => {
      const type = item.getType().name();
      let choices: string[] = [];
      if (type === "MULTIPLE_CHOICE") {
        choices = item
          .asMultipleChoiceItem()
          .getChoices()
          .map((c) => c.getValue());
      } else if (type === "CHECKBOX") {
        choices = item
          .asCheckboxItem()
          .getChoices()
          .map((c) => c.getValue());
      } else if (type === "LIST") {
        choices = item
          .asListItem()
          .getChoices()
          .map((c) => c.getValue());
      }
      return { id: item.getId(), title: item.getTitle(), type, choices };
    });

  const limits = getFormLimits(storage, formId);
  const remaining = getRemainingSpots(storage, formId);

  return { formId, items: formItems, limits, remaining };
}

function setLimit(itemId: number, choiceValue: string, limit: number) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  setChoiceLimit(storage, form.getId(), itemId, choiceValue, limit);
}

function removeLimit(itemId: number, choiceValue: string) {
  const storage = createPropertiesStorage();
  const form = FormApp.getActiveForm();
  const formId = form.getId();
  const formLimits = getFormLimits(storage, formId);
  formLimits.limits = formLimits.limits.filter(
    (l) => !(l.itemId === itemId && l.choiceValue === choiceValue),
  );
  const { saveFormLimits } = require("./limits");
  saveFormLimits(storage, formLimits);
}

// Expose to Apps Script global scope -- esbuild-gas-plugin handles this
// @ts-ignore
globalThis.onOpen = onOpen;
// @ts-ignore
globalThis.showSidebar = showSidebar;
// @ts-ignore
globalThis.onFormSubmit = onFormSubmit;
// @ts-ignore
globalThis.getFormConfig = getFormConfig;
// @ts-ignore
globalThis.setLimit = setLimit;
// @ts-ignore
globalThis.removeLimit = removeLimit;
```

**Step 7: Commit**

```bash
git add packages/form-choice-limiter
git commit -m "feat: scaffold form-choice-limiter add-on with server logic"
```

---

## Task 5: Write Tests for Limits Logic

**Files:**
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/tests/limits.test.ts`
- Create: `~/Developer/extend-addons/vitest.config.ts`

**Step 1: Create vitest.config.ts at root**

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/tests/**/*.test.ts"],
  },
});
```

**Step 2: Write failing tests**

`packages/form-choice-limiter/tests/limits.test.ts`:

```typescript
import { describe, it, expect, beforeEach } from "vitest";
import { createMockStorage } from "@extend-addons/shared";
import type { StorageAdapter } from "@extend-addons/shared";
import {
  getFormLimits,
  setChoiceLimit,
  processSubmission,
  getRemainingSpots,
} from "../src/server/limits";

describe("limits", () => {
  let storage: StorageAdapter;
  const formId = "test-form-123";

  beforeEach(() => {
    storage = createMockStorage();
  });

  describe("getFormLimits", () => {
    it("returns empty limits for new form", () => {
      const result = getFormLimits(storage, formId);
      expect(result).toEqual({ formId, limits: [] });
    });
  });

  describe("setChoiceLimit", () => {
    it("adds a new limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(1);
      expect(result.limits[0]).toEqual({
        itemId: 1,
        choiceValue: "Option A",
        limit: 10,
        current: 0,
      });
    });

    it("updates existing limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      setChoiceLimit(storage, formId, 1, "Option A", 20);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(1);
      expect(result.limits[0].limit).toBe(20);
    });

    it("handles multiple choices independently", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      setChoiceLimit(storage, formId, 1, "Option B", 5);
      setChoiceLimit(storage, formId, 2, "Yes", 50);
      const result = getFormLimits(storage, formId);
      expect(result.limits).toHaveLength(3);
    });
  });

  describe("processSubmission", () => {
    it("increments count for tracked choices", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const result = getFormLimits(storage, formId);
      expect(result.limits[0].current).toBe(1);
    });

    it("returns allowed when under limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      expect(result.allowed).toBe(true);
      expect(result.exceeded).toHaveLength(0);
    });

    it("returns exceeded when over limit", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      expect(result.allowed).toBe(false);
      expect(result.exceeded).toHaveLength(1);
      expect(result.exceeded[0].choiceValue).toBe("Option A");
    });

    it("ignores untracked choices", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      const result = processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option B" },
      ]);
      expect(result.allowed).toBe(true);
    });
  });

  describe("getRemainingSpots", () => {
    it("returns remaining spots for all limits", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 10);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots).toHaveLength(1);
      expect(spots[0].remaining).toBe(8);
    });

    it("returns 0 when limit reached", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots[0].remaining).toBe(0);
    });

    it("never returns negative remaining", () => {
      setChoiceLimit(storage, formId, 1, "Option A", 1);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      processSubmission(storage, formId, [
        { itemId: 1, choiceValue: "Option A" },
      ]);
      const spots = getRemainingSpots(storage, formId);
      expect(spots[0].remaining).toBe(0);
    });
  });
});
```

**Step 3: Run tests to verify they pass**

```bash
cd ~/Developer/extend-addons
pnpm test
```

Expected: All 10 tests PASS.

**Step 4: Commit**

```bash
git add vitest.config.ts packages/form-choice-limiter/tests
git commit -m "test: add unit tests for limits logic"
```

---

## Task 6: Build Pipeline (esbuild + esbuild-gas-plugin)

**Files:**
- Create: `~/Developer/extend-addons/scripts/build.mjs`

**Step 1: Create build script**

`scripts/build.mjs`:

```javascript
import { build } from "esbuild";
import { GasPlugin } from "esbuild-gas-plugin";
import { cpSync, existsSync, mkdirSync } from "fs";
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
  const { rmSync } = await import("fs");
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
  external: [],
  // Apps Script globals -- don't try to resolve these
  define: {},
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

console.log(`Build complete: ${distDir}`);
console.log("Files:");
const { readdirSync } = await import("fs");
readdirSync(distDir).forEach((f) => console.log(`  ${f}`));
```

**Step 2: Test the build**

```bash
cd ~/Developer/extend-addons
node scripts/build.mjs form-choice-limiter
```

Expected output:
```
Building server code for form-choice-limiter...
Build complete: .../packages/form-choice-limiter/dist
Files:
  Code.js
  appsscript.json
```

**Step 3: Verify Code.js has top-level function declarations**

```bash
head -20 ~/Developer/extend-addons/packages/form-choice-limiter/dist/Code.js
```

Expected: Should see `function onOpen(`, `function showSidebar(`, etc. exposed at top level by esbuild-gas-plugin.

**Step 4: Commit**

```bash
git add scripts/build.mjs
git commit -m "feat: add esbuild build pipeline for Apps Script bundling"
```

---

## Task 7: Sidebar UI with Vite + Preact

**Files:**
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/ui/index.html`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/ui/main.tsx`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/ui/App.tsx`
- Create: `~/Developer/extend-addons/packages/form-choice-limiter/src/ui/vite.config.ts`

**Step 1: Install Preact + Vite preset**

```bash
cd ~/Developer/extend-addons
pnpm install --filter @extend-addons/form-choice-limiter
```

**Step 2: Create vite.config.ts for sidebar**

`packages/form-choice-limiter/src/ui/vite.config.ts`:

```typescript
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

export default defineConfig({
  plugins: [preact()],
  root: ".",
  build: {
    outDir: "dist",
    // Inline everything into a single HTML file (Apps Script requirement)
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
```

**Step 3: Create index.html**

`packages/form-choice-limiter/src/ui/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Choice Limiter</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 13px;
      color: #1a1a1a;
      padding: 16px;
      background: #fff;
    }
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="./main.tsx"></script>
</body>
</html>
```

**Step 4: Create main.tsx**

`packages/form-choice-limiter/src/ui/main.tsx`:

```tsx
import { render } from "preact";
import { App } from "./App";

render(<App />, document.getElementById("app")!);
```

**Step 5: Create App.tsx (placeholder)**

`packages/form-choice-limiter/src/ui/App.tsx`:

```tsx
import { useState, useEffect } from "preact/hooks";

// In production, google.script.run is available
// In local dev, we mock it
const isLocalDev = typeof google === "undefined";

interface FormItem {
  id: number;
  title: string;
  type: string;
  choices: string[];
}

interface FormConfig {
  formId: string;
  items: FormItem[];
  limits: { formId: string; limits: Array<{ itemId: number; choiceValue: string; limit: number; current: number }> };
  remaining: Array<{ itemId: number; choiceValue: string; remaining: number }>;
}

// Mock data for local development
const mockConfig: FormConfig = {
  formId: "mock-form-1",
  items: [
    { id: 1, title: "Choose your workshop", type: "MULTIPLE_CHOICE", choices: ["React Workshop", "Vue Workshop", "Svelte Workshop"] },
    { id: 2, title: "Lunch preference", type: "LIST", choices: ["Vegetarian", "Non-vegetarian", "Vegan"] },
  ],
  limits: { formId: "mock-form-1", limits: [
    { itemId: 1, choiceValue: "React Workshop", limit: 20, current: 15 },
    { itemId: 1, choiceValue: "Vue Workshop", limit: 15, current: 15 },
  ]},
  remaining: [
    { itemId: 1, choiceValue: "React Workshop", remaining: 5 },
    { itemId: 1, choiceValue: "Vue Workshop", remaining: 0 },
  ],
};

export function App() {
  const [config, setConfig] = useState<FormConfig | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isLocalDev) {
      setTimeout(() => { setConfig(mockConfig); setLoading(false); }, 300);
    } else {
      // @ts-ignore
      google.script.run
        .withSuccessHandler((data: FormConfig) => { setConfig(data); setLoading(false); })
        .withFailureHandler((err: Error) => { console.error(err); setLoading(false); })
        .getFormConfig();
    }
  }, []);

  if (loading) return <div style={{ padding: "24px", textAlign: "center", color: "#666" }}>Loading...</div>;
  if (!config) return <div style={{ padding: "24px", color: "#d32f2f" }}>Failed to load form config.</div>;

  return (
    <div>
      <h2 style={{ fontSize: "15px", fontWeight: 600, marginBottom: "16px" }}>Choice Limiter</h2>
      {config.items.map((item) => (
        <div key={item.id} style={{ marginBottom: "20px" }}>
          <h3 style={{ fontSize: "13px", fontWeight: 500, marginBottom: "8px", color: "#333" }}>{item.title}</h3>
          {item.choices.map((choice) => {
            const limit = config.limits.limits.find((l) => l.itemId === item.id && l.choiceValue === choice);
            const spot = config.remaining.find((r) => r.itemId === item.id && r.choiceValue === choice);
            return (
              <div key={choice} style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "6px", padding: "6px 8px", background: "#f5f5f5", borderRadius: "6px" }}>
                <span style={{ flex: 1, fontSize: "12px" }}>{choice}</span>
                {limit ? (
                  <span style={{ fontSize: "11px", color: spot && spot.remaining === 0 ? "#d32f2f" : "#666" }}>
                    {spot ? spot.remaining : "?"}/{limit.limit}
                  </span>
                ) : (
                  <span style={{ fontSize: "11px", color: "#999" }}>No limit</span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
```

**Step 6: Add dev:ui script to root package.json**

`scripts/dev-ui.mjs`:

```javascript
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
```

**Step 7: Test local sidebar dev**

```bash
cd ~/Developer/extend-addons
node scripts/dev-ui.mjs form-choice-limiter
```

Expected: Vite dev server starts, sidebar UI visible at http://localhost:5173 with mock data.

**Step 8: Commit**

```bash
git add packages/form-choice-limiter/src/ui scripts/dev-ui.mjs
git commit -m "feat: add sidebar UI with Vite + Preact and local dev server"
```

---

## Task 8: Build Sidebar into Single HTML for Apps Script

**Files:**
- Modify: `~/Developer/extend-addons/packages/form-choice-limiter/src/ui/vite.config.ts`
- Modify: `~/Developer/extend-addons/scripts/build.mjs`

**Step 1: Install vite-plugin-singlefile**

```bash
cd ~/Developer/extend-addons
pnpm add -D vite-plugin-singlefile --filter @extend-addons/form-choice-limiter
```

**Step 2: Update vite.config.ts to inline everything**

`packages/form-choice-limiter/src/ui/vite.config.ts`:

```typescript
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  plugins: [preact(), viteSingleFile()],
  root: ".",
  build: {
    outDir: "dist",
    assetsInlineLimit: 100000, // inline everything
  },
});
```

**Step 3: Test full build (server + UI)**

```bash
cd ~/Developer/extend-addons

# Build sidebar first
cd packages/form-choice-limiter/src/ui && npx vite build --config vite.config.ts && cd ../../../..

# Build server + copy sidebar
node scripts/build.mjs form-choice-limiter
```

Expected: `dist/` contains `Code.js`, `appsscript.json`, `sidebar.html` (single file with all CSS/JS inlined).

**Step 4: Verify sidebar.html is self-contained**

```bash
wc -l ~/Developer/extend-addons/packages/form-choice-limiter/dist/sidebar.html
```

Expected: Single HTML file, no external references.

**Step 5: Commit**

```bash
git add -A
git commit -m "feat: build sidebar as single HTML file for Apps Script"
```

---

## Task 9: Deploy Script (clasp push wrapper)

**Files:**
- Create: `~/Developer/extend-addons/scripts/deploy.mjs`

**Step 1: Create deploy script**

`scripts/deploy.mjs`:

```javascript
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
const distDir = resolve(addonDir, "dist");
const claspFile = resolve(addonDir, ".clasp.json");

if (!existsSync(claspFile)) {
  console.error(`No .clasp.json found at ${claspFile}`);
  console.error(
    "Run: cd packages/" + addon + " && npx @google/clasp create --type forms --rootDir dist",
  );
  process.exit(1);
}

// Build first
console.log("Building...");
execSync(`node scripts/build.mjs ${addon}`, { cwd: root, stdio: "inherit" });

// Push to Apps Script
console.log("Pushing to Apps Script...");
execSync("npx @google/clasp push", { cwd: addonDir, stdio: "inherit" });

console.log("Deploy complete.");
```

**Step 2: Commit**

```bash
git add scripts/deploy.mjs
git commit -m "feat: add clasp deploy script"
```

---

## Task 10: End-to-End Verification

**Step 1: Run all tests**

```bash
cd ~/Developer/extend-addons
pnpm test
```

Expected: All tests pass.

**Step 2: Run full build**

```bash
cd ~/Developer/extend-addons/packages/form-choice-limiter/src/ui && npx vite build --config vite.config.ts && cd ../../../..
node scripts/build.mjs form-choice-limiter
```

Expected: `dist/` has `Code.js`, `appsscript.json`, `sidebar.html`.

**Step 3: Start sidebar dev server**

```bash
node scripts/dev-ui.mjs form-choice-limiter
```

Expected: Sidebar visible at localhost with mock data, hot reload works.

**Step 4: Verify Code.js has correct structure**

```bash
grep "^function " ~/Developer/extend-addons/packages/form-choice-limiter/dist/Code.js
```

Expected: Top-level functions: `onOpen`, `showSidebar`, `onFormSubmit`, `getFormConfig`, `setLimit`, `removeLimit`.

**Step 5: Create clasp project (requires Google auth -- manual step)**

```bash
cd ~/Developer/extend-addons/packages/form-choice-limiter
npx @google/clasp login
npx @google/clasp create --type forms --title "Extend: Choice Limiter (Dev)" --rootDir dist
```

This creates `.clasp.json` with the Apps Script project ID. This is a one-time manual step.

**Step 6: Deploy to Apps Script**

```bash
cd ~/Developer/extend-addons
node scripts/deploy.mjs form-choice-limiter
```

Expected: Code pushed to Apps Script project. Can verify at https://script.google.com.

**Step 7: Final commit**

```bash
git add -A
git commit -m "chore: verify end-to-end build, test, deploy pipeline"
```

---

## Summary

| Task | What | Commit |
|------|------|--------|
| 1 | Monorepo root (pnpm, TypeScript, git) | `chore: initialize monorepo root` |
| 2 | Shared package (types, exports) | `feat: shared package with core types` |
| 3 | Google service mocks (FormApp, PropertiesService) | `feat: Google service mocks` |
| 4 | Form Choice Limiter scaffold (server logic) | `feat: scaffold form-choice-limiter` |
| 5 | Unit tests for limits logic | `test: unit tests for limits logic` |
| 6 | esbuild build pipeline | `feat: esbuild build pipeline` |
| 7 | Sidebar UI (Vite + Preact + local dev) | `feat: sidebar UI with Vite + Preact` |
| 8 | Single HTML build for sidebar | `feat: single HTML build` |
| 9 | Deploy script (clasp push) | `feat: clasp deploy script` |
| 10 | End-to-end verification | `chore: verify e2e pipeline` |

**After this plan:** The dev infrastructure is complete. Next plan covers Phase 1 (building out the full Form Choice Limiter product logic, polished UI, and Marketplace listing).
