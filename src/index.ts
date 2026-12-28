import type { Page } from "@playwright/test";

export interface Options {
	widths?: readonly number[];
	tolerance?: number;
	/** CSS selector for text containers where horizontal clipping is unwanted. */
	checkText?: string;
	/** Exclude matching elements and descendants from diagnostic candidates. */
	ignore?: string;
	/** Wait for app-specific rendering after each resize. */
	ready?: (page: Page, width: number) => Promise<void>;
}
export interface Finding {
	width: number;
	kind: "document" | "candidate" | "clipped";
	selector: string;
	pixels: number;
}

export function formatFindings(findings: readonly Finding[]): string {
	return findings
		.map((f) => `${f.width}px | ${f.kind} | ${f.selector} | +${f.pixels}px`)
		.join("\n");
}

export async function traceReflow(
	page: Page,
	options: Options = {},
): Promise<Finding[]> {
	const {
		widths = [320, 375, 768, 1024],
		tolerance = 1,
		checkText,
		ignore,
		ready,
	} = options;
	if (
		!widths.length ||
		widths.some((w) => !Number.isInteger(w) || w < 1 || w > 16384)
	)
		throw new RangeError("Supply integer widths from 1 to 16384");
	if (!Number.isFinite(tolerance) || tolerance < 0)
		throw new RangeError("Expected a finite nonnegative tolerance");
	const original = page.viewportSize();
	if (!original)
		throw new Error("Reflow Trace requires a fixed Playwright viewport");
	const findings: Finding[] = [];
	try {
		for (const width of new Set(widths)) {
			await page.setViewportSize({ width, height: original.height });
			await ready?.(page, width);
			const result = await page.evaluate(
				async ({ width, tolerance, checkText, ignore }) => {
					await document.fonts.ready;
					await new Promise<void>((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
					);
					const root = document.documentElement;
					const limit = root.clientWidth;
					const excess = root.scrollWidth - limit;
					const rows: Finding[] = [];
					if (excess > tolerance)
						rows.push({
							width,
							kind: "document",
							selector: "html",
							pixels: excess,
						});
					if (ignore !== undefined) root.matches(ignore);
					const targets =
						checkText === undefined
							? []
							: Array.from(document.querySelectorAll(checkText));
					const nodes =
						excess > tolerance
							? document.querySelectorAll("body, body *")
							: targets;
					const text = new Set(targets);
					function path(element: Element): string {
						const parts: string[] = [];
						for (
							let current: Element | null = element;
							current;
							current = current.parentElement
						) {
							if (current.id) {
								parts.unshift(`#${CSS.escape(current.id)}`);
								break;
							}
							let index = 1;
							for (
								let sib = current.previousElementSibling;
								sib;
								sib = sib.previousElementSibling
							)
								index++;
							parts.unshift(
								`${CSS.escape(current.localName)}:nth-child(${index})`,
							);
						}
						return parts.join(" > ");
					}
					for (const node of nodes) {
						if (ignore && node.closest(ignore)) continue;
						const rect = node.getBoundingClientRect();
						if (!rect.width || !rect.height) continue;
						const style = getComputedStyle(node);
						if (style.visibility !== "visible") continue;
						const clipped = node.scrollWidth - node.clientWidth;
						if (
							text.has(node) &&
							["hidden", "clip"].includes(style.overflowX) &&
							clipped > tolerance
						)
							rows.push({
								width,
								kind: "clipped",
								selector: path(node),
								pixels: clipped,
							});
						if (excess <= tolerance || style.position === "fixed") continue;
						const spill = Math.max(rect.right - limit, -rect.left);
						if (spill <= tolerance) continue;
						// Contained scrolling regions (e.g. tables) can legitimately exceed the viewport.
						let contained = false;
						for (
							let parent = node.parentElement;
							parent && parent !== root;
							parent = parent.parentElement
						) {
							const ancestor = getComputedStyle(parent);
							if (
								ancestor.position === "fixed" ||
								(parent !== document.body && ancestor.overflowX !== "visible")
							) {
								contained = true;
								break;
							}
						}
						if (!contained)
							rows.push({
								width,
								kind: "candidate",
								selector: path(node),
								pixels: Math.ceil(spill),
							});
					}
					return rows;
				},
				{ width, tolerance, checkText, ignore },
			);
			findings.push(...result);
		}
	} finally {
		if (!page.isClosed()) await page.setViewportSize(original);
	}
	return findings;
}

export async function assertReflow(
	page: Page,
	options?: Options,
): Promise<void> {
	const findings = await traceReflow(page, options);
	if (findings.length)
		throw new Error(
			`Reflow findings (CSS pixels)\n${formatFindings(findings)}`,
		);
}
