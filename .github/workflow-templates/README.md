# CI workflow templates — FastAPI & Vite

These files are **preparation templates**, not active GitHub Actions workflows.
They live outside `.github/workflows/` on purpose, so GitHub will not run them
while the FastAPI and Vite project conventions are still being confirmed.

The existing Express project and its verification workflow are not changed by
this scaffold.

## Current status

| App | Prepared now | Still needs confirmation before activation |
|---|---|---|
| FastAPI | Python runtime setup, least-privilege permissions, manual dispatch, concurrency, CI command outline | Python version, dependency manager, development requirements, package/import layout, actual lint/typecheck/test commands, database test strategy |
| Vite | Node runtime setup, lockfile-aware package-manager install, manual dispatch, concurrency, CI command outline | Node version, package manager/lockfile, actual lint/typecheck/test/build scripts, environment variables needed during build |

No CD/deployment workflow is included yet. Deployment provider, project identifiers,
environments, secrets, and deployment policy have not been specified; adding a
provider-specific workflow now would be guesswork.

## FastAPI activation checklist

Before copying `fastapi-ci.yml.example` into `.github/workflows/fastapi-ci.yml`:

1. Confirm the Python version used by the project (prefer a committed
   `.python-version` file or a `requires-python` declaration in `pyproject.toml`).
2. Confirm the dependency manager. The sample currently uses `requirements-dev.txt`
   with pip. If the project uses uv, Poetry, or another manager, replace that
   installation step with the project's frozen/locked install command.
3. Ensure the development dependency file includes the project's chosen tools
   (for example Ruff, Mypy/Pyright, pytest, and pytest-cov) only if the project
   actually uses them.
4. Change the lint, typecheck, and test commands to match the real project.
5. If integration tests need a database, use a disposable PostgreSQL service or
   a dedicated test database. Never point CI migrations or cleanup at production.
6. Add automatic `push` / `pull_request` triggers with `fastapi/**` path filters
   only after the workflow has been validated on a branch.

The current sample runs checks only when manually dispatched with
`enable_checks=true`. Leaving the input false is a no-op scaffold, not a passing
FastAPI quality gate.

## Vite activation checklist

Before copying `vite-ci.yml.example` into `.github/workflows/vite-ci.yml`:

1. Confirm the Node.js version used locally and in deployment; replace the sample
   version if needed (or use a committed `.nvmrc` / `.node-version`).
2. Commit exactly one package-manager lockfile. The sample detects npm, pnpm, or
   Yarn and uses frozen/immutable installation where supported.
3. Confirm the `package.json` scripts named `lint`, `typecheck`, `test`, and
   `build`. Rename the commands in the workflow if the project uses different
   script names. Missing scripts intentionally fail instead of silently
   skipping quality checks.
4. Provide non-secret build-time environment values through GitHub Variables
   and secrets only where required. Never commit `.env` files or credentials.
5. Add automatic `push` / `pull_request` triggers with `vite/**` path filters
   only after the workflow has been validated on a branch.

The current sample runs checks only when manually dispatched with
`enable_checks=true`. Leaving the input false is a no-op scaffold, not a passing
Vite quality gate.

## Activate a template later

From the repository root:

```powershell
New-Item -ItemType Directory -Force .github/workflows
Copy-Item .github/workflow-templates/fastapi-ci.yml.example .github/workflows/fastapi-ci.yml
# or
Copy-Item .github/workflow-templates/vite-ci.yml.example .github/workflows/vite-ci.yml
```

Then edit the copied workflow, complete the corresponding checklist, and add
path-filtered automatic triggers. Do not copy both templates blindly if the
underlying app conventions are not ready.

## Path-filter pattern for later activation

Use this trigger shape after each workflow is ready (adjust branches to the
repository's actual default/protected branch):

```yaml
on:
  push:
    branches: [main]
    paths:
      - "fastapi/**"
      - ".github/workflows/fastapi-ci.yml"
  pull_request:
    branches: [main]
    paths:
      - "fastapi/**"
      - ".github/workflows/fastapi-ci.yml"
  workflow_dispatch:
```

For Vite, replace `fastapi/**` and the workflow filename with `vite/**` and
`vite-ci.yml`.

## Security and maintenance notes

- Workflow permissions default to read-only (`contents: read`). Add permissions
  only for a concrete job requirement.
- Use GitHub Secrets for credentials; do not print secret values in logs.
- Avoid `pull_request_target` for workflows that execute untrusted pull-request
  code with repository secrets.
- Pin and periodically update third-party Actions. The templates use the
  current major releases of the official checkout and runtime setup Actions;
  use Dependabot or an equivalent update process to keep them maintained.
- Keep CI separate by application. A change under `express/` should not need
  FastAPI or Vite checks, and vice versa.
