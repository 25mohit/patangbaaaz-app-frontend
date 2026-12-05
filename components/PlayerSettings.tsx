import { useSectionVisit } from "./useSectionVisit";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  CloudSun,
  Diamond,
  Cylinder,
  UserRound,
  Volume2,
  VolumeX,
} from "lucide-react";
import { background, pilot, tintSky } from "../game/art";
import {
  items,
  outfits,
  skies,
  type Location,
  type Outfit,
  type ShopItem,
  type Sky,
} from "../game/catalog";
import { profiles, type Profile } from "../game/profile";
import { displayItem, loadRoof, roofPaint, scaleCanvas } from "./Canvas";
import { Turntable } from "./Turntable";

const categories = [
  { name: "Avatar", icon: UserRound },
  { name: "Patang", icon: Diamond },
  { name: "Manjha", icon: Cylinder },
  { name: "Sky", icon: CloudSun },
  { name: "Sound", icon: Volume2 },
] as const;
type Category = (typeof categories)[number]["name"];
type Look = { outfit: Outfit } | { item: ShopItem } | { sky: Sky };

function lookName(look: Look) {
  if ("outfit" in look) return outfits[look.outfit];
  if ("sky" in look) return skies[look.sky];
  return look.item.name;
}

export function ArtPreview({
  look,
  location,
  className,
  label,
}: {
  look: Look;
  location: Location;
  className: string;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const outfit = "outfit" in look ? look.outfit : undefined;
  const item = "item" in look ? look.item : undefined;
  const sky = "sky" in look ? look.sky : undefined;
  useEffect(() => {
    const el = ref.current!;
    let image: HTMLImageElement | undefined;
    let live = true;
    function draw() {
      const { c, w, h } = scaleCanvas(el);
      const size = Math.min(w, h);
      if (sky) {
        if (image) roofPaint(c, image, w, h, location, sky);
        else {
          background(c, w, h, location, false);
          tintSky(c, w, h, sky);
        }
      } else if (outfit) {
        const scale = size / 52;
        pilot(
          c,
          w / 2 + 11 * scale,
          h / 2 - 4 * scale,
          scale,
          false,
          0,
          outfit,
        );
      } else if (item) {
        displayItem(
          c,
          w / 2,
          h * (item.kind === "kite" ? 0.4 : 0.5),
          size * (item.kind === "kite" ? 0.3 : 0.36),
          0,
          item,
        );
      }
    }
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    if (sky)
      void loadRoof(location.city)
        .then((picture) => {
          if (!live) return;
          image = picture;
          draw();
        })
        .catch(() => {});
    draw();
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [sky, outfit, item, location]);
  return (
    <canvas
      ref={ref}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

function SoundControls({
  profile,
  mute,
}: {
  profile: Profile;
  mute: () => void;
}) {
  return (
    <section className="showroom-sound" aria-label="Sound settings">
      <h3>Sound</h3>
      <button className="outline" onClick={mute}>
        {profile.settings.muted ? <VolumeX /> : <Volume2 />}
        {profile.settings.muted ? "Unmute sound" : "Mute sound"}
      </button>
      {(["music", "effects"] as const).map((key) => (
        <label className="slider" key={key}>
          <span>
            {key === "music" ? "Music" : "Effects"} volume{" "}
            <b>{Math.round(profile.settings[key] * 100)}%</b>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(profile.settings[key] * 100)}
            onChange={(e) => {
              const volume = Number(e.target.value) / 100;
              profiles.update((p) => ({
                ...p,
                settings: { ...p.settings, [key]: volume },
              }));
            }}
          />
        </label>
      ))}
    </section>
  );
}

export function PlayerSettings({
  equipItem,
  guest,
  profile,
  location,
  mute,
}: {
  profile: Profile;
  location: Location;
  equipItem: (id: string) => void;
  guest: boolean;
  mute: () => void;
}) {
  const [category, setCategory] = useState<Category>("Avatar");
  useSectionVisit("settings-" + category);
  const [previews, setPreviews] = useState<Partial<Record<Category, Look>>>({});
  const showroom = useRef<HTMLDivElement>(null);
  const previewStage = useRef<HTMLElement>(null);
  useEffect(() => {
    const room = showroom.current;
    const stage = previewStage.current;
    if (category !== "Sky" || !room || !stage) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const follow = (e: PointerEvent) => {
      if (!e.isPrimary || reducedMotion.matches) return;
      const { left, top, width, height } = stage.getBoundingClientRect();
      if (!width || !height) return;
      const axis = (fraction: number) =>
        Math.max(-1, Math.min(1, 2 * fraction - 1));
      room.style.setProperty(
        "--sky-x",
        String(axis((e.clientX - left) / width)),
      );
      room.style.setProperty(
        "--sky-y",
        String(axis((e.clientY - top) / height)),
      );
    };
    const center = () => {
      room.style.removeProperty("--sky-x");
      room.style.removeProperty("--sky-y");
    };
    function release(e: PointerEvent) {
      if (e.pointerType !== "mouse") center();
    }

    stage.addEventListener("pointermove", follow);
    stage.addEventListener("pointerleave", center);
    stage.addEventListener("pointercancel", center);
    stage.addEventListener("pointerup", release);
    window.addEventListener("blur", center);
    reducedMotion.addEventListener("change", center);
    return () => {
      stage.removeEventListener("pointermove", follow);
      stage.removeEventListener("pointerleave", center);
      stage.removeEventListener("pointercancel", center);
      stage.removeEventListener("pointerup", release);
      window.removeEventListener("blur", center);
      reducedMotion.removeEventListener("change", center);
      center();
    };
  }, [category]);
  const looks: Look[] =
    category === "Avatar"
      ? (Object.keys(outfits) as Outfit[]).map((outfit) => ({ outfit }))
      : category === "Sky"
        ? (Object.keys(skies) as Sky[]).map((sky) => ({ sky }))
        : category === "Sound"
          ? []
          : items
              .filter(
                (item) =>
                  item.kind === (category === "Patang" ? "kite" : "reel") &&
                  (guest || profile.owned.includes(item.id)),
              )
              .map((item) => ({ item }));
  const preview = guest ? previews[category] : undefined;
  const selected = looks.find((look) => {
    if (preview) return lookName(preview) === lookName(look);
    if ("outfit" in look) return profile.outfit === look.outfit;
    if ("sky" in look) return profile.sky === look.sky;
    return profile.loadout[look.item.kind] === look.item.id;
  });
  const sky =
    guest && previews.Sky && "sky" in previews.Sky
      ? previews.Sky.sky
      : profile.sky;
  function equip(look: Look) {
    if (guest) {
      setPreviews((current) => ({ ...current, [category]: look }));
      return;
    }
    if ("outfit" in look)
      profiles.update((p) => ({ ...p, outfit: look.outfit }));
    else if ("sky" in look) profiles.update((p) => ({ ...p, sky: look.sky }));
    else equipItem(look.item.id);
  }
  return (
    <div ref={showroom} className="showroom" data-category={category}>
      <ArtPreview
        look={{ sky }}
        location={location}
        className="showroom-scenery"
        label={category === "Sky" ? skies[sky] : undefined}
      />
      <nav aria-label="Settings categories" className="showroom-nav">
        {categories.map(({ name, icon: Icon }) => (
          <button
            type="button"
            key={name}
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
          >
            <Icon aria-hidden="true" />
            <span>{name}</span>
            <ChevronRight className="category-arrow" aria-hidden="true" />
          </button>
        ))}
      </nav>
      {selected && (
        <>
          <section
            ref={previewStage}
            className="showroom-stage"
            aria-label={category + " preview"}
          >
            {!("sky" in selected) && (
              <Turntable
                selection={
                  "outfit" in selected ? selected.outfit : selected.item
                }
                name={lookName(selected)}
              >
                <ArtPreview
                  look={selected}
                  location={location}
                  className="turntable-fallback"
                  label={lookName(selected)}
                />
              </Turntable>
            )}
            <h3>{lookName(selected)}</h3>
            {guest && (
              <Link
                className="outline preview-login"
                href="/login?open=settings"
              >
                Log in to customize
              </Link>
            )}
          </section>
          <div
            className="showroom-tray"
            role="group"
            aria-label={category + " choices"}
            key={category}
          >
            {looks.map((look) => (
              <button
                type="button"
                key={lookName(look)}
                aria-pressed={look === selected}
                onClick={() => equip(look)}
              >
                <ArtPreview
                  look={look}
                  location={location}
                  className="look-thumbnail"
                />
                <span>{lookName(look)}</span>
                {look === selected && (
                  <Check className="look-check" aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        </>
      )}
      {category === "Sound" && <SoundControls profile={profile} mute={mute} />}
    </div>
  );
}
