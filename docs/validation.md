# Browser validation for 0.1.0

We tested two locally rendered projects with Playwright 1.66.1 on Linux at 320, 375, 768 and 1024 CSS pixels. The runs used Chromium, Firefox and WebKit with default local fonts and disabled transitions. These are maintainer tests. Neither project has endorsed or reported using Reflow Trace.

## Swagger UI 5.36.0

The initial API view of the [Petstore specification](https://github.com/swagger-api/swagger-petstore/blob/5cb909fc7780bc708151bce0014939acba8b212a/src/main/resources/openapi.yaml) fit at all four widths. Opening the first operation, PUT /pet, caused 18 pixels of document overflow at 320 in all three engines. The other widths still fit.

| Report mode at 320 | Candidate rows | First selector |
| --- | ---: | --- |
| All | 20 | `#put_pet_responses` |
| Outermost | 1 | `#put_pet_responses` |

The table, rows and cells crossed the same edge. Measuring the outermost box made the responsible table easy to find. Constraining the table to its available width and enabling local horizontal scrolling removed document overflow in our test. For production tables, separately check keyboard scrolling and table semantics.

## Docsify 5.1.0

We loaded the [quick-start guide](https://github.com/docsifyjs/docsify/blob/981d3a0b08bc1b03bbebaf547c14df54f9d3164f/docs/quickstart.md) with the Vue theme. It fit at all widths. To simulate a long identifier, the harness then appended ten consecutive copies of LongProductIdentifier to the first paragraph. This change is local to the test.

At 1024 the old report contained only a document finding. The updated report identifies direct text inside `#main > p:nth-child(2)` spilling to the right. The test checks that the selector resolves to the modified paragraph.

| Local engine | Document excess at 1024 in CSS pixels |
| --- | ---: |
| Chromium | 789 |
| Firefox | 790 |
| WebKit | 881 |

At narrower widths the main container hid the overflow. Using `checkText: 'main'` detected clipping at 320, 375 and 768. Wrapping the identifier with `overflow-wrap: anywhere` cleared the findings at every width. In applications, choose the smallest relevant text container to avoid reporting intentional clipping.

## Reproduce

Run from a source checkout on a machine with Node 22, npm, curl and a POSIX shell.

```sh
npm ci
npm run build
npx playwright install --with-deps chromium firefox webkit
npm ci --prefix validation --ignore-scripts
sh validation/fetch.sh
npm test --prefix validation
```

The harness verifies the SHA-256 digests of the two pinned documents before opening a browser. Playwright serves the apps through a local route handler and blocks other browser requests. The integration dependencies stay outside the library package. The manual Verify workflow runs this suite before creating the candidate archive.

Font metrics, browser versions and system libraries can affect exact measurements. The checks compare affected elements and corrected layouts. They do not certify WCAG compliance or cover every screen in either application.
