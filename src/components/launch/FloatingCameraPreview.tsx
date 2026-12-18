import { Minus, Plus, X } from "lucide-react";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { useScopedT } from "../../contexts/I18nContext";
import { CAMERA_PREVIEW_DEFAULT_SIZE, CAMERA_PREVIEW_SIZES } from "../../lib/cameraPreview";
import { getPlatform } from "../../utils/platformUtils";
import styles from "./FloatingCameraPreview.module.css";

/** The live camera circle. Drag it anywhere; its buttons appear under the pointer. */
export function FloatingCameraPreview() {
	const t = useScopedT("launch");
	const image = useRef<HTMLImageElement>(null);
	const [ready, setReady] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [sizeIndex, setSizeIndex] = useState(
		CAMERA_PREVIEW_SIZES.indexOf(CAMERA_PREVIEW_DEFAULT_SIZE),
	);
	// A Wayland client cannot move its own window, so there the window manager does the drag.
	const nativeDrag = getPlatform() === "linux";

	const resize = (next: number) => {
		void window.electronAPI
			?.resizeCameraPreview?.(CAMERA_PREVIEW_SIZES[next])
			.then(() => setSizeIndex(next))
			.catch((error: unknown) => console.warn("Could not resize the camera circle:", error));
	};
	const drag = (phase: "start" | "move" | "end") => {
		void window.electronAPI
			?.dragCameraPreview?.(phase)
			.catch((error: unknown) => console.warn("Could not move the camera circle:", error));
	};
	const startDrag = (event: PointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 || (event.target as Element).closest("button")) return;
		event.currentTarget.setPointerCapture(event.pointerId);
		setDragging(true);
		drag("start");
	};
	const endDrag = () => {
		if (!dragging) return;
		setDragging(false);
		drag("end");
	};

	useEffect(
		() =>
			window.electronAPI?.onCameraPreviewFrame?.((jpeg) => {
				if (image.current) image.current.src = jpeg;
				setReady(true);
			}),
		[],
	);

	return (
		<div
			className={`${styles.circle} ${nativeDrag ? styles.nativeDrag : ""}`}
			data-testid="floating-camera-preview"
			data-dragging={dragging || undefined}
			onPointerDown={nativeDrag ? undefined : startDrag}
			onPointerMove={dragging ? () => drag("move") : undefined}
			onPointerUp={endDrag}
			onPointerCancel={endDrag}
		>
			<div className={styles.face}>
				<img ref={image} alt={t("floatingCamera.title")} hidden={!ready} draggable={false} />
				{!ready && <span>{t("deviceSettings.previewUnavailable")}</span>}
			</div>
			<div className={styles.controls}>
				<button
					type="button"
					aria-label={t("floatingCamera.smaller")}
					title={t("floatingCamera.smaller")}
					disabled={sizeIndex === 0}
					onClick={() => resize(sizeIndex - 1)}
				>
					<Minus size={16} aria-hidden="true" />
				</button>
				<button
					type="button"
					aria-label={t("floatingCamera.larger")}
					title={t("floatingCamera.larger")}
					disabled={sizeIndex === CAMERA_PREVIEW_SIZES.length - 1}
					onClick={() => resize(sizeIndex + 1)}
				>
					<Plus size={16} aria-hidden="true" />
				</button>
				<button
					type="button"
					aria-label={t("floatingCamera.hide")}
					title={t("floatingCamera.hide")}
					onClick={() => void window.electronAPI?.hideCameraPreview?.()}
				>
					<X size={16} aria-hidden="true" />
				</button>
			</div>
		</div>
	);
}
