import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Rotate3d } from "lucide-react";
import type { ModelSelection } from "../game/showroomModels";
import type { createViewer } from "../game/showroomViewer";

export function Turntable({
  selection,
  name,
  children,
}: {
  selection: ModelSelection;
  name: string;
  children: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null);
  const latest = useRef(selection);
  const [available, setAvailable] = useState(false);
  const hint = useId();
  useEffect(() => {
    latest.current = selection;
    viewer.current?.show(selection);
  }, [selection]);
  useEffect(() => {
    let active = true;
    void import("../game/showroomViewer")
      .then(({ createViewer }) => {
        if (!active || !canvas.current) return;
        viewer.current = createViewer(canvas.current, setAvailable);
        viewer.current.show(latest.current);
        setAvailable(true);
      })
      .catch(() => {
        if (!active) return;
        viewer.current?.dispose();
        viewer.current = null;
        setAvailable(false);
      });
    return () => {
      active = false;
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);
  return (
    <div
      className="showroom-model turntable"
      role="group"
      aria-label={name + " preview controls"}
    >
      {!available && children}
      <canvas
        ref={canvas}
        className="turntable-canvas"
        role="img"
        aria-label={name}
        aria-describedby={available ? hint : undefined}
        aria-hidden={!available}
        tabIndex={available ? 0 : -1}
      />
      {available && (
        <span id={hint} className="turntable-hint">
          <Rotate3d aria-hidden="true" /> Drag to rotate
          <span className="rotation-keys">
            . Use arrow keys to rotate or Home to reset.
          </span>
        </span>
      )}
    </div>
  );
}
