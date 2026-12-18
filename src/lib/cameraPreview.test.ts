import { describe, expect, it } from "vitest";
import {
	CAMERA_PREVIEW_PADDING,
	CAMERA_PREVIEW_SIZES,
	cameraPreviewAnchor,
	cameraPreviewBounds,
	resizedCameraPreviewBounds,
	settledCameraPreviewBounds,
} from "./cameraPreview";

const workArea = { x: 0, y: 25, width: 1512, height: 900 };

describe("camera circle placement", () => {
	it("opens in the bottom-right corner", () => {
		const circle = cameraPreviewBounds(workArea);
		expect(circle.x + circle.width).toBe(1512);
		expect(circle.y + circle.height).toBe(925);
		expect(cameraPreviewAnchor(circle, workArea)).toBe("bottom-right");
	});

	it("is always square, at every size", () => {
		for (const size of CAMERA_PREVIEW_SIZES) {
			const circle = resizedCameraPreviewBounds(cameraPreviewBounds(workArea), workArea, size);
			expect(circle.width).toBe(size + CAMERA_PREVIEW_PADDING);
			expect(circle.height).toBe(circle.width);
		}
	});

	it("stays docked to its corner when resized", () => {
		const right = resizedCameraPreviewBounds(cameraPreviewBounds(workArea), workArea, 288);
		expect(right.x + right.width).toBe(1512);
		expect(right.y + right.height).toBe(925);
		const topLeft = { x: 0, y: 25, width: 240, height: 240 };
		expect(resizedCameraPreviewBounds(topLeft, workArea, 144)).toMatchObject({ x: 0, y: 25 });
	});

	it("snaps to an edge it is dropped near, and stays put in the open", () => {
		const size = { width: 240, height: 240 };
		expect(settledCameraPreviewBounds({ x: 30, y: 60, ...size }, workArea)).toMatchObject({
			x: 0,
			y: 25,
		});
		expect(settledCameraPreviewBounds({ x: 600, y: 300, ...size }, workArea)).toMatchObject({
			x: 600,
			y: 300,
		});
	});

	it("comes back on screen on a display with a negative origin", () => {
		const display = { x: -1280, y: -100, width: 1280, height: 720 };
		const circle = settledCameraPreviewBounds(
			{ x: -1500, y: 900, width: 240, height: 240 },
			display,
		);
		expect(circle).toMatchObject({ x: -1280, y: 380 });
		expect(cameraPreviewAnchor(circle, display)).toBe("bottom-left");
	});
});
