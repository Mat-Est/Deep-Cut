import { describe, expect, it, vi } from "vitest";
import { createDrawerStore } from "../src/ui/drawerState";

describe("drawer store", () => {
  it("starts closed and toggles", () => {
    const store = createDrawerStore();
    expect(store.isOpen()).toBe(false);
    store.toggle();
    expect(store.isOpen()).toBe(true);
    store.toggle();
    expect(store.isOpen()).toBe(false);
  });

  it("notifies listeners only on real changes", () => {
    const store = createDrawerStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.open();
    store.open();
    store.close();
    expect(listener.mock.calls).toEqual([[true], [false]]);
  });

  it("stops notifying after unsubscribe", () => {
    const store = createDrawerStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.open();
    expect(listener).not.toHaveBeenCalled();
  });
});
