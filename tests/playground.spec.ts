import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("playground reports real measurements and reverses each CSS fix", async ({
	page,
}) => {
	const origin = "https://playground.invalid";
	const assets = new Map([
		["/", ["playground/index.html", "text/html"]],
		["/example.html", ["playground/example.html", "text/html"]],
		["/style.css", ["playground/style.css", "text/css"]],
		["/alpine.svg", ["playground/alpine.svg", "image/svg+xml"]],
		["/engine.js", ["dist/index.js", "text/javascript"]],
		["/play.js", ["playground/play.js", "text/javascript"]],
	]);
	await page.route("**/*", async (route) => {
		const url = new URL(route.request().url());
		const resource = url.origin === origin && assets.get(url.pathname);
		if (!resource) return route.abort();
		return route.fulfill({
			contentType: resource[1],
			body: await readFile(resource[0]),
		});
	});
	await page.goto(origin);
	const amount = page.locator("#pixels");
	const status = page.locator("#status");
	const toggle = page.locator("#apply");
	await expect(amount).toHaveText("40 px");
	await page.getByRole("slider").fill("375");
	await expect(amount).toHaveText("0 px");
	await page.getByRole("button", { name: "Reset" }).click();
	await expect(amount).toHaveText("40 px");
	for (const [scenario, selector] of [
		["Wide card", "#trip"],
		["Long text", "#destination"],
		["Clipped label", "#label"],
	]) {
		await page.getByRole("button", { name: scenario }).click();
		await expect(page.locator("#selector")).toHaveText(selector);
		await expect(status).toHaveText(
			scenario === "Clipped label" ? "Clipped text" : "Horizontal overflow",
		);
		await toggle.click();
		await expect(amount).toHaveText("0 px");
		await toggle.click();
		await expect(amount).not.toHaveText("0 px");
	}
	await page.setViewportSize({ width: 320, height: 700 });
	await expect
		.poll(() => page.evaluate(() => document.documentElement.scrollWidth))
		.toBe(320);
});
