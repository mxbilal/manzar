/**
 * Uses the installed Windows app the way a person does, on a clean machine: records the screen with
 * sound, exports it, then records again from the app's own window and opens the editor.
 *
 *   node scripts/check-installed-windows.mjs <folder Manzar is installed in> <folder for results>
 *
 * The computer's own sound is recorded but not judged: the virtual cable hides it from every
 * recorder, so listen to that on a real PC.
 *
 * Needs a sound device whose output comes back as its microphone, such as the virtual cable the
 * "Try the Windows app" workflow sets up, and @playwright/test.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron } from "@playwright/test";

const [installDir, outDir] = process.argv.slice(2).map((dir) => path.resolve(dir));
const APP = path.join(installDir, "Manzar.exe");
const FFMPEG = path.resolve("electron/native/bin/win32-x64/ffmpeg.exe");
const RATE = 16_000;
fs.mkdirSync(outDir, { recursive: true });

const problems = [];
const check = (ok, text) => {
	console.log(`${ok ? "ok  " : "FAIL"} ${text}`);
	if (!ok) problems.push(text);
};
const ffmpeg = (...args) =>
	spawnSync(FFMPEG, ["-hide_banner", "-nostats", ...args], {
		maxBuffer: 1 << 28,
		windowsHide: true,
	});

function runApp(args, timeoutMs) {
	return new Promise((resolve) => {
		const child = spawn(APP, args, { windowsHide: true });
		let output = "";
		child.stdout.on("data", (data) => (output += data));
		child.stderr.on("data", (data) => (output += data));
		const timer = setTimeout(() => child.kill(), timeoutMs);
		child.once("error", (error) => resolve({ code: -1, output: String(error) }));
		child.once("close", (code) => {
			clearTimeout(timer);
			resolve({ code, output });
		});
	});
}

/** Plays a steady tone until the returned function is called. */
function playTone() {
	const tone = path.join(os.tmpdir(), "manzar-tone.wav");
	const made = ffmpeg(
		"-v",
		"error",
		"-f",
		"lavfi",
		"-i",
		"sine=frequency=440:duration=120",
		"-ac",
		"2",
		"-ar",
		"48000",
		"-y",
		tone,
	);
	check(made.status === 0, "test tone made");
	const script = `while ($true) { (New-Object System.Media.SoundPlayer '${tone.replaceAll("'", "''")}').PlaySync() }`;
	const player = spawn("powershell.exe", ["-NoProfile", "-Command", script], { windowsHide: true });
	player.stdout.on("data", (data) => console.log(`player: ${data}`));
	player.stderr.on("data", (data) => console.log(`player: ${data}`));
	return () => player.kill();
}

/** A steady tone has no quiet moments, so every quiet 10 ms is sound that was lost. */
function checkVideo(name, file, { sound }) {
	if (!fs.existsSync(file)) return check(false, `${name}: no video was saved`);
	const picture = ffmpeg(
		"-ss",
		"1",
		"-i",
		file,
		"-frames:v",
		"1",
		"-vf",
		"scale=64:36",
		"-f",
		"rawvideo",
		"-pix_fmt",
		"gray",
		"-",
	);
	const pixels = picture.stdout ?? Buffer.alloc(0);
	check(
		pixels.length > 0 && Math.max(...pixels) - Math.min(...pixels) > 10,
		`${name}: the picture is not blank`,
	);
	if (!sound) return;
	const pcm =
		ffmpeg("-i", file, "-map", "0:a", "-f", "s16le", "-ac", "1", "-ar", String(RATE), "-").stdout ??
		Buffer.alloc(0);
	const size = RATE / 100;
	const levels = [];
	for (let start = RATE; start + size <= pcm.length / 2 - RATE / 2; start += size) {
		let sum = 0;
		for (let i = start; i < start + size; i++) sum += pcm.readInt16LE(i * 2) ** 2;
		levels.push(Math.sqrt(sum / size));
	}
	const usual = [...levels].sort((a, b) => a - b)[Math.floor(levels.length / 2)] ?? 0;
	const quiet = levels.filter((level) => level < usual / 4).length;
	console.log(
		`     ${name}: ${(levels.length / 100).toFixed(1)} s of sound checked, level ${Math.round(usual)}, ${quiet * 10} ms missing`,
	);
	check(levels.length > 200 && usual > 100, `${name}: the tone was recorded`);
	check(levels.length > 200 && quiet <= 2, `${name}: the sound has no holes`);
}

async function recordFromCommandLine(name, flags, { sound }) {
	const userData = fs.mkdtempSync(path.join(os.tmpdir(), "manzar-cli-"));
	const project = path.join(outDir, `${name}.openscreen`);
	const video = path.join(outDir, `${name}.mp4`);
	const recorded = await runApp(
		[
			`--user-data-dir=${userData}`,
			"record",
			"--display",
			"0",
			"--duration",
			"8",
			"--project",
			project,
			"--json",
			...flags,
		],
		120_000,
	);
	check(recorded.code === 0, `${name}: recorded`);
	if (recorded.code !== 0) return console.log(recorded.output.slice(-3000));
	const exported = await runApp(
		[`--user-data-dir=${userData}`, "export", project, "-o", video, "--json"],
		300_000,
	);
	check(exported.code === 0, `${name}: exported`);
	if (exported.code !== 0) console.log(exported.output.slice(-3000));
	checkVideo(name, video, { sound });
}

async function recordFromTheWindow() {
	const userData = fs.mkdtempSync(path.join(os.tmpdir(), "manzar-window-"));
	const app = await electron.launch({
		executablePath: APP,
		args: ["--lang=en-US", `--user-data-dir=${userData}`],
	});
	const until = async (what, find, timeoutMs = 60_000) => {
		for (const end = Date.now() + timeoutMs; Date.now() < end; ) {
			const found = await find();
			if (found) return found;
			await new Promise((resolve) => setTimeout(resolve, 200));
		}
		throw new Error(`waited too long for ${what}`);
	};
	const windowOfType = (type) =>
		until(`the ${type} window`, () =>
			app.windows().find((page) => page.url().includes(`windowType=${type}`)),
		);
	try {
		const bar = await windowOfType("hud-overlay");
		const record = bar.getByTestId("launch-record-button");
		await record.waitFor();
		await bar.screenshot({ path: path.join(outDir, "bar.png") });
		await bar.evaluate(async () => {
			const sources = await window.electronAPI.getSources({ types: ["screen"] });
			await window.electronAPI.selectSource(sources[0], { persist: false });
		});
		await record.click();
		const recordings = path.join(userData, "recordings");
		const screenVideo = () =>
			fs.existsSync(recordings) &&
			fs.readdirSync(recordings).find((name) => /^recording-\d+\.mp4$/.test(name));
		const name = await until("the recording to start", screenVideo);
		await bar.waitForTimeout(5000);
		await record.click();
		const editor = await windowOfType("editor");
		await editor.getByTestId("preview").waitFor({ timeout: 60_000 });
		await until("the recording to reach the timeline", () =>
			editor.getByRole("button", { name: "Export", exact: true }).isEnabled(),
		);
		await editor.waitForTimeout(3000);
		await editor.screenshot({ path: path.join(outDir, "editor.png") });
		check(true, "window: recorded and opened in the editor");
		checkVideo("window", path.join(recordings, name), { sound: false });
	} catch (error) {
		check(false, `window: ${error.message}`);
		for (const [i, page] of app.windows().entries())
			await page.screenshot({ path: path.join(outDir, `stuck-${i}.png`) }).catch(() => undefined);
	} finally {
		const child = app.process();
		await Promise.race([app.close(), new Promise((resolve) => setTimeout(resolve, 10_000))]);
		if (child.exitCode === null) child.kill();
	}
}

const stopTone = playTone();
await new Promise((resolve) => setTimeout(resolve, 3000));
await recordFromCommandLine("system-sound", ["--system-audio"], { sound: false });
await recordFromCommandLine("microphone", ["--mic"], { sound: true });
await recordFromCommandLine("both", ["--mic", "--system-audio"], { sound: true });
stopTone();
await recordFromTheWindow();

console.log(problems.length ? `\n${problems.length} problem(s)` : "\nEverything worked");
process.exit(problems.length ? 1 : 0);
