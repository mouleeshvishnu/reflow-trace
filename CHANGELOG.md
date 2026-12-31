# Changelog

## Unreleased

- Fixed the playground getting stuck on “Measuring…” when the browser pauses animation frames inside the preview.
- Fixed ambiguous findings when components reuse the same HTML IDs. Reflow Trace now falls back to a structural selector under the nearest unique ancestor.

## [0.1.0](https://github.com/mouleeshvishnu/reflow-trace/releases/tag/v0.1.0) — 2026-12-29

- Added width sweeps, overflow candidates, opt-in clipping checks and readable assertion failures.
- Added browser fixtures for both text directions, contained scrolling and viewport recovery.
- Added candidate source and edge details, direct text detection and optional grouping of nested candidates.
- Added reproducible Swagger UI and Docsify checks to manual CI runs.
- Added verification of the packed library in a clean Chromium project on main and pull requests.
