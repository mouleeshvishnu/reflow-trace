import type { Page } from "@playwright/test";

export interface Options {
	widths?: readonly number[];
	tolerance?: number;
	/** Collapse descendants that spill no farther than an ancestor on the same edge. */
	candidates?: "all" | "outermost";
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
	/** Candidate details, measured against physical viewport edges. */
	edge?: "left" | "right" | "both";
	source?: "box" | "text";
}

export function formatFindings(findings: readonly Finding[]): string {
	return findings
		.map((f) => {
			const detail = f.source && f.edge ? ` (${f.source}, ${f.edge})` : "";
			return `${f.width}px | ${f.kind}${detail} | ${f.selector} | +${f.pixels}px`;
		})
		.join("\n");
}

export async function traceReflow(
	page: Page,
	options: Options = {},
): Promise<Finding[]> {
	const {
		widths = [320, 375, 768, 1024],
		tolerance = 1,
		candidates = "all",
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
	if (candidates !== "all" && candidates !== "outermost")
		throw new TypeError("Expected candidates to be all or outermost");
	const original = page.viewportSize();
	if (!original)
		throw new Error("Reflow Trace requires a fixed Playwright viewport");
	const findings: Finding[] = [];
	try {
		for (const width of new Set(widths)) {
			await page.setViewportSize({ width, height: original.height });
			await ready?.(page, width);
			const result = await page.evaluate(
				async ({ width, tolerance, checkText, ignore, candidates }) => {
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
					// Repeated widgets sometimes reuse IDs. Resolve only IDs that uniquely
					// identify the current node, then fall back to the structural path.
					const anchors = new Map<string, Element | null>();
					function uniqueId(node: Element): string | undefined {
						if (!node.id) return;
						const selector = `#${CSS.escape(node.id)}`;
						if (!anchors.has(selector)) {
							const matches = document.querySelectorAll(selector);
							anchors.set(selector, matches.length === 1 ? matches[0] : null);
						}
						return anchors.get(selector) === node ? selector : undefined;
					}
					function path(element: Element): string {
						const parts: string[] = [];
						for (
							let current: Element | null = element;
							current;
							current = current.parentElement
						) {
							const anchor = uniqueId(current);
							if (anchor) {
								parts.unshift(anchor);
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
					// Elements arrive in document order, so every ancestor has already been measured.
					const reported = new Map<Element, { left: number; right: number }>();
					const range = document.createRange();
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
						let left = -rect.left;
						let right = rect.right - limit;
						let source: "box" | "text" = "box";
						// A long word may escape a block without expanding its border box.
						// Inspect direct text only, never descendant copy or a contained scroll area.
						if (style.overflowX === "visible" && clipped > tolerance) {
							for (const child of node.childNodes) {
								if (child.nodeType !== Node.TEXT_NODE) continue;
								range.selectNodeContents(child);
								const bounds = range.getBoundingClientRect();
								if (!bounds.width || !bounds.height) continue;
								if (
									Math.max(-bounds.left, bounds.right - limit) >
									Math.max(left, right, tolerance)
								)
									source = "text";
								left = Math.max(left, -bounds.left);
								right = Math.max(right, bounds.right - limit);
							}
						}
						const spill = Math.max(left, right);
						if (spill <= tolerance) continue;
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
							const outer = reported.get(parent);
							if (
								outer &&
								left <= Math.max(outer.left, 0) + tolerance &&
								right <= Math.max(outer.right, 0) + tolerance
							) {
								contained = true;
								break;
							}
						}
						if (contained) continue;
						if (candidates === "outermost") reported.set(node, { left, right });
						rows.push({
							width,
							kind: "candidate",
							selector: path(node),
							pixels: Math.ceil(spill),
							source,
							edge:
								left > tolerance
									? right > tolerance
										? "both"
										: "left"
									: "right",
						});
					}
					return rows;
				},
				{ width, tolerance, checkText, ignore, candidates },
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
