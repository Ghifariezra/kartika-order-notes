# Kartika Order Notes — Frontend

Frontend application for **Kartika Order Notes**, an order-tracking tool for the Masakan Kartika catering business (Asah Capstone, team Polaris). Built with React, TypeScript, and Vite, and backed by the [Express API](../express/README.md). This is one part of the Kartika Order Notes monorepo; see the [root README](../README.md) for the overall architecture.

## Table of Contents

- [Kartika Order Notes — Frontend](#kartika-order-notes--frontend)
  - [Table of Contents](#table-of-contents)
  - [Tech Stack](#tech-stack)
  - [Requirements](#requirements)
  - [Getting Started](#getting-started)
  - [Environment Variables](#environment-variables)
  - [Connecting to the Backend](#connecting-to-the-backend)
  - [Available Scripts](#available-scripts)
  - [Project Structure](#project-structure)
  - [UI Components (shadcn/ui)](#ui-components-shadcnui)
  - [Code Quality](#code-quality)
  - [Production Build](#production-build)
  - [Deployment](#deployment)
  - [Troubleshooting](#troubleshooting)

## Tech Stack

| Category          | Library / Tool                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Framework         | React 19, TypeScript                                                                                                               |
| Build tool        | Vite 8 with `@vitejs/plugin-react`                                                                                                 |
| Routing           | React Router 7 (`react-router-dom`)                                                                                                |
| State             | Zustand                                                                                                                            |
| Styling           | Tailwind CSS 4 (`@tailwindcss/vite`), `tw-animate-css`, `class-variance-authority`                                                 |
| UI components     | shadcn/ui on Base UI (`@base-ui/react`), `cmdk`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `react-resizable-panels` |
| Icons & fonts     | `lucide-react`, Inter Variable (`@fontsource-variable/inter`)                                                                      |
| Charts            | Recharts                                                                                                                           |
| Dates             | `date-fns`                                                                                                                         |
| Code highlighting | Shiki                                                                                                                              |
| Lint / format     | Biome                                                                                                                              |
| Package manager   | pnpm `11.20.0`                                                                                                                     |

## Requirements

- Node.js 22
- pnpm 11.20.0
- A running instance of the backend API (see [Connecting to the Backend](#connecting-to-the-backend))

## Getting Started

1. Install dependencies:

   ```bash
   pnpm install --frozen-lockfile
   ```

2. Create your local development env file from the template and set at least `VITE_API_BASE_URL` (see [Environment Variables](#environment-variables)):

   ```bash
   # PowerShell
   Copy-Item .env.example .env.development.local
   ```

3. Start the development server:

   ```bash
   pnpm dev
   ```

   The app is served at `http://localhost:5173` by default.

## Environment Variables

Environment variables are loaded by Vite according to the current mode (`pnpm dev` uses `development`, `pnpm build` uses `production`). Variables set in the shell or CI environment take precedence over values from files.

| File                     | Used by      | Notes                                                                                                        |
| ------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------ |
| `.env.example`           | Reference    | Template listing the supported variables. Copy it, do not edit it for local values.                          |
| `.env.development.local` | `pnpm dev`   | Your local development values. Local files should not be committed.                                          |
| `.env.production`        | `pnpm build` | Optional local values for production builds (in CI, `VITE_API_BASE_URL` comes from workflow/repo variables). |

| Variable            | Required | Description                                                                                                                                                                                                                                                     |
| ------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | **Yes**  | Base URL of the backend API **including the `/api/v1` suffix** (because `src/api/client.ts` appends paths like `/auth/signin` and `/orders` directly). Injected at build time as `__API_BASE_URL__`. The Vite config throws an error if it is missing or empty. |
| `API_PROXY_TARGET`  | No       | Dev only. When set, requests to `/api` made by the dev server are proxied to this target (with `changeOrigin` enabled).                                                                                                                                         |

Example `.env.development.local`:

```ini
VITE_API_BASE_URL=http://localhost:4000/api/v1
# API_PROXY_TARGET=http://localhost:4000
```

> `VITE_*` values are embedded in the client bundle and are visible to anyone who opens the site. Never put secrets in them.

## Connecting to the Backend

The backend lives in the sibling [`express`](../express/README.md) project and listens on port `4000` by default, with all routes under `/api/v1`.

**Option A: call the API directly**

1. Set `VITE_API_BASE_URL` to the backend URL ending in `/api/v1`, for example `http://localhost:4000/api/v1`.
2. Add the dev origin (`http://localhost:5173`) to `CORS_ORIGINS` in the backend `.env`. The backend uses a cookie session (`kartika_session`) and rejects untrusted origins on protected requests.

**Option B: use the dev server proxy**

1. Set `API_PROXY_TARGET=http://localhost:4000`.
2. Set `VITE_API_BASE_URL` to a path that starts with `/api` (the proxy only matches `/api`), such as `/api/v1`. The value must be non-empty and match how the API client builds request URLs.
3. Requests then look same-origin to the browser, which avoids CORS configuration during development.

Start the backend first (see the [Express Quick Start](../express/README.md#quick-start), then run `pnpm dev` in `express/`), then the frontend.

## Available Scripts

| Command             | Description                                                |
| ------------------- | ---------------------------------------------------------- |
| `pnpm dev`          | Start development server                                   |
| `pnpm build`        | Type-check (`tsc -b`) and build the production application |
| `pnpm preview`      | Preview the production build locally                       |
| `pnpm check`        | Run Biome checks (lint, format, import order)              |
| `pnpm check:write`  | Apply Biome automatic fixes                                |
| `pnpm lint`         | Run Biome lint                                             |
| `pnpm lint:fix`     | Apply Biome lint fixes                                     |
| `pnpm format`       | Format source files                                        |
| `pnpm format:check` | Check formatting without modifying files                   |

## Project Structure

```text
vite/
├── dist/                    # Production build output (generated)
├── public/                  # Static assets
├── scripts/                 # Utility scripts (e.g. read-files.js)
├── src/
│   ├── api/                 # Typed fetch client & endpoint wrappers (client, auth, orders, order-services, parse-chat, recap, users)
│   ├── components/
│   │   ├── auth/            # Auth guards & providers
│   │   ├── layouts/         # App shell (desktop sidebar, mobile bottom nav)
│   │   ├── orders/          # Order & service form/sheet components
│   │   └── ui/              # shadcn/ui components (Base UI, generated)
│   ├── features/
│   │   ├── auth/            # Sign-in, sign-up pages & Zustand auth store
│   │   ├── orders/          # Orders list, new order (chat/manual), service detail CRUD, validation
│   │   ├── recap/           # Monthly recap view (live aggregation from GET /orders until GET /orders/recap is ready)
│   │   └── users/           # Users management pages (gated by backend ENABLE_OPEN_API)
│   ├── hooks/               # Custom React hooks
│   ├── lib/                 # Utilities (api-error, formatters, recap-calculator, utils)
│   ├── index.css            # Tailwind entry and theme CSS variables
│   └── router.tsx           # Hash router definitions (createHashRouter for GitHub Pages)
├── .env.example             # Env variable template
├── biome.json               # Lint and format rules
├── components.json          # shadcn/ui configuration
├── index.html               # Vite HTML entry point
├── tsconfig.json            # TypeScript project references
├── tsconfig.app.json        # TypeScript config for app code (src)
├── tsconfig.node.json       # TypeScript config for tooling (vite.config.ts)
├── vite.config.ts           # Vite configuration
└── package.json
```

`scripts/read-files.js` concatenates the contents of the source folders into a single `codebase-dump.txt` (handy for sharing the codebase with an AI assistant). The generated dump is not part of the application.

The `@` alias points to `src/`, so imports look like `@/components/ui/button` or `@/lib/utils`. The alias is configured in `vite.config.ts`.

### Routing & API Integration Status

- Uses `createHashRouter` (`react-router-dom`) for static GitHub Pages compatibility; raw `<a href>` links should use `#/...`.
- **Live & wired**: Auth (`/auth/*`), Orders list (`GET /orders`), Create order (`POST /orders` in `/orders/new`), Order Services CRUD (`/orders/:orderId/services/*`), Monthly recap (`/recap`, aggregated in the client from `GET /orders`), and Users (`/users/*`, subject to backend `ENABLE_OPEN_API=true`).
- **Live on backend (`main`), helper ready**: `GET /orders/:orderId` (`getCateringOrder()` in `src/api/orders.ts` is ready to wire into the `/orders/:orderId/services` header).
- **Pending backend / mockup**: `/orders/new` AI chat parsing currently runs via the dummy simulator in `src/api/parse-chat.ts` awaiting `POST /orders/parse-chat` + FastAPI. `/recap` still awaits `GET /orders/recap` to replace the client-side aggregation.

## UI Components (shadcn/ui)

The project uses shadcn/ui configured in `components.json`:

- Style: `base-rhea`, built on Base UI
- Base color: `neutral`, with CSS variables enabled
- Icon library: `lucide`
- Tailwind CSS entry: `src/index.css` (no `tailwind.config` file, Tailwind 4 is configured through CSS)
- Aliases: `@/components`, `@/components/ui`, `@/lib`, `@/lib/utils`, `@/hooks`

Add a component with the shadcn CLI, for example:

```bash
pnpm dlx shadcn@latest add button
```

Generated files under `src/components/ui/` are exempt from the `useComponentExportOnlyModules` lint rule, so avoid reformatting them by hand.

## Code Quality

This project uses [Biome](https://biomejs.dev/) for linting, formatting, and import organization.

Formatting conventions (from `biome.json`): 2-space indentation, 100-character line width, single quotes in JS/TS, double quotes in JSX, no semicolons unless required, and trailing commas everywhere.

Run checks using:

- `pnpm check`
- `pnpm format:check`

Apply automatic fixes using `pnpm check:write`.

Biome respects `.gitignore` and ignores `node_modules`, `dist`, `coverage`, `pnpm-lock.yaml`, and `public/icons.svg`.

## Production Build

Run `pnpm build` to type-check and generate the production application.

The production output is generated in the `dist/` directory. Preview it locally with `pnpm preview`.

`VITE_API_BASE_URL` is read from `.env.production` (or from the build environment, which takes precedence) and is inlined into the bundle, so it must point to the deployed backend before you build.

## Deployment

The frontend is configured for GitHub Pages deployment through GitHub Actions.

- In build mode, Vite uses the base path `/kartika-order-notes/`, so assets resolve correctly under the repository path. In dev mode the base is `/`.
- `VITE_API_BASE_URL` for the deployed backend comes from `.env.production`, or can be supplied by the workflow environment (for example as a repository variable), which overrides the file.
- The deployed backend must list the Pages origin in its `CORS_ORIGINS`. Use the origin only, without the repository path (for example `https://<username>.github.io`).

## Troubleshooting

| Symptom                                                                          | Likely cause and fix                                                                                                          |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL is required for "<mode>" mode.` on `pnpm dev` or `pnpm build` | The variable is missing or empty. Set it in `.env.development.local` (dev), `.env.production` (build), or the CI environment. |
| API calls fail with CORS errors                                                  | Add the frontend origin to `CORS_ORIGINS` on the backend, or use the dev proxy (`API_PROXY_TARGET`).                          |
| Proxy has no effect                                                              | `API_PROXY_TARGET` is not set, or request paths do not start with `/api`. Restart the dev server after changing env files.    |
| Assets return 404 after deploying                                                | The deployment path does not match the `base` value (`/kartika-order-notes/`) in `vite.config.ts`.                            |
