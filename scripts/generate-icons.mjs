// Renders every app icon from the vector sources in build/brand. Run: npm run icons
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const brand = (name) => readFileSync(path.join(root, "build/brand", name));
const render = (svg, size) => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();

const mac = brand("icon.svg");
const win = brand("icon-win.svg");
const tray = readFileSync(path.join(root, "build/trayTemplate.svg"));

for (const size of [16, 24, 32, 48, 64, 128, 256, 512, 1024]) {
	writeFileSync(path.join(root, `icons/icons/png/${size}x${size}.png`), await render(win, size));
}

// An .ico is a small directory followed by the PNGs themselves.
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = await Promise.all(sizes.map((size) => render(win, size)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
	const at = 6 + i * 16;
	header.writeUInt8(size === 256 ? 0 : size, at);
	header.writeUInt8(size === 256 ? 0 : size, at + 1);
	header.writeUInt16LE(1, at + 4);
	header.writeUInt16LE(32, at + 6);
	header.writeUInt32LE(images[i].length, at + 8);
	header.writeUInt32LE(offset, at + 12);
	offset += images[i].length;
});
writeFileSync(path.join(root, "icons/icons/win/icon.ico"), Buffer.concat([header, ...images]));

writeFileSync(path.join(root, "public/manzar.png"), await render(win, 512));
writeFileSync(path.join(root, "public/trayTemplate.png"), await render(tray, 18));
writeFileSync(path.join(root, "public/trayTemplate@2x.png"), await render(tray, 36));

if (process.platform === "darwin") {
	const dir = mkdtempSync(path.join(tmpdir(), "manzar-icons-"));
	const iconset = path.join(dir, "icon.iconset");
	mkdirSync(iconset);
	for (const size of [16, 32, 128, 256, 512]) {
		writeFileSync(path.join(iconset, `icon_${size}x${size}.png`), await render(mac, size));
		writeFileSync(path.join(iconset, `icon_${size}x${size}@2x.png`), await render(mac, size * 2));
	}
	execFileSync("iconutil", [
		"-c",
		"icns",
		iconset,
		"-o",
		path.join(root, "icons/icons/mac/icon.icns"),
	]);
	rmSync(dir, { recursive: true });
}
