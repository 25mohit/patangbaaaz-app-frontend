import type { Axis, FlightInput } from "./rules";
export const bindings = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  pull: ["KeyW", "ArrowUp"],
  release: ["KeyS", "ArrowDown"],
};
export type Control = keyof typeof bindings;
export class FlightControls {
  private keys = new Set<string>();
  private touches = new Map<number, Control>();
  press = (id: number, action: Control) => {
    this.touches.set(id, action);
  };
  release = (id: number) => {
    this.touches.delete(id);
  };
  clear = () => {
    this.keys.clear();
    this.touches.clear();
  };
  read(): FlightInput {
    const active = (c: Control) =>
      Number(
        bindings[c].some((k) => this.keys.has(k)) ||
          [...this.touches.values()].includes(c),
      );
    return {
      steer: (active("right") - active("left")) as Axis,
      line: (active("pull") - active("release")) as Axis,
    };
  }
  listen() {
    const all = Object.values(bindings).flat();
    const down = (e: KeyboardEvent) => {
      if (all.includes(e.code) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        this.keys.add(e.code);
      }
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", this.clear);
    return () => {
      this.clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", this.clear);
    };
  }
}
