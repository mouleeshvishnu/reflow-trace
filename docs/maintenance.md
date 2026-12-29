# Maintenance roadmap

## 1. Foundation

[v0.1.0](https://github.com/mouleeshvishnu/reflow-trace/releases/tag/v0.1.0) shipped on 2026-12-29 from commit `eec98f2`. The [release checks](https://github.com/mouleeshvishnu/reflow-trace/actions/runs/52352664728) covered the library, installed package, Swagger UI and Docsify. The public downloads matched the reviewed package and checksum. The release example passed in a clean Chromium project.

Keep the Verify workflow read-only. Limit release write permissions to the manual staging job. Review private vulnerability reporting, Dependabot alerts and required status checks in repository settings.

## 2. Real-world validation

Invite willing component authors to run a sweep against a checkout, navigation menu or translated form. Ask which selector helped, what was missed and whether a warning was intentional. Request a reduced public fixture with permission. Reproduce the highest impact problem in each engine and pair the fix with a regression test. Record unresolved cases and follow up with the reporter. Avoid collecting private screenshots.

## 3. Community maintenance

Weekly, review new issues, open changes, CI failures, dependency alerts and stale requests. Handle security reports privately as soon as received. Label confirmed defects, documentation gaps and requests needing reproduction. Prioritize content loss over cosmetic diagnostics. Explain decisions and close duplicates with a link.

For each incoming change, read the diff including workflows and lockfiles. Check the original problem and test both failing and passing layouts. Request focused revisions, acknowledge authors and verify the merged result. Never run untrusted changes with secrets. Review dependency updates for advisories, changelogs and browser version drift. Retest before merging.

## 4. Maturity

Keep a public changelog and documented compatibility matrix. Before a release, compare exported declarations, defaults, report fields and selector semantics. Document migrations and deprecate before removing APIs. Use semantic versioning, flag breaking changes explicitly during 0.x and reserve 1.0 for a stable contract.

Run Verify manually and inspect its package artifact. Install in a clean consumer, run the examples, review included files and draft notes with known limitations. Obtain explicit owner approval before tagging or publishing. After publication, verify installation and monitor regressions. For a bad release, document affected versions and prepare a corrective patch.

Track public integrations, downstream bug reports, review decisions and resolved cases with links. Distinguish experiments from sustained usage. Revisit project scope monthly against actual feedback and available maintainer time.

### Staging reviewed packages

A maintainer can run **Stage draft release assets** on main after reviewing the local package and creating an unpublished GitHub draft targeted at the full commit SHA. Supply the numeric draft ID, the successful manual Verify run ID for that same main commit and the independently computed SHA-256 of the tarball.

The workflow checks the source run, draft and package digest. It uploads the archive and SHA256SUMS without replacing existing files. It never publishes the draft. Verify the GitHub asset digests and release notes before publication. If the candidate has expired, run Verify again and review the resulting build before staging.
