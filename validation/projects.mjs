import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "@playwright/test";
import { traceReflow } from "../dist/index.js";

async function fixture(file, checksum) {
	const bytes = await readFile(new URL(`./fixtures/${file}`, import.meta.url));
	assert.equal(
		createHash("sha256").update(bytes).digest("hex"),
		checksum,
		file,
	);
	return bytes;
}
const spec = await fixture(
	"openapi.yaml",
	"65cfe2e8826c81db0eea34c51d18da3a305ae4840f1a778cd63b89d396efb687",
);
const markdown = await fixture(
	"quickstart.md",
	"2b7ff90c3abdf3726a210706aa285a651600d9eade34ac30388df99356d30366",
);
const apps = {
	swagger: {
		html: '<link rel="stylesheet" href="/app.css"><div id="swagger-ui"></div><script src="/app.js"></script><script>SwaggerUIBundle({url:"/openapi.yaml",validatorUrl:null,dom_id:"#swagger-ui",supportedSubmitMethods:[]})</script>',
		js: "swagger-ui-dist/swagger-ui-bundle.js",
		css: "swagger-ui-dist/swagger-ui.css",
		ready: ".opblock-summary",
		target: ".info .description p",
	},
	docsify: {
		html: '<link rel="stylesheet" href="/app.css"><div id="app"></div><script src="/app.js"></script>',
		js: "docsify/lib/docsify.min.js",
		css: "docsify/lib/themes/vue.css",
		ready: ".markdown-section pre",
		target: ".markdown-section p",
	},
};
const origin = "https://reflow.invalid";
const widths = [320, 375, 768, 1024];
async function run(browser, name, app) {
	const page = await browser.newPage({
		serviceWorkers: "block",
		reducedMotion: "reduce",
	});
	page.setDefaultTimeout(30000);
	const files = new Map([
		["/", ["text/html", `<!doctype html><meta charset="utf-8">${app.html}`]],
		[
			"/app.js",
			[
				"text/javascript",
				await readFile(new URL(`./node_modules/${app.js}`, import.meta.url)),
			],
		],
		[
			"/app.css",
			[
				"text/css",
				await readFile(new URL(`./node_modules/${app.css}`, import.meta.url)),
			],
		],
		["/openapi.yaml", ["application/yaml", spec]],
		["/README.md", ["text/plain", markdown]],
	]);
	await page.route("**/*", (route) => {
		const url = new URL(route.request().url());
		const resource = url.origin === origin && files.get(url.pathname);
		return resource
			? route.fulfill({ contentType: resource[0], body: resource[1] })
			: route.abort();
	});
	await page.goto(origin);
	await page.locator(app.ready).first().waitFor();
	await page.addStyleTag({
		content: "*{animation:none!important;transition:none!important}",
	});
	const target = page.locator(app.target).first();
	await target.waitFor();
	async function sweep(state, options = {}) {
		const rows = await traceReflow(page, { widths, ...options });
		console.log(
			browser.browserType().name(),
			name,
			state,
			JSON.stringify(rows),
		);
		return rows;
	}
	assert.deepEqual(await sweep("original"), []);
	if (name === "swagger") {
		await page.locator(".opblock-summary").first().click();
		await page.locator("#put_pet_responses").waitFor();
		const all = await traceReflow(page, { widths: [320] });
		console.log(
			browser.browserType().name(),
			name,
			"full candidate count",
			all.filter((row) => row.kind === "candidate").length,
		);
		const summary = await sweep("expanded", { candidates: "outermost" });
		assert.ok(
			summary.some(
				(row) => row.selector === "#put_pet_responses" && row.width === 320,
			),
		);
		assert.ok(summary.length < all.length);
		await page.addStyleTag({
			content:
				"#put_pet_responses {display:block;max-width:100%;overflow-x:auto}",
		});
		assert.deepEqual(await sweep("contained"), []);
	} else {
		await target.evaluate((p) =>
			p.append(` ${"LongProductIdentifier".repeat(10)}`),
		);
		const findings = await sweep("long", { checkText: "main" });
		const item = findings.find(
			(row) => row.source === "text" && row.width === 1024,
		);
		assert.ok(item);
		assert.ok(
			await target.evaluate(
				(p, selector) => p === document.querySelector(selector),
				item.selector,
			),
		);
		for (const width of [320, 375, 768])
			assert.ok(
				findings.some((row) => row.width === width && row.kind === "clipped"),
			);
		await target.evaluate((p) =>
			p.style.setProperty("overflow-wrap", "anywhere", "important"),
		);
		assert.deepEqual(await sweep("wrapped", { checkText: "main" }), []);
	}
	await page.close();
}
for (const engine of [chromium, firefox, webkit]) {
	const browser = await engine.launch();
	try {
		for (const [name, app] of Object.entries(apps))
			await run(browser, name, app);
	} finally {
		await browser.close();
	}
}
