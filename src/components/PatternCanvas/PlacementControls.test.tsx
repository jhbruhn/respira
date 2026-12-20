import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { it, expect, afterEach, vi } from "vitest";
import { Coordinates, Rotation } from "./PlacementControls";

afterEach(cleanup);
function Example() {
  const [angle, rotate] = useState(0);
  const [offset, move] = useState({ x: 20, y: -10 });
  return (
    <>
      <Coordinates offset={offset} move={move} />
      <Rotation angle={angle} rotate={rotate} />
    </>
  );
}
function edit(label: string, value: string) {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  return input;
}
it("keeps the active angle visible until confirmation and supports all presets", () => {
  render(<Example />);
  for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) {
    fireEvent.click(screen.getByText(a + "°"));
    expect(screen.getByText(a + ".0°")).toBeTruthy();
  }
  edit("Rotation angle", "-2,3");
  expect(screen.getByText("315.0°")).toBeTruthy();
  fireEvent.click(screen.getByText("Set angle"));
  expect(screen.getByText("357.7°")).toBeTruthy();
  fireEvent.click(screen.getByText("0°"));
  fireEvent.click(screen.getByLabelText("° -0.1"));
  expect(screen.getByText("359.9°")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("° +0.1"));
  expect(screen.getByText("0.0°")).toBeTruthy();
});
it("commits XY together, then applies a relative move exactly once", () => {
  render(<Example />);
  edit("X", "-2,4");
  const input = edit("Y", "0.5");
  expect(screen.getByText("X 2.0 · Y -1.0 mm")).toBeTruthy();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByText("X -2.4 · Y 0.5 mm")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Move by (mm)"));
  edit("X", "1.2");
  edit("Y", "-3");
  fireEvent.click(screen.getByText("Move"));
  expect(screen.getByText("X -1.2 · Y -2.5 mm")).toBeTruthy();
  fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
  expect(screen.getByText("X -1.2 · Y -3.5 mm")).toBeTruthy();
});
it("rejects malformed entries and follows external moves without rounding the untouched axis", () => {
  const move = vi.fn();
  const view = render(<Coordinates offset={{ x: 0, y: 0 }} move={move} />);
  const input = edit("X", "bad");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(move).not.toHaveBeenCalled();
  view.rerender(<Coordinates offset={{ x: 12, y: 15.23 }} move={move} />);
  expect(screen.getByDisplayValue("1.2")).toBeTruthy();
  edit("X", "-8");
  fireEvent.click(screen.getByText("Set position"));
  expect(move).toHaveBeenCalledWith({ x: -80, y: 15.23 });
});
