// The live camera circle in the real app, on Chromium's fake camera: nothing here needs a webcam,
// a permission or the native recorder. Run `npx vite build` first.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron, expect, type Page, test } from "@playwright/test";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("the camera circle opens bottom right, moves, snaps, resizes and hides", async () => {
	const userData = fs.mkdtempSync(path.join(os.tmpdir(), "manzar-e2e-circle-"));
	const app = await electron.launch({
		args: [
			path.join(ROOT, "dist-electron/main.js"),
			"--no-sandbox",
			"--lang=en-US",
			"--use-fake-device-for-media-stream",
			"--use-fake-ui-for-media-stream",
			`--user-data-dir=${userData}`,
		],
		env: { ...process.env, HEADLESS: "true", LANG: "en_US.UTF-8" },
	});

	const windowOfType = async (type: string): Promise<Page> => {
		await expect
			.poll(() => app.windows().some((page) => page.url().includes(`windowType=${type}`)), {
				timeout: 30_000,
			})
			.toBe(true);
		return app.windows().find((page) => page.url().includes(`windowType=${type}`)) as Page;
	};
	const circleState = () =>
		app.evaluate(({ BrowserWindow, screen }) => {
			const win = BrowserWindow.getAllWindows().find((w) =>
				w.webContents.getURL().includes("windowType=camera-preview"),
			);
			if (!win) return null;
			const bounds = win.getBounds();
			return {
				bounds,
				visible: win.isVisible(),
				area: screen.getDisplayMatching(bounds).workArea,
			};
		});

	try {
		const bar = await windowOfType("hud-overlay");
		// The fake camera needs no system permission, so the app must not ask for one.
		await app.evaluate(({ ipcMain }) => {
			ipcMain.removeHandler("request-camera-access");
			ipcMain.handle("request-camera-access", () => ({
				success: true,
				granted: true,
				status: "granted",
			}));
		});
		// The circle only shows beside a visible bar, and HEADLESS keeps the bar hidden.
		await app.evaluate(({ BrowserWindow }) => {
			BrowserWindow.getAllWindows()
				.find((w) => w.webContents.getURL().includes("windowType=hud-overlay"))
				?.showInactive();
		});
		const camera = bar.getByTestId("launch-webcam-button");
		await expect(camera).toBeVisible();
		if ((await camera.getAttribute("aria-pressed")) !== "true") await camera.click();

		const circle = await windowOfType("camera-preview");
		const face = circle.getByTestId("floating-camera-preview");
		await expect(face.locator("img")).toBeVisible({ timeout: 30_000 });
		await expect.poll(async () => (await circleState())?.visible).toBe(true);

		const opened = await circleState();
		if (!opened) throw new Error("no circle window");
		const { area } = opened;
		expect(opened.bounds.width).toBe(opened.bounds.height);
		expect(opened.bounds.x + opened.bounds.width).toBe(area.x + area.width);
		expect(opened.bounds.y + opened.bounds.height).toBe(area.y + area.height);

		// Live, not a still: count the frames that arrive in two seconds.
		const frames = await face.locator("img").evaluate(
			(img) =>
				new Promise<number>((resolve) => {
					let count = 0;
					const seen = new MutationObserver((changes) => {
						count += changes.length;
					});
					seen.observe(img, { attributes: true, attributeFilter: ["src"] });
					setTimeout(() => {
						seen.disconnect();
						resolve(count);
					}, 2000);
				}),
		);
		console.log(`camera circle: ${frames / 2} frames a second`);
		expect(frames / 2).toBeGreaterThan(15);
		if (process.env.SHOTS) {
			await circle.screenshot({
				path: path.join(process.env.SHOTS, "circle.png"),
				omitBackground: true,
			});
			await bar.screenshot({ path: path.join(process.env.SHOTS, "bar.png") });
		}

		// Drag to the top left. The main process reads the real pointer, so stand in for it.
		const movePointer = (x: number, y: number) =>
			app.evaluate(
				({ screen }, point) => {
					screen.getCursorScreenPoint = () => point;
				},
				{ x: Math.round(x), y: Math.round(y) },
			);
		const drag = (phase: "start" | "move" | "end") =>
			circle.evaluate((p) => window.electronAPI?.dragCameraPreview?.(p), phase);
		await movePointer(opened.bounds.x + 100, opened.bounds.y + 100);
		await drag("start");
		await movePointer(area.x + 130, area.y + 130);
		await drag("move");
		await drag("end");
		expect((await circleState())?.bounds).toMatchObject({ x: area.x, y: area.y });
		expect(await bar.evaluate(() => window.electronAPI?.getCameraPreviewAnchor?.())).toBe(
			"top-left",
		);

		// Bigger, still docked to its corner.
		await face.hover();
		await circle.getByRole("button", { name: /increase/i }).click();
		await expect
			.poll(async () => (await circleState())?.bounds.width)
			.toBeGreaterThan(opened.bounds.width);
		expect((await circleState())?.bounds).toMatchObject({ x: area.x, y: area.y });

		await circle.getByRole("button", { name: /hide/i }).click();
		await expect.poll(async () => (await circleState())?.visible).toBe(false);
	} finally {
		await app.close();
		fs.rmSync(userData, { recursive: true, force: true });
	}
});
