# Repository Guidelines

## Project Structure & Module Organization

This repository is currently an empty baseline: no source, test, asset, or build-tool directories are present. When adding the first implementation, keep the layout conventional and explicit:

- `src/` — production code, grouped by feature or domain.
- `tests/` — automated tests mirroring the relevant `src/` structure.
- `public/` or `assets/` — static files that are safe to ship.
- `docs/` — contributor and product documentation.
- Root configuration files — keep tool manifests and shared configuration at the repository root.

Do not mix generated output, local caches, or secrets into tracked directories. Use a focused module boundary rather than placing unrelated logic in a single entry file.

## Build, Test, and Development Commands

No build, test, or development commands are configured yet. Once a toolchain is introduced, document the canonical commands in the project manifest and keep this section synchronized. Prefer predictable scripts such as:

```text
npm run dev       # start the local development server
npm test          # run the complete test suite
npm run build     # create a production build
```

Run the relevant formatter, linter, and tests before submitting changes. If a command cannot run because the environment lacks a dependency, report that limitation instead of treating it as a passing check.

## Coding Style & Naming Conventions

Use the formatter and linter selected by the project before introducing alternatives. Use two spaces for JSON/YAML and follow the language’s standard indentation elsewhere. Prefer descriptive `camelCase` variables/functions, `PascalCase` types/components, and `kebab-case` filenames unless the framework requires another convention. Keep functions small and public interfaces documented.

## Testing Guidelines

Add regression tests with each behavior change. Name tests after observable behavior, for example `renders_empty_state` or `returns_invalid_input_error`. Keep unit tests near the relevant module or under `tests/`, consistently with the chosen framework. Add integration tests for cross-module behavior; no coverage threshold is defined yet.

## Commit & Pull Request Guidelines

Use concise English Conventional Commit messages: `feat:` for features, `fix:` for bugs, and `refactor:` for refactors. Group commits by functional module instead of combining unrelated changes. Pull requests should explain the behavior changed, list validation commands and results, link relevant issues, and include screenshots or recordings for UI changes. Do not commit secrets, generated artifacts, or unrelated formatting churn.
