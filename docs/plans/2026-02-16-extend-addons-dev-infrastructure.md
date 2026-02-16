# Extend Add-ons: Dev Infrastructure + Product Design

> Created: 2026-02-16
> Status: Approved

---

## Context

Extend is pivoting from API reselling (Antigravity) to building Google Workspace add-ons. The API reselling business is being shut down (Google account bans, fragile infrastructure). The add-ons represent a sustainable product business with built-in distribution via Google Marketplace.

**Revenue target:** $1K+/mo within 3-6 months.

---

## Product Strategy

### Launch Order

| # | Add-on | Build Time | Market Size | Rationale |
|---|--------|-----------|-------------|-----------|
| 1 | Form Choice Limiter | 1-2 weeks | 17M+ installs across competitors | Simplest logic, highest demand |
| 2 | Form Timer | 1 week | 35M+ (education/exam market) | Simple, pairs with #1 |
| 3 | Form Notifications | 1 week | 20M+ | Easy after #1 and #2 |

### Pricing

| Tier | Price | What You Get |
|------|-------|-------------|
| Free | $0 | 1 form, basic limits |
| Pro | $29 lifetime | Unlimited forms, all features for that add-on |
| Suite | $49 lifetime | All current + future add-ons |

### Differentiation

- Beautiful UI (Linear/Raycast aesthetic) vs ugly competitors
- Generous free tier (no crippling, no watermarks)
- No annoying upsell nags
- Consistent brand across all add-ons
- Lifetime pricing (no subscription fatigue)

### Revenue Math

- 3 add-ons, 10K installs in 6 months, 3% conversion = 300 sales
- At $39 avg = ~$1,950/mo by month 6
- Conservative (1% conversion) = ~$650/mo

---

## Development Infrastructure

### Problem

Google Apps Script default dev experience is unusable for serious development:
- Browser-based editor only
- No local testing
- No hot reload
- Manual publish-and-test cycle
- No unit tests

### Solution: Local-First Development

#### Stack

| Layer | Local Dev | Deployed |
|-------|-----------|----------|
| Business logic | TypeScript + Vitest | Bundled to Apps Script (.gs) |
| Sidebar UI | Vite + Preact (or vanilla) | Bundled to single HTML file |
| Google API calls | Mocked locally | Real in Apps Script |
| Deployment | `clasp push` from CLI | Apps Script project |

#### Key Tools

- **clasp** -- Google's CLI for Apps Script. Push/pull code, manage versions.
- **Vite** -- Dev server for sidebar UI. Hot reload, browser preview.
- **Vitest** -- Unit testing for business logic with mocked Google services.
- **esbuild/rollup** -- Bundle TypeScript into Apps Script-compatible JS.

### Monorepo Structure

```
extend-addons/
├── packages/
│   ├── shared/                    # Shared types, utils, UI components
│   │   ├── src/
│   │   │   ├── types.ts           # Shared TypeScript types
│   │   │   ├── utils.ts           # Common utilities
│   │   │   └── ui/                # Shared UI components (if using Preact)
│   │   └── tests/
│   ├── form-choice-limiter/
│   │   ├── src/
│   │   │   ├── server/            # Apps Script server-side code
│   │   │   │   ├── main.ts        # Entry point, menu/trigger setup
│   │   │   │   ├── limits.ts      # Core limit-checking logic
│   │   │   │   └── storage.ts     # PropertiesService wrapper
│   │   │   ├── ui/                # Sidebar Vite app
│   │   │   │   ├── index.html
│   │   │   │   ├── main.ts
│   │   │   │   ├── App.tsx        # Sidebar root component
│   │   │   │   └── components/
│   │   │   └── mocks/             # Google service mocks for testing
│   │   │       ├── FormApp.ts
│   │   │       └── PropertiesService.ts
│   │   ├── tests/
│   │   │   ├── limits.test.ts
│   │   │   └── storage.test.ts
│   │   ├── dist/                  # Built output (clasp pushes this)
│   │   ├── .clasp.json            # Links to Apps Script project
│   │   └── appsscript.json        # Apps Script manifest
│   ├── form-timer/
│   │   └── (same structure)
│   └── form-notifications/
│       └── (same structure)
├── scripts/
│   ├── build.ts                   # Build add-on for deployment
│   ├── deploy.ts                  # clasp push wrapper
│   └── dev-ui.ts                  # Start Vite for sidebar dev
├── vitest.config.ts
├── tsconfig.json
├── pnpm-workspace.yaml
└── package.json
```

### Dev Workflow

```bash
# Develop sidebar UI (hot reload in browser)
pnpm dev:ui --addon=form-choice-limiter

# Run all tests
pnpm test

# Run tests for specific add-on
pnpm test --filter=form-choice-limiter

# Build specific add-on
pnpm build --addon=form-choice-limiter

# Deploy to Google (clasp push)
pnpm deploy --addon=form-choice-limiter

# Deploy all add-ons
pnpm deploy:all
```

### Build Pipeline

```
TypeScript source
      |
      v
esbuild/rollup (bundle server code into single .gs file)
      +
Vite build (bundle sidebar UI into single .html file)
      |
      v
dist/ folder
      |
      v
clasp push → Apps Script project
```

### Google API Mocking Strategy

Pure business logic is tested with mocked Google services:

```typescript
// mocks/FormApp.ts
export const FormApp = {
  getActiveForm: () => ({
    getItems: () => mockItems,
    getTitle: () => "Test Form",
    getId: () => "test-form-id",
  }),
};

// mocks/PropertiesService.ts
const store: Record<string, string> = {};
export const PropertiesService = {
  getScriptProperties: () => ({
    getProperty: (key: string) => store[key] || null,
    setProperty: (key: string, value: string) => { store[key] = value; },
    deleteProperty: (key: string) => { delete store[key]; },
  }),
};
```

### What Can't Be Tested Locally

- Actual form trigger firing (onFormSubmit)
- OAuth/permissions flow
- Marketplace listing appearance
- Real sidebar rendering inside Google Forms

These require a test deployment via `clasp push` to a dev Apps Script project.

---

## Implementation Phases

### Phase 0: Dev Infrastructure (this session)
- Scaffold monorepo
- Set up clasp, Vite, Vitest, build pipeline
- Create Google service mocks
- Verify end-to-end: write code locally -> test -> build -> deploy to Apps Script

### Phase 1: Form Choice Limiter (1-2 weeks)
- Server-side logic (limit tracking, form submission handler)
- Sidebar UI (set limits per choice, view remaining)
- Integration testing with real Google Forms
- Marketplace listing

### Phase 2: Form Timer (1 week)
- Countdown timer for form submissions
- Leverages shared UI components from Phase 1

### Phase 3: Form Notifications (1 week)
- Custom email alerts on form submissions
- Leverages shared infrastructure

---

## Decisions Made

1. **Monorepo** -- all add-ons share types, utils, UI components
2. **TypeScript** -- type safety, better DX
3. **Vite for sidebar** -- modern dev experience for what's essentially an iframe
4. **Vitest** -- fast, TypeScript-native testing
5. **Lifetime pricing** -- no churn, creates urgency as suite grows
6. **pnpm** -- fast, disk-efficient package manager
7. **Form Choice Limiter first** -- simplest, most validated market

---

*Approved by Sagar on 2026-02-16.*
