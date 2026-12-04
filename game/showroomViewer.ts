import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { makeModel, disposeModel, type ModelSelection } from "./showroomModels";

export function createViewer(
  canvas: HTMLCanvasElement,
  onAvailable: (available: boolean) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xfff3db, 0xffc6a5, 1.75));
  const sun = new T.DirectionalLight(0xffedcd, 2.1);
  sun.position.set(-3, 5, 4);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xb6dfff, 1.45);
  rim.position.set(3, 2, -4);
  scene.add(rim);

  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 30);
  camera.position.set(2.1, 0.9, 6);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.minPolarAngle = Math.PI * 0.13;
  controls.maxPolarAngle = Math.PI * 0.87;
  controls.saveState();
  let model: T.Group | undefined;
  let category = "";
  let span = 1.5;
  let lost = false;
  function render() {
    if (!lost && model) renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.top = span * Math.max(1, 1 / aspect);
    camera.bottom = -camera.top;
    camera.right = span * Math.max(1, aspect);
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    render();
  }
  function show(selection: ModelSelection) {
    const next = makeModel(selection);
    const bounds = new T.Box3().setFromObject(next);
    next.position.sub(bounds.getCenter(new T.Vector3()));
    const extent = bounds.getSize(new T.Vector3());
    span = 0.58 * Math.max(extent.y, Math.hypot(extent.x, extent.z));
    if (model) {
      scene.remove(model);
      disposeModel(model);
    }
    model = next;
    scene.add(model);
    const kind = typeof selection === "string" ? "avatar" : selection.kind;
    if (kind !== category) controls.reset();
    category = kind;
    resize();
  }
  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const step = Math.PI / 12;
    switch (e.key) {
      case "ArrowLeft":
        controls.rotateLeft(step);
        break;
      case "ArrowRight":
        controls.rotateLeft(-step);
        break;
      case "ArrowUp":
        controls.rotateUp(step);
        break;
      case "ArrowDown":
        controls.rotateUp(-step);
        break;
      case "Home":
        controls.reset();
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  }
  function lose(e: Event) {
    e.preventDefault();
    lost = true;
    onAvailable(false);
  }
  function restore() {
    lost = false;
    resize();
    onAvailable(true);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  controls.addEventListener("change", render);
  canvas.addEventListener("keydown", key);
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);
  return {
    show,
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("keydown", key);
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", restore);
      controls.removeEventListener("change", render);
      controls.dispose();
      if (model) disposeModel(model);
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
