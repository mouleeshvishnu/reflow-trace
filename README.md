# Reflow Trace

Find the element that makes a page scroll sideways at phone widths. Add one assertion to an existing Playwright test, after opening a menu, translating a screen or loading realistic data. Works with server-rendered HTML and client apps, including React.

```text
320px | document | html | +40px
320px | candidate | #header | +40px
```

The page needs 40 extra CSS pixels. Inspect the header for a minimum width or a flex child that cannot shrink. Try wrapping its actions and rerun the same test.

## Install from source

Development preview for ESM projects. No registry release yet. Use Node 22 and npm. From this checkout run `npm ci` then `npm pack`. In your application install the resulting archive and Playwright.

```sh
npm install -D @playwright/test /path/to/mouleeshvishnu-reflow-trace-0.1.0-dev.0.tgz
npx playwright install chromium
```

Save as `tests/reflow.spec.ts` in an ESM project with a Playwright baseURL.

```ts
import { test } from '@playwright/test'
import { assertReflow } from '@mouleeshvishnu/reflow-trace'

test('checkout still fits with long labels', async ({ page }) => {
  await page.goto('/checkout')
  await assertReflow(page, {
    widths: [320, 375, 768],
    checkText: '[data-essential-label]',
    ready: async page => {
      await page.getByRole('button', { name: 'Pay' }).waitFor()
    }
  })
})
```

Run `npx playwright test tests/reflow.spec.ts`. Replace the route and button with your own. For an instant offline example see [the browser tests](tests/trace.spec.ts).

## API

- `traceReflow(page, options?)` returns a promise for an array of findings. Each contains width, kind, selector and pixels. Use `formatFindings(rows)` for plain text or attach JSON to your test report.
- `assertReflow(page, options?)` throws on findings. Both functions propagate browser and CSS selector errors.
- `widths` defaults to 320, 375, 768 and 1024 CSS pixels. Integer range 1–16384. Duplicate widths run once. Use a fixed desktop viewport, a standards-mode document and horizontal writing. Start at horizontal scroll position zero.
- `tolerance` ignores differences up to 1 CSS pixel by default. Set 0 for strict checks.
- `checkText` opts CSS-selected boxes into horizontal hidden or clipped overflow checks. Child content also contributes to scroll width. Select simple text containers. Omit for document-only checks.
- `ignore` skips matching subtrees for element diagnostics. Page overflow still fails. Use for known intentional truncation.
- `ready(page, width)` runs after each resize. Wait for application state here. The helper then waits for fonts and two frames. Disable animations in your test fixture. It restores viewport dimensions on exit. App state and scroll position can change. Use a dedicated page and avoid concurrent resizes.

## Interpretation and limits

A document finding measures root scroll width minus client width. Candidates are visible boxes crossing either edge during that failure. Nested scrolling or clipping containers and fixed subtrees are filtered from candidates. Multiple boxes can describe the same problem. Pseudo-elements can cause overflow without any candidate. Selectors assume unique IDs. Reports can contain IDs, so redact sensitive identifiers before sharing.

This is a regression signal for [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Manually verify zoom, reading order, keyboard access, content loss and exceptions such as maps. Hidden offscreen content, vertical clipping, frames and shadow trees need separate checks. A passing run cannot certify compliance.

[Contribute](CONTRIBUTING.md) · [Maintenance and roadmap](docs/maintenance.md) · [Security](SECURITY.md)
