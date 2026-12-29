# Contributing

Read the [conduct guidelines](CODE_OF_CONDUCT.md). Use Node 22 or newer, then run

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run lint
npm run build
npm test
npm pack --dry-run
```

For release validation, also run the [project integrations](docs/validation.md). Their dependencies are isolated from the published package.

Run `npm run build` before testing the playground so that its browser adapter can load the compiled library. Start with a minimal offline fixture in tests/trace.spec.ts. Show the failure and a corrected layout. Include intentional scrolling as a control when changing detection. Run a single engine with npm test -- --project=firefox. Use npx biome check --write src tests playwright.config.ts for formatting.

The Node layer in src/index.ts validates options, controls sequential resizing and restores dimensions. Its page.evaluate callback must be self-contained. Keep layout reads together and avoid mutating the DOM. The full body scan runs only on document overflow. Prefer small focused pull requests explaining developer impact, compatibility, test results and any documentation changes. Remove private app data from reports.
