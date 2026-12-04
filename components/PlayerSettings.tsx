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
import { profiles, shop, type Profile } from "../game/profile";
import { displayItem, loadRoof, roofPaint, scaleCanvas } from "./Canvas";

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

function ArtPreview({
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
  profile,
  location,
  mute,
}: {
  profile: Profile;
  location: Location;
  mute: () => void;
}) {
  const [category, setCategory] = useState<Category>("Avatar");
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
                  profile.owned.includes(item.id),
              )
              .map((item) => ({ item }));
  const selected = looks.find((look) => {
    if ("outfit" in look) return profile.outfit === look.outfit;
    if ("sky" in look) return profile.sky === look.sky;
    return profile.loadout[look.item.kind] === look.item.id;
  });
  function equip(look: Look) {
    if ("outfit" in look)
      profiles.update((p) => ({ ...p, outfit: look.outfit }));
    else if ("sky" in look) profiles.update((p) => ({ ...p, sky: look.sky }));
    else shop.equip(look.item.id);
  }
  return (
    <div className="showroom" data-category={category}>
      <ArtPreview
        look={{ sky: profile.sky }}
        location={location}
        className="showroom-scenery"
        label={category === "Sky" ? skies[profile.sky] : undefined}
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
            className="showroom-stage"
            aria-label={category + " preview"}
          >
            {!("sky" in selected) && (
              <ArtPreview
                look={selected}
                location={location}
                className="showroom-model"
                label={lookName(selected)}
              />
            )}
            <h3>{lookName(selected)}</h3>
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
