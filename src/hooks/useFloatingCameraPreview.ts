import { useEffect, useState } from "react";
import { getPlatform } from "../utils/platformUtils";

/** Square side of a frame, and the pause between two: about 25 a second. */
const FRAME_SIDE = 400;
const FRAME_INTERVAL_MS = 33;

/** A small self-view from the recorder's stream; never acquires or stops the camera. */
export function useFloatingCameraPreview(
	stream: MediaStream | null,
	enabled: boolean,
	nativeCameraActive = false,
) {
	const supported = ["darwin", "win32", "linux"].includes(getPlatform());
	const [visible, setVisible] = useState(true);
	const [available, setAvailable] = useState(true);
	useEffect(() => window.electronAPI?.onCameraPreviewAvailability?.(setAvailable), []);

	useEffect(() => window.electronAPI?.onCameraPreviewHidden?.(() => setVisible(false)), []);

	useEffect(() => {
		if (!supported) return;
		void window.electronAPI
			?.configureCameraPreview?.(enabled, enabled && visible && (!!stream || nativeCameraActive))
			.catch((error: unknown) => console.warn("Could not configure camera preview:", error));
	}, [enabled, visible, stream, nativeCameraActive, supported]);

	useEffect(() => {
		if (!supported || !enabled || !visible || !available || !stream) return;
		const video = document.createElement("video");
		video.muted = true;
		video.playsInline = true;
		video.srcObject = stream;
		void video.play().catch(() => undefined);
		const canvas = document.createElement("canvas");
		canvas.width = FRAME_SIDE;
		canvas.height = FRAME_SIDE;
		const context = canvas.getContext("2d");
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout>;
		const draw = async () => {
			try {
				if (context && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
					// The middle square of the camera: what the circle shows, here and in the video.
					const side = Math.min(video.videoWidth, video.videoHeight);
					context.drawImage(
						video,
						(video.videoWidth - side) / 2,
						(video.videoHeight - side) / 2,
						side,
						side,
						0,
						0,
						FRAME_SIDE,
						FRAME_SIDE,
					);
					// Await delivery: a slow renderer must not build a queue of stale frames.
					await window.electronAPI?.sendCameraPreviewFrame?.(canvas.toDataURL("image/jpeg", 0.75));
				}
			} catch (error) {
				console.warn("Could not update camera preview:", error);
			} finally {
				if (!cancelled) timer = setTimeout(() => void draw(), FRAME_INTERVAL_MS);
			}
		};
		void draw();
		return () => {
			cancelled = true;
			clearTimeout(timer);
			video.pause();
			video.srcObject = null;
		};
	}, [enabled, visible, available, stream, supported]);

	useEffect(
		() => () => {
			if (supported)
				void window.electronAPI?.configureCameraPreview?.(false, false).catch(() => undefined);
		},
		[supported],
	);

	return { supported, available, visible, toggle: () => setVisible((value) => !value) };
}
