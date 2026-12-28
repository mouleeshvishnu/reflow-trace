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
			{ kind: "candidate", width: 320, selector: "#header", pixels: 40 },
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
