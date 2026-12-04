"use client";
import { useEffect, useRef, type RefObject } from "react";
import { background, kite, opening, tintSky, winds } from "../game/art";
import {
  defaultLocation,
  type CityId,
  type Location,
  type ShopItem,
  type Sky,
} from "../game/catalog";

export type Surface = RefObject<HTMLCanvasElement | null>;
export type Scene = "title" | "cities" | "areas" | "mode" | "shop" | "result";
const paintings = new Map<string, Promise<HTMLImageElement>>();
export function imageAsset(name: string) {
  let pending = paintings.get(name);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => {
        void image.decode().then(
          () => resolve(image),
          () => {
            paintings.delete(name);
            reject(new Error(name));
          },
        );
      };
      image.onerror = () => {
        paintings.delete(name);
        reject(new Error(name));
      };
      image.src = "/" + name + ".webp";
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
  progress = 1,
) {
  const iw = img.naturalWidth,
    ih = img.naturalHeight,
    portrait = iw < ih;
  const zoom = city ? 1 + progress * (portrait ? 1.25 : 1.05) : 1;
  const sw = iw / zoom,
    sh = ih / zoom;
  const x = city === "ahmedabad" ? 0.24 : 0.75,
    y = city === "ahmedabad" ? 0.68 : portrait ? 0.4 : 0.37;
  const sx = Math.max(0, Math.min(iw - sw, iw * x - sw / 2)),
    sy = Math.max(0, Math.min(ih - sh, ih * y - sh / 2));
  c.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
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
  scene: Scene;
  location: Location;
  city: CityId | null;
  item: ShopItem;
  sky: Sky;
}
export function ScenePainter({
  onReady,
  surface,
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
  useEffect(() => {
    const canvas = surface.current!;
    let view = scaleCanvas(canvas),
      cache = backdrop(view.w, view.h, view.dpr, location),
      picture: HTMLImageElement | undefined,
      live = true,
      frame = 0;
    const map = scene === "cities" || scene === "areas";
    let key = "",
      zoomStarted = 0;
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
      if (!picture) {
        cache = backdrop(w, h, dpr, location, true, map ? "sunset" : sky);
        return;
      }
      cache.width = Math.round(w * dpr);
      cache.height = Math.round(h * dpr);
      const ctx = cache.getContext("2d")!;
      ctx.scale(dpr, dpr);
      if (map) drawMap(ctx, picture, w, h, scene === "areas" ? city : null);
      else roofPaint(ctx, picture, w, h, location, sky);
      shade(ctx, w, h, map);
    }
    function paint(ms: number) {
      const { c, w, h } = view,
        t = ms / 1000;
      if (picture && zoomStarted && ms < zoomStarted + 360) {
        const progress = Math.max(0, (ms - zoomStarted) / 360);
        drawMap(c, picture, w, h, city, 1 - (1 - progress) ** 3);
        shade(c, w, h, true);
        return;
      }
      c.drawImage(cache, 0, 0, w, h);
      if (map) return;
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
      if (!map || (zoomStarted && ms < zoomStarted + 360))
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
      void imageAsset(name)
        .then((image) => {
          if (!live || key !== name) return;
          picture = image;
          cachePainting();
          zoomStarted =
            scene === "areas" &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
              ? performance.now()
              : 0;
          cancelAnimationFrame(frame);
          draw(performance.now());
          onReady();
        })
        .catch(() => {
          if (live && key === name) onReady();
        });
    }
    const observer = new ResizeObserver(() => {
      view = scaleCanvas(canvas);
      cachePainting();
      load();
      paint(performance.now());
    });
    observer.observe(canvas);
    load();
    draw(performance.now());
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", pointer);
      canvas.removeEventListener("pointerleave", release);
      canvas.removeEventListener("pointerup", release);
    };
  }, [surface, scene, location, city, sky, onReady]);
  return null;
}
