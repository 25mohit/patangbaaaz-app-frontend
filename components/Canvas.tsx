"use client";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { withAssetTimeout } from "../game/assets";
import { background, kite, opening, tintSky, winds } from "../game/art";
import {
  cities,
  defaultLocation,
  type CityId,
  type Location,
  type ShopItem,
  type Sky,
} from "../game/catalog";

export type Surface = RefObject<HTMLCanvasElement | null>;
export type Scene =
  | "clubhouse"
  | "title"
  | "cities"
  | "areas"
  | "mode"
  | "shop"
  | "result";
const paintings = new Map<string, Promise<HTMLImageElement>>();
export function imageAsset(name: string) {
  let pending = paintings.get(name);
  if (!pending) {
    const load = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      const fail = () => reject(new Error(name));
      image.onload = () => {
        void image.decode().then(() => resolve(image), fail);
      };
      image.onerror = fail;
      image.src = "/" + name + ".webp";
    });
    // Only the first outcome can evict this request. A late error from a
    // timed-out image must not remove a newer retry from the cache.
    pending = withAssetTimeout(load).catch((error) => {
      paintings.delete(name);
      throw error;
    });
    paintings.set(name, pending);
  }
  return pending;
}
export function scaleCanvas(canvas: HTMLCanvasElement) {
  const w = Math.max(1, canvas.clientWidth),
    h = Math.max(1, canvas.clientHeight),
    dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const c = canvas.getContext("2d")!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { c, w, h, dpr };
}
export function backdrop(
  w: number,
  h: number,
  dpr: number,
  loc = defaultLocation,
  home = true,
  sky: Sky = "sunset",
) {
  const buffer = document.createElement("canvas");
  buffer.width = Math.max(1, Math.round(w * dpr));
  buffer.height = Math.max(1, Math.round(h * dpr));
  const c = buffer.getContext("2d")!;
  c.scale(dpr, dpr);
  background(c, w, h, loc, home);
  tintSky(c, w, h, sky);
  return buffer;
}
function cover(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  focus: number,
) {
  const factor = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const width = img.naturalWidth * factor,
    height = img.naturalHeight * factor;
  c.drawImage(img, (w - width) * focus, (h - height) * 0.53, width, height);
}
export function loadRoof(city: CityId) {
  return imageAsset(city + "-sunset");
}
export function roofPaint(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  loc: Location,
  sky: Sky,
) {
  cover(c, img, w, h, loc.city === "ahmedabad" ? 0.68 : 0.53);
  tintSky(c, w, h, sky);
}
function drawMap(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  city: CityId | null,
) {
  const iw = img.naturalWidth,
    ih = img.naturalHeight,
    portrait = iw < ih;
  c.imageSmoothingQuality = "high";
  const zoom = city ? (portrait ? 2.25 : 2.05) : 1;
  const sw = iw / zoom,
    sh = ih / zoom;
  const x = city === "ahmedabad" ? 0.24 : 0.75,
    y = city === "ahmedabad" ? 0.68 : portrait ? 0.4 : 0.37;
  const sx = Math.max(0, Math.min(iw - sw, iw * x - sw / 2)),
    sy = Math.max(0, Math.min(ih - sh, ih * y - sh / 2));
  c.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}
function pinOrigin(pin: Element, bounds: DOMRect) {
  const target = (
    pin.querySelector(".pin-target") ?? pin
  ).getBoundingClientRect();
  return {
    x: (target.left + target.width / 2 - bounds.left) / bounds.width,
    y: (target.top + target.height / 2 - bounds.top) / bounds.height,
  };
}

// Capture the visible crop before the draggable atlas changes size.
export function captureCityMap(
  canvas: HTMLCanvasElement | null,
  city: CityId,
  pin?: HTMLButtonElement,
) {
  const stage = canvas?.parentElement;
  if (!stage || !canvas) return null;
  const map = canvas.getBoundingClientRect();
  const viewport = stage.getBoundingClientRect();
  if (!map.width || !map.height || !viewport.width || !viewport.height)
    return null;
  const scaleX = canvas.width / map.width;
  const scaleY = canvas.height / map.height;
  const image = document.createElement("canvas");
  image.width = Math.round(viewport.width * scaleX);
  image.height = Math.round(viewport.height * scaleY);
  image
    .getContext("2d")!
    .drawImage(
      canvas,
      (viewport.left - map.left) * scaleX,
      (viewport.top - map.top) * scaleY,
      viewport.width * scaleX,
      viewport.height * scaleY,
      0,
      0,
      image.width,
      image.height,
    );
  return { image, city, origin: pin ? pinOrigin(pin, viewport) : null };
}

function paintCityReveal(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  regional: HTMLCanvasElement,
  rooftops: HTMLCanvasElement,
  origin: { x: number; y: number },
  rooftopBounds: { x: number; y: number; width: number; height: number },
  progress: number,
) {
  const x = origin.x * w,
    y = origin.y * h;
  const eased = progress * progress * (3 - 2 * progress);
  const zoom = 1 + 0.12 * eased;
  c.drawImage(regional, x * (1 - zoom), y * (1 - zoom), w * zoom, h * zoom);
  if (progress > 0) {
    const reach = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    const feather = reach * 0.23;
    const edge = (reach + feather) * eased;
    const mask = c.createRadialGradient(
      x,
      y,
      Math.max(0, edge - feather),
      x,
      y,
      edge,
    );
    mask.addColorStop(0, "black");
    mask.addColorStop(1, "transparent");
    c.save();
    c.globalCompositeOperation = "destination-out";
    c.fillStyle = mask;
    const { x: left, y: top, width, height } = rooftopBounds;
    c.fillRect(left, top, width, height);
    c.globalCompositeOperation = "destination-over";
    c.drawImage(rooftops, left, top, width, height);
    c.restore();
  }
}

function shade(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  map: boolean,
) {
  const side = c.createLinearGradient(
    0,
    0,
    map ? w * 0.7 : w * 0.64,
    map ? h * 0.45 : 0,
  );
  side.addColorStop(0, map ? "rgba(17,38,41,.69)" : "rgba(16,25,40,.52)");
  side.addColorStop(1, "rgba(16,25,40,0)");
  c.fillStyle = side;
  c.fillRect(0, 0, w, h);
  const lower = c.createLinearGradient(0, h * 0.68, 0, h);
  lower.addColorStop(0, "rgba(17,27,40,0)");
  lower.addColorStop(1, "rgba(17,27,40,.78)");
  c.fillStyle = lower;
  c.fillRect(0, 0, w, h);
  const top = c.createLinearGradient(0, 0, 0, h * 0.16);
  top.addColorStop(0, "rgba(16,26,40,.48)");
  top.addColorStop(1, "rgba(16,26,40,0)");
  c.fillStyle = top;
  c.fillRect(0, 0, w, h);
}
export function displayItem(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  t: number,
  item: ShopItem,
) {
  if (item.kind === "kite") {
    kite(
      c,
      x,
      y + Math.sin(t) * 4,
      size,
      0.22 + Math.sin(t * 0.6) * 0.04,
      item.colors,
      t,
    );
    return;
  }
  c.save();
  c.translate(x, y + Math.sin(t) * 3);
  c.rotate(-0.32);
  c.scale(size / 46, size / 46);
  const [thread, shine] = item.colors;
  c.fillStyle = "#b4824e";
  c.fillRect(-52, -4, 104, 8);
  c.fillStyle = "#e5b576";
  c.fillRect(-34, -30, 6, 60);
  c.fillRect(27, -30, 6, 60);
  c.fillStyle = thread;
  c.fillRect(-28, -24, 55, 48);
  c.strokeStyle = shine;
  c.lineWidth = 1.5;
  for (let i = -22; i < 24; i += 3) {
    c.beginPath();
    c.moveTo(-28, i + 1);
    c.lineTo(27, i - 1);
    c.stroke();
  }
  c.restore();
}
interface SceneProps {
  onReady: () => void;
  surface: Surface;
  cityDepartureRef: RefObject<ReturnType<typeof captureCityMap>>;
  scene: Scene;
  location: Location;
  city: CityId | null;
  item: ShopItem;
  sky: Sky;
}
export function ScenePainter({
  onReady,
  surface,
  cityDepartureRef,
  scene,
  location,
  city,
  item,
  sky,
}: SceneProps) {
  const palette = useRef(item);
  useEffect(() => {
    palette.current = item;
  }, [item]);
  useLayoutEffect(() => {
    const canvas = surface.current!;
    const closing = scene === "cities";
    if (scene !== "areas" && !closing) cityDepartureRef.current = null;
    let departure = cityDepartureRef.current;
    if (departure) canvas.setAttribute("data-atlas-entering", "");
    let view = scaleCanvas(canvas),
      cache = document.createElement("canvas"),
      picture: HTMLImageElement | undefined,
      cityMap: HTMLImageElement | undefined,
      live = true,
      frame = 0;
    function transitionLayout() {
      if (!closing || !departure) {
        return {
          origin: departure?.origin,
          bounds: { x: 0, y: 0, width: view.w, height: view.h },
        };
      }
      // On the city screen the draggable canvas extends beyond the viewport.
      const stage = canvas.parentElement!;
      const rect = canvas.getBoundingClientRect();
      const viewport = stage.getBoundingClientRect();
      const pin = stage.querySelector(`[data-city="${departure.city}"]`);
      return {
        origin: pin && pinOrigin(pin, rect),
        bounds: {
          x: viewport.left - rect.left,
          y: viewport.top - rect.top,
          width: viewport.width,
          height: viewport.height,
        },
      };
    }
    let layout = transitionLayout();
    const map = scene === "cities" || scene === "areas";
    let key = "";
    let revealStart: number | null = null;
    const revealDuration = 620;
    if (!departure) cachePainting();
    const aim = { x: 0, y: 0 },
      target = { x: 0, y: 0 };
    function pointer(e: PointerEvent) {
      const box = canvas.getBoundingClientRect();
      target.x = (2 * (e.clientX - box.left)) / box.width - 1;
      target.y = (2 * (e.clientY - box.top)) / box.height - 1;
    }
    function release() {
      target.x = 0;
      target.y = 0;
    }
    if (scene === "title") {
      canvas.addEventListener("pointermove", pointer);
      canvas.addEventListener("pointerleave", release);
      canvas.addEventListener("pointerup", release);
    }

    function cachePainting() {
      const { w, h, dpr } = view;
      if (!picture && !cityMap) {
        cache = backdrop(w, h, dpr, location, true, map ? "sunset" : sky);
        return;
      }
      cache.width = Math.round(w * dpr);
      cache.height = Math.round(h * dpr);
      const ctx = cache.getContext("2d")!;
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingQuality = "high";
      if (cityMap) cover(ctx, cityMap, w, h, 0.5);
      else if (map && picture)
        drawMap(ctx, picture, w, h, scene === "areas" ? city : null);
      else if (picture) roofPaint(ctx, picture, w, h, location, sky);
      shade(ctx, w, h, map);
    }
    function paint(ms: number) {
      const { c, w, h } = view,
        t = ms / 1000;
      if (departure) {
        const progress =
          revealStart === null
            ? 0
            : Math.min(1, Math.max(0, (ms - revealStart) / revealDuration));
        if (progress < 1) {
          if (revealStart === null || !layout.origin) {
            const { x, y, width, height } = layout.bounds;
            c.drawImage(departure.image, x, y, width, height);
          } else {
            paintCityReveal(
              c,
              w,
              h,
              closing ? cache : departure.image,
              closing ? departure.image : cache,
              layout.origin,
              layout.bounds,
              closing ? 1 - progress : progress,
            );
          }
          if (progress >= 0.6) canvas.removeAttribute("data-atlas-entering");
          return;
        }
        departure = cityDepartureRef.current = null;
        canvas.removeAttribute("data-atlas-entering");
      }
      c.drawImage(cache, 0, 0, w, h);
      if (map || scene === "clubhouse") return;
      winds(c, w, h, t, 0.6);
      if (scene === "shop") {
        const small = w < 680;
        displayItem(
          c,
          w * (small ? 0.72 : 0.7),
          h * (small ? 0.29 : 0.46),
          Math.min(w * (small ? 0.135 : 0.12), h * 0.2),
          t,
          palette.current,
        );
      } else {
        aim.x += (target.x - aim.x) * 0.045;
        aim.y += (target.y - aim.y) * 0.045;
        opening(c, w, h, t, palette.current.colors, aim);
      }
    }
    function draw(ms: number) {
      paint(ms);
      if (
        (!map && scene !== "clubhouse") ||
        (departure && revealStart !== null)
      )
        frame = requestAnimationFrame(draw);
    }
    function load() {
      const name = map
        ? view.w / view.h < 0.87
          ? "flight-atlas-portrait"
          : "flight-atlas"
        : location.city + "-sunset";
      if (key === name) return;
      key = name;
      const detail =
        scene === "areas" && city ? imageAsset(city + "-atlas") : null;
      void Promise.all([
        imageAsset(name).catch(() => undefined),
        detail?.catch(() => undefined),
      ]).then(([image, detailImage]) => {
        if (!live || key !== name) return;
        picture = image;
        cityMap = detailImage;
        cachePainting();
        if (
          departure &&
          matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          departure = cityDepartureRef.current = null;
          canvas.removeAttribute("data-atlas-entering");
        }
        if (departure && revealStart === null) revealStart = performance.now();
        cancelAnimationFrame(frame);
        draw(performance.now());
        onReady();
      });
    }
    const observer = new ResizeObserver(() => {
      if (
        view.w === canvas.clientWidth &&
        view.h === canvas.clientHeight &&
        view.dpr === (window.devicePixelRatio || 1)
      )
        return;
      view = scaleCanvas(canvas);
      layout = transitionLayout();
      if (!departure || revealStart !== null) cachePainting();
      load();
      paint(performance.now());
    });
    observer.observe(canvas);
    if (scene === "cities") {
      for (const id of Object.keys(cities))
        void imageAsset(id + "-atlas").catch(() => {});
    }
    load();
    draw(performance.now());
    return () => {
      live = false;
      canvas.removeAttribute("data-atlas-entering");
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", pointer);
      canvas.removeEventListener("pointerleave", release);
      canvas.removeEventListener("pointerup", release);
    };
  }, [surface, scene, location, city, sky, onReady, cityDepartureRef]);
  return null;
}
