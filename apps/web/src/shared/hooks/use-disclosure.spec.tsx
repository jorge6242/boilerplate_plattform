import { act, fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useDisclosure } from "./use-disclosure";

describe("useDisclosure", () => {
  it("starts closed and toggles open", () => {
    const { result } = renderHook(() => useDisclosure());

    expect(result.current.isOpen).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.isOpen).toBe(true);
  });

  it("closes on Escape", () => {
    const { result } = renderHook(() => useDisclosure());

    act(() => result.current.toggle());
    fireEvent.keyDown(document, { key: "Escape" });

    expect(result.current.isOpen).toBe(false);
  });

  it("closes on outside pointer down but not inside the container", () => {
    const container = document.createElement("div");
    const outside = document.createElement("div");
    document.body.append(container, outside);
    const { result } = renderHook(() => useDisclosure());
    result.current.containerRef.current = container;

    act(() => result.current.toggle());
    fireEvent.mouseDown(container);
    expect(result.current.isOpen).toBe(true);

    fireEvent.mouseDown(outside);
    expect(result.current.isOpen).toBe(false);
    container.remove();
    outside.remove();
  });
});
