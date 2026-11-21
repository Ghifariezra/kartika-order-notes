# Kartika Order Notes — Frontend

Frontend application built with React, TypeScript, and Vite.

## Requirements

- Node.js 22
- pnpm 11.20.0

## Getting Started

Install dependencies using `pnpm install --frozen-lockfile`.

Start the development server using `pnpm dev`.

## Available Scripts

| Command             | Description                                 |
| ------------------- | ------------------------------------------- |
| `pnpm dev`          | Start development server                    |
| `pnpm build`        | Type-check and build production application |
| `pnpm preview`      | Preview production build                    |
| `pnpm check`        | Run Biome checks                            |
| `pnpm check:write`  | Apply Biome automatic fixes                 |
| `pnpm lint`         | Run Biome lint                              |
| `pnpm lint:fix`     | Apply Biome lint fixes                      |
| `pnpm format`       | Format source files                         |
| `pnpm format:check` | Check formatting without modifying files    |

## Code Quality

This project uses [Biome](https://biomejs.dev/) for linting and formatting.

Run checks using:

- `pnpm check`
- `pnpm format:check`

Apply automatic fixes using `pnpm check:write`.

## Production Build

Run `pnpm build` to type-check and generate the production application.

The production output is generated in the `dist/` directory.

## Deployment

The frontend is configured for GitHub Pages deployment through GitHub Actions.
