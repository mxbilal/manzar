// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FloatingCameraPreview } from "./FloatingCameraPreview";

vi.mock("../../contexts/I18nContext", () => ({ useScopedT: () => (key: string) => key }));
afterEach(cleanup);

it("displays incoming frames and offers three bounded preview sizes", async () => {
	let frame: ((jpeg: string) => void) | undefined;
	const resize = vi.fn().mockResolvedValue(undefined);
	const unsubscribe = vi.fn();
	window.electronAPI = {
		onCameraPreviewFrame: (callback: (jpeg: string) => void) => {
			frame = callback;
			return unsubscribe;
		},
		resizeCameraPreview: resize,
	} as unknown as Window["electronAPI"];
	const view = render(<FloatingCameraPreview />);
	act(() => frame?.("data:image/jpeg;base64,frame"));
	expect(screen.getByAltText("floatingCamera.title").getAttribute("src")).toBe(
		"data:image/jpeg;base64,frame",
	);
	const larger = screen.getByRole("button", { name: "floatingCamera.larger" });
	const smaller = screen.getByRole("button", { name: "floatingCamera.smaller" });
	fireEvent.click(larger);
	await waitFor(() => expect((larger as HTMLButtonElement).disabled).toBe(true));
	expect(resize).toHaveBeenLastCalledWith(288);
	fireEvent.click(smaller);
	await waitFor(() => expect((larger as HTMLButtonElement).disabled).toBe(false));
	fireEvent.click(smaller);
	await waitFor(() => expect((smaller as HTMLButtonElement).disabled).toBe(true));
	expect(resize).toHaveBeenLastCalledWith(144);
	view.unmount();
	expect(unsubscribe).toHaveBeenCalledOnce();
});

it("moves with the pointer, and not from its buttons", () => {
	const drag = vi.fn().mockResolvedValue(undefined);
	Element.prototype.setPointerCapture = vi.fn();
	window.electronAPI = { dragCameraPreview: drag } as unknown as Window["electronAPI"];
	render(<FloatingCameraPreview />);
	const circle = screen.getByTestId("floating-camera-preview");
	fireEvent.pointerDown(screen.getByRole("button", { name: "floatingCamera.hide" }), { button: 0 });
	expect(drag).not.toHaveBeenCalled();
	fireEvent.pointerDown(circle, { button: 0 });
	fireEvent.pointerMove(circle);
	fireEvent.pointerUp(circle);
	fireEvent.pointerMove(circle);
	expect(drag.mock.calls.map(([phase]) => phase)).toEqual(["start", "move", "end"]);
});
