// The whole path on a Mac: camera circle on, Record, Stop, editor. It records the real screen for a
// few seconds (then deletes it), so it only runs when asked: RECORD_E2E=1. The program starting it
// needs Screen Recording permission. The camera is Chromium's fake one, a green picture.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron, expect, type Page, test } from "@playwright/test";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const FFMPEG = path.join(ROOT, `electron/native/bin/darwin-${process.arch}/ffmpeg`);

test.skip(
	process.platform !== "darwin" || process.env.RECORD_E2E !== "1",
	"Records the real screen: run with RECORD_E2E=1 on a Mac.",
);

test("the circle's corner reaches the editor, and the circle is not in the screen video", async () => {
	const userData = fs.mkdtempSync(path.join(os.tmpdir(), "manzar-e2e-record-"));
	// Set MANZAR_APP to an installed app's program to test that instead of the local build.
	const installed = process.env.MANZAR_APP;
	const app = await electron.launch({
		cwd: ROOT,
		executablePath: installed,
		args: [
			...(installed ? [] : [ROOT]),
			"--lang=en-US",
			"--use-fake-device-for-media-stream",
			"--use-fake-ui-for-media-stream",
			`--user-data-dir=${userData}`,
		],
		env: {
			...process.env,
			HEADLESS: "true",
			LANG: "en_US.UTF-8",
			// Apple's own picker would wait for a person.
			OPENSCREEN_MAC_SOURCE_PICKER: "legacy",
		},
	});
	const windowOfType = async (type: string): Promise<Page> => {
		const find = () => app.windows().find((page) => page.url().includes(`windowType=${type}`));
		await expect.poll(() => Boolean(find()), { timeout: 60_000 }).toBe(true);
		return find() as Page;
	};

	try {
		const bar = await windowOfType("hud-overlay");
		await app.evaluate(({ BrowserWindow, ipcMain }) => {
			ipcMain.removeHandler("request-camera-access");
			ipcMain.handle("request-camera-access", () => ({
				success: true,
				granted: true,
				status: "granted",
			}));
			BrowserWindow.getAllWindows()
				.find((w) => w.webContents.getURL().includes("windowType=hud-overlay"))
				?.showInactive();
		});
		const camera = bar.getByTestId("launch-webcam-button");
		await expect(camera).toBeVisible();
		if ((await camera.getAttribute("aria-pressed")) !== "true") await camera.click();
		const circle = await windowOfType("camera-preview");
		await expect(circle.getByTestId("floating-camera-preview").locator("img")).toBeVisible({
			timeout: 30_000,
		});

		// Leave the circle in the top-left corner.
		const place = await app.evaluate(({ BrowserWindow, screen }) => {
			const win = BrowserWindow.getAllWindows().find((w) =>
				w.webContents.getURL().includes("windowType=camera-preview"),
			);
			if (!win) throw new Error("no circle window");
			const from = win.getBounds();
			const display = screen.getDisplayMatching(from);
			return { from, area: display.workArea, screen: display.bounds };
		});
		const drag = async (phase: "start" | "move" | "end", x: number, y: number) => {
			await app.evaluate(
				({ screen }, point) => {
					screen.getCursorScreenPoint = () => point;
				},
				{ x: Math.round(x), y: Math.round(y) },
			);
			await circle.evaluate((p) => window.electronAPI?.dragCameraPreview?.(p), phase);
		};
		await drag("start", place.from.x + 100, place.from.y + 100);
		await drag("move", place.area.x + 110, place.area.y + 110);
		await drag("end", place.area.x + 110, place.area.y + 110);

		await bar.evaluate(async () => {
			const sources = await window.electronAPI.getSources({ types: ["screen"] });
			await window.electronAPI.selectSource(sources[0], { persist: false });
		});
		const record = bar.getByTestId("launch-record-button");
		await record.click();
		const recordings = path.join(userData, "recordings");
		const screenVideo = () =>
			(fs.existsSync(recordings) ? fs.readdirSync(recordings) : []).find((name) =>
				/^recording-\d+\.mp4$/.test(name),
			);
		await expect.poll(() => Boolean(screenVideo()), { timeout: 30_000 }).toBe(true);
		// Long enough to have a frame to look at.
		await bar.waitForTimeout(4000);
		await record.click();

		const editor = await windowOfType("editor");
		await expect(editor.getByTestId("preview")).toBeVisible({ timeout: 60_000 });
		const savedCorner = () => {
			const projects = path.join(userData, "projects");
			const files = fs.existsSync(projects)
				? fs
						.readdirSync(projects, { recursive: true, encoding: "utf8" })
						.map((name) => path.join(projects, name))
						.filter((file) => fs.statSync(file).isFile())
				: [];
			for (const file of files) {
				const found = /"webcamAnchor":\s*"([^"]+)"/.exec(fs.readFileSync(file, "utf8"));
				if (found) return found[1];
			}
			return `no corner in ${files.length} project files; recorded: ${fs.readdirSync(recordings).join(", ")}`;
		};
		await expect.poll(savedCorner, { timeout: 15_000 }).toBe("top-left");
		await editor.waitForTimeout(2500);
		if (process.env.SHOTS) {
			// The editor shows the recorded screen: cover it before taking the picture.
			await editor.screenshot({
				path: path.join(process.env.SHOTS, "editor.png"),
				mask: [editor.getByTestId("preview")],
				maskColor: "#333333",
			});
		}

		// The fake camera is pure green. Where the circle stood, the screen video must not be.
		const video = path.join(recordings, screenVideo() as string);
		const centre = {
			x: (place.area.x - place.screen.x + place.from.width / 2) / place.screen.width,
			y: (place.area.y - place.screen.y + place.from.height / 2) / place.screen.height,
		};
		const half = (place.from.width * 0.3) / place.screen.width;
		const pixel = execFileSync(FFMPEG, [
			..."-v error -ss 2 -i".split(" "),
			video,
			"-vf",
			`crop=iw*${half * 2}:iw*${half * 2}:iw*${centre.x - half}:ih*${centre.y}-iw*${half},scale=1:1`,
			..."-frames:v 1 -f rawvideo -pix_fmt rgb24 -".split(" "),
		]);
		const [red, green, blue] = pixel;
		console.log(`average colour where the circle stood: ${red} ${green} ${blue}`);
		expect(green > red + 60 && green > blue + 60).toBe(false);
	} finally {
		await app.close();
		fs.rmSync(userData, { recursive: true, force: true });
	}
});
