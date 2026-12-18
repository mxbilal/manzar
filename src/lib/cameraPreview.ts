import { type WebcamAnchor, webcamAnchorAt } from "./projectDefaults";

/** Diameters of the live camera circle. */
export const CAMERA_PREVIEW_SIZES = [144, 208, 288] as const;
export const CAMERA_PREVIEW_DEFAULT_SIZE = 208;

/** Transparent room around the circle for its ring and shadow, both sides together. */
export const CAMERA_PREVIEW_PADDING = 32;
/** How close to a screen edge, in px, a dropped circle has to be to settle against it. */
const SNAP_DISTANCE = 56;

type Rect = { x: number; y: number; width: number; height: number };

function windowSide(diameter: number, workArea: Rect): number {
	return Math.round(Math.min(diameter + CAMERA_PREVIEW_PADDING, workArea.width, workArea.height));
}

function clampStart(start: number, side: number, areaStart: number, areaLength: number): number {
	return Math.round(Math.max(areaStart, Math.min(start, areaStart + areaLength - side)));
}

/** The circle opens in the bottom-right corner, where it lands in the finished video. */
export function cameraPreviewBounds(
	workArea: Rect,
	diameter: number = CAMERA_PREVIEW_DEFAULT_SIZE,
): Rect {
	const side = windowSide(diameter, workArea);
	return {
		x: workArea.x + workArea.width - side,
		y: workArea.y + workArea.height - side,
		width: side,
		height: side,
	};
}

/** Grows or shrinks away from the nearest corner, so a docked circle stays docked. */
export function resizedCameraPreviewBounds(bounds: Rect, workArea: Rect, diameter: number): Rect {
	const side = windowSide(diameter, workArea);
	const nearRight = bounds.x + bounds.width / 2 > workArea.x + workArea.width / 2;
	const nearBottom = bounds.y + bounds.height / 2 > workArea.y + workArea.height / 2;
	const x = nearRight ? bounds.x + bounds.width - side : bounds.x;
	const y = nearBottom ? bounds.y + bounds.height - side : bounds.y;
	return {
		x: clampStart(x, side, workArea.x, workArea.width),
		y: clampStart(y, side, workArea.y, workArea.height),
		width: side,
		height: side,
	};
}

/** Where a dropped circle comes to rest: on screen, and against an edge it was left close to. */
export function settledCameraPreviewBounds(bounds: Rect, workArea: Rect): Rect {
	const settle = (start: number, side: number, areaStart: number, areaLength: number) => {
		const clamped = clampStart(start, side, areaStart, areaLength);
		const areaEnd = areaStart + areaLength - side;
		if (clamped - areaStart <= SNAP_DISTANCE) return areaStart;
		if (areaEnd - clamped <= SNAP_DISTANCE) return areaEnd;
		return clamped;
	};
	return {
		x: settle(bounds.x, bounds.width, workArea.x, workArea.width),
		y: settle(bounds.y, bounds.height, workArea.y, workArea.height),
		width: bounds.width,
		height: bounds.height,
	};
}

/** The camera position in the video that matches where the circle sits on the screen. */
export function cameraPreviewAnchor(bounds: Rect, workArea: Rect): WebcamAnchor {
	return webcamAnchorAt(
		(bounds.x + bounds.width / 2 - workArea.x) / workArea.width,
		(bounds.y + bounds.height / 2 - workArea.y) / workArea.height,
	);
}
