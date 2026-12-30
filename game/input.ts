import type { Axis, FlightInput } from "./rules";
export const bindings = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  pull: ["KeyW", "ArrowUp"],
  release: ["KeyS", "ArrowDown"],
};
export type Control = keyof typeof bindings;
export class FlightControls {
  constructor(private readonly onChange?: (value: FlightInput) => void) {}
  private keys = new Set<string>();
  private touches = new Map<number, Control>();
  press = (id: number, action: Control) => {
    this.touches.set(id, action);
    this.onChange?.(this.read());
  };
  release = (id: number) => {
    if (this.touches.delete(id)) this.onChange?.(this.read());
  };
  clear = () => {
    this.keys.clear();
    this.touches.clear();
    this.onChange?.(this.read());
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
        if (!this.keys.has(e.code)) {
          this.keys.add(e.code);
          this.onChange?.(this.read());
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (this.keys.delete(e.code)) this.onChange?.(this.read());
    };
    const visibility = () => {
      if (document.hidden) this.clear();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", this.clear);
    return () => {
      this.clear();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", this.clear);
    };
  }
}
