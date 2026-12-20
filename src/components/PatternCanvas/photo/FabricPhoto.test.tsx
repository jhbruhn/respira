import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { FabricPhoto, type FabricOverlay } from "./FabricPhoto";

function Example() {
  const [value, setValue] = React.useState<FabricOverlay | null>(null);
  return <FabricPhoto value={value} onChange={setValue} />;
}
afterEach(() => {
  cleanup();
  delete window.electronAPI;
  vi.unstubAllGlobals();
});
it("keeps the receiver off until requested, then cancels on close", async () => {
  const invoke = vi.fn(async (_ch: string, action: string) =>
    action === "addresses"
      ? ["192.168.1.3"]
      : action === "start"
        ? "http://192.168.1.3:12345/example"
        : null,
  );
  window.electronAPI = {
    invoke,
    onBluetoothDeviceList: vi.fn(),
    selectBluetoothDevice: vi.fn(),
  } as unknown as Window["electronAPI"];
  render(<Example />);
  expect(invoke).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Fabric photo"));
  fireEvent.click(await screen.findByText("Phone QR"));
  await screen.findByAltText("Scan to send a photo");
  expect(invoke).toHaveBeenCalledWith("fabric:photo", "start", "192.168.1.3");
  fireEvent.click(screen.getByText("Cancel"));
  await waitFor(() =>
    expect(invoke).toHaveBeenLastCalledWith("fabric:photo", "stop"),
  );
});
it("allows a local photo without Electron, adjusts opacity and removes the overlay", async () => {
  class FakeWorker {
    onmessage?: (e: unknown) => void;
    terminate() {}
    postMessage() {
      this.onmessage?.({
        data: { field: 70, image: {}, preview: new Blob(), warnings: [] },
      });
    }
  }
  vi.stubGlobal("Worker", FakeWorker);
  const url = class extends URL {
    static createObjectURL() {
      return "blob:test";
    }
    static revokeObjectURL() {}
  };
  vi.stubGlobal("URL", url);
  render(<Example />);
  fireEvent.click(screen.getByText("Fabric photo"));
  expect(screen.queryByText("Phone QR")).toBeNull();
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [new File(["image"], "test.jpg")] },
  });
  expect(await screen.findByText(/Detected 70/)).toBeTruthy();
  fireEvent.click(await screen.findByText("Back to pattern"));
  const opacity = await screen.findByLabelText("Photo opacity");
  fireEvent.change(opacity, { target: { value: "0.35" } });
  expect((opacity as HTMLInputElement).value).toBe("0.35");
  fireEvent.click(screen.getByLabelText("Remove photo"));
  expect(screen.queryByLabelText("Photo opacity")).toBeNull();
});
