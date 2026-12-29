import { expect, test } from "@playwright/test";
import { assertReflow, formatFindings, traceReflow } from "../src/index.js";

test("formats diagnostics without including page copy", () => {
	expect(
		formatFindings([
			{ width: 320, kind: "document", selector: "html", pixels: 24 },
		]),
	).toBe("320px | document | html | +24px");
	expect(formatFindings([])).toBe("");
});

test("rejects invalid inputs before resizing", async ({ page }) => {
	for (const widths of [[], [0], [3.5], [Infinity], [16385]])
		await expect(traceReflow(page, { widths })).rejects.toThrow(RangeError);
	await expect(traceReflow(page, { tolerance: NaN })).rejects.toThrow(
		RangeError,
	);
});

for (const dir of ["ltr", "rtl"])
	test(`reports only narrow failures in ${dir}`, async ({ page }) => {
		await page.setContent(
			`<!doctype html><body dir="${dir}" style="margin:0"><div id="header" style="width:360px;height:32px"></div><section style="overflow:auto"><div id="table" style="width:900px;height:12px"></div></section>`,
		);
		await page.evaluate((direction) => {
			document.documentElement.dir = direction;
		}, dir);
		const before = page.viewportSize();
		const rows = await traceReflow(page, { widths: [320, 320, 400] });
		expect(rows).toEqual([
			{ kind: "document", width: 320, selector: "html", pixels: 40 },
			{
				kind: "candidate",
				width: 320,
				selector: "#header",
				pixels: 40,
				source: "box",
				edge: dir === "rtl" ? "left" : "right",
			},
		]);
		expect(page.viewportSize()).toEqual(before);
		await expect(
			assertReflow(page, { widths: [320], ignore: "#header" }),
		).rejects.toThrow("document");
		await assertReflow(page, { widths: [320], tolerance: 40 });
	});

test("checks opted-in clipping with escaped identifiers", async ({ page }) => {
	await page.setContent(
		'<!doctype html><div id="a:b" style="width:24px;overflow:hidden;white-space:nowrap">Long account name</div>',
	);
	const options = { widths: [320], checkText: "div" };
	const rows = await traceReflow(page, options);
	expect(rows).toHaveLength(1);
	expect(rows[0].kind).toBe("clipped");
	await expect(page.locator(rows[0].selector)).toHaveCount(1);
	await assertReflow(page, { ...options, ignore: "body" });
	await page.addStyleTag({
		content: "div {white-space:normal!important;overflow-wrap:anywhere}",
	});
	await assertReflow(page, options);
});

test("restores the viewport after errors", async ({ page }) => {
	const before = page.viewportSize();
	await expect(
		traceReflow(page, {
			ready: async () => {
				throw Error("render failed");
			},
		}),
	).rejects.toThrow("render failed");
	expect(page.viewportSize()).toEqual(before);
	await expect(traceReflow(page, { ignore: "[" })).rejects.toThrow();
	expect(page.viewportSize()).toEqual(before);
});

test("identifies direct text without exposing content or blaming a scroller", async ({
	page,
}) => {
	await page.setContent(`<!doctype html><style>body{margin:0}p{white-space:nowrap;font:24px monospace}</style>
 <section style="overflow:auto"><p>private${"X".repeat(80)}</p></section>
 <article><p id="label">private${"X".repeat(80)}</p></article>`);
	const options = { widths: [320] };
	const rows = await traceReflow(page, options);
	expect(rows).toHaveLength(2);
	expect(rows[1]).toMatchObject({
		kind: "candidate",
		selector: "#label",
		edge: "right",
		source: "text",
	});
	expect(formatFindings(rows)).toContain("candidate (text, right)");
	expect(JSON.stringify(rows)).not.toContain("private");
	await page.addStyleTag({
		content: "#label {white-space:normal;overflow-wrap:anywhere}",
	});
	await assertReflow(page, options);
});

test("outermost keeps deeper spills, opposite edges and independent clipping", async ({
	page,
}) => {
	await page.setContent(`<!doctype html><body style="margin:0">
 <div id="outer" style="width:400px">
 <div id="same" style="overflow:hidden"><div style="width:600px">clip</div></div>
 <div id="more" style="width:480px">more</div>
 <div id="left" style="width:100px;transform:translateX(-40px)">left</div>
 </div>`);
	const options = { widths: [320], checkText: "#same" };
	const all = await traceReflow(page, options);
	expect(
		all.filter((row) => row.kind === "candidate").map((row) => row.selector),
	).toEqual(["#outer", "#same", "#more", "#left"]);
	const compact = await traceReflow(page, {
		...options,
		candidates: "outermost",
	});
	expect(
		compact
			.filter((row) => row.kind === "candidate")
			.map((row) => row.selector),
	).toEqual(["#outer", "#more", "#left"]);
	expect(compact).toContainEqual({
		width: 320,
		kind: "clipped",
		selector: "#same",
		pixels: 200,
	});
});

test("repeated card IDs do not point to the wrong label or overflowing card", async ({
	page,
}) => {
	await page.setContent(`<!doctype html><main id="trips">
 <article id="trip"><p id="label">A</p></article>
 <article id="trip"><p id="label" style="width:420px; white-space:nowrap;overflow:hidden">${"AccountID".repeat(20)}</p></article>
 </main>`);
	const findings = await traceReflow(page, { widths: [320], checkText: "p" });
	expect(findings.map((row) => row.kind)).toEqual([
		"document",
		"clipped",
		"candidate",
	]);
	for (const finding of findings.slice(1)) {
		const match = page.locator(finding.selector);
		await expect(match).toHaveCount(1);
		expect(
			await match.evaluate(
				(node) => node === document.querySelector("article:nth-child(2) p"),
			),
		).toBe(true);
	}
});
