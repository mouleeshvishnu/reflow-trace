# Reflow Trace

[Try the interactive playground](https://reflow-trace.butteryjoust257.chatgpt.site/) · [Share trial feedback](https://github.com/mouleeshvishnu/reflow-trace/issues/new?template=feedback.yml)

Find the element that makes a page scroll sideways at phone widths. Add one assertion to an existing Playwright test, after opening a menu, translating a screen or loading realistic data. Works with server-rendered HTML and client apps, including React.

```text
320px | document | html | +40px
320px | candidate (box, right) | #header | +40px
```

The page needs 40 extra CSS pixels. Inspect the header for a minimum width or a flex child that cannot shrink. Try wrapping its actions and rerun the same test.

## Install v0.1.0

In an ESM project with Node 22 or newer, use npm to install the versioned GitHub release directly. No npm account is required.

```sh
npm install -D --ignore-scripts @playwright/test https://github.com/mouleeshvishnu/reflow-trace/releases/download/v0.1.0/mouleeshvishnu-reflow-trace-0.1.0.tgz
npx playwright install chromium
```

Commit `package-lock.json` so that `npm ci` checks the same archive integrity on later installs.

<details>
<summary>Verify the SHA-256 checksum before installing</summary>

Download the [package](https://github.com/mouleeshvishnu/reflow-trace/releases/download/v0.1.0/mouleeshvishnu-reflow-trace-0.1.0.tgz) and [SHA256SUMS](https://github.com/mouleeshvishnu/reflow-trace/releases/download/v0.1.0/SHA256SUMS) into the same directory. Proceed only if the checksum check prints `OK`.

```sh
# Linux. On macOS use shasum -a 256 -c SHA256SUMS
sha256sum -c SHA256SUMS
npm install -D --ignore-scripts @playwright/test ./mouleeshvishnu-reflow-trace-0.1.0.tgz
npx playwright install chromium
```

</details>

The [release notes](https://github.com/mouleeshvishnu/reflow-trace/releases/tag/v0.1.0) include a standalone example. To build from a checkout instead, run `npm ci` and `npm pack` in the repository and install the resulting archive in your app.

## Test an existing page

Save as `tests/reflow.spec.ts` in an ESM project with a Playwright baseURL.

```ts
import { test } from '@playwright/test'
import { assertReflow } from '@mouleeshvishnu/reflow-trace'

test('checkout still fits with long labels', async ({ page }) => {
  await page.goto('/checkout')
  await assertReflow(page, {
    widths: [320, 375, 768],
    candidates: 'outermost',
    checkText: '[data-essential-label]',
    ready: async page => {
      await page.getByRole('button', { name: 'Pay' }).waitFor()
    }
  })
})
```

Run `npx playwright test tests/reflow.spec.ts`. Replace the route and button with your own. For an instant offline example see [the browser tests](tests/trace.spec.ts).

## Reading a large report

When a wide table pushes every row past the same edge, set `candidates` to `'outermost'`. This reduced 20 candidate rows to one in our [Swagger UI test](docs/validation.md). A child spilling farther or across the opposite edge can still appear. The default `'all'` keeps the full list.

A `candidate (text, right)` points to the element containing text that extends past the viewport. Check long names, URLs and identifiers for available wrap points. Try `overflow-wrap: anywhere` where splitting a word is acceptable. A hidden ancestor can clip text without making the page scroll. In that case, target the clipping container with `checkText`.

## API

- `traceReflow(page, options?)` returns a promise for an array of findings. Each contains width, kind, selector and pixels. Candidates also carry source (box or text) and the physical edge (left, right or both). Use `formatFindings(rows)` for plain text or attach JSON to your test report.
- `assertReflow(page, options?)` throws on findings. Both functions propagate browser and CSS selector errors.
- `widths` defaults to 320, 375, 768 and 1024 CSS pixels. Integer range 1–16384. Duplicate widths run once. Use a fixed desktop viewport, a standards-mode document and horizontal writing. Start at horizontal scroll position zero.
- `tolerance` ignores differences up to 1 CSS pixel by default. Set 0 for strict checks.
- `checkText` opts CSS-selected boxes into horizontal hidden or clipped overflow checks. Child content also contributes to scroll width. Select simple text containers. Omit for document-only checks.
- `ignore` skips matching subtrees for element diagnostics. Page overflow still fails. Use for known intentional truncation.
- `ready(page, width)` runs after each resize. Wait for application state here. The helper then waits for fonts and two frames. Disable animations in your test fixture. It restores viewport dimensions on exit. App state and scroll position can change. Use a dedicated page and avoid concurrent resizes.

## Interpretation and limits

A document finding measures root scroll width minus client width. Candidates are visible boxes or direct text crossing either edge during that failure. Candidate distances round up and can differ by a pixel from the document measurement. Text is measured with DOM ranges on visibly overflowing containers. Reports omit text content. Nested scrolling or clipping containers and fixed subtrees are filtered from candidates. Multiple boxes can describe the same problem. Pseudo-elements can cause overflow without any candidate. Repeated IDs fall back to a structural selector. Recheck it after DOM changes. Reports can contain IDs, so redact sensitive identifiers before sharing.

This is a regression signal for [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). Manually verify zoom, reading order, keyboard access, content loss and exceptions such as maps. Hidden offscreen content, vertical clipping, frames and shadow trees need separate checks. A passing run cannot certify compliance.

[Contribute](CONTRIBUTING.md) · [Maintenance and roadmap](docs/maintenance.md) · [Security](SECURITY.md)
