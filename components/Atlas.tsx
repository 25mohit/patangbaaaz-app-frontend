import {
  ArrowRight,
  Compass,
  Coins,
  Feather,
  Flag,
  LockKeyhole,
  Swords,
  Users,
} from "lucide-react";
import {
  areaId,
  areaName,
  cities,
  modes,
  type CityId,
  type Mode,
} from "../game/catalog";
import { guestRooftop } from "../game/access";
import { useRef, type CSSProperties, type PointerEvent } from "react";
export type MapPan = { x: number; y: number };
// Percentage of the viewport available for dragging in each direction.
export const mapMargin = 6;
const rooftops = [
  [22, 54, 22, 39],
  [39, 72, 69, 35],
  [49, 43, 46, 53],
  [65, 64, 23, 71],
  [80, 47, 74, 72],
];
import { duelPrizes, type Level } from "../game/rewards";
interface Props {
  level: Level;
  selectLevel: (level: Level) => void;
  guest: boolean;
  pan: MapPan;
  onPan: (pan: MapPan) => void;
  city: CityId | null;
  area: string;
  mode: Mode;
  selectCity: (c: CityId, pin: HTMLButtonElement) => void;
  selectArea: (a: string) => void;
  selectMode: (m: Mode) => void;
  launch: () => void;
}
export function Atlas({
  level,
  selectLevel,
  guest,
  pan,
  onPan,
  city,
  area,
  mode,
  selectCity,
  selectArea,
  selectMode,
  launch,
}: Props) {
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    origin: MapPan;
  } | null>(null);
  const moved = useRef(false);
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (city || !e.isPrimary || e.button !== 0) return;
    moved.current = false;
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origin: pan,
    };
    const target = (e.target as Element).closest("button") ?? e.currentTarget;
    target.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (!active || active.id !== e.pointerId) return;
    const dx = e.clientX - active.startX,
      dy = e.clientY - active.startY;
    if (!moved.current && Math.hypot(dx, dy) < 5) return;
    moved.current = true;
    const bound = (v: number) => Math.max(-mapMargin, Math.min(mapMargin, v));
    onPan({
      x: bound(active.origin.x + (100 * dx) / e.currentTarget.clientWidth),
      y: bound(active.origin.y + (100 * dy) / e.currentTarget.clientHeight),
    });
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }
  const modeScreen = !!city && !!area;
  const title = !city
    ? "Choose a city"
    : !area
      ? "Choose a rooftop"
      : "Choose your flight";
  const pins = !city
    ? (Object.keys(cities) as CityId[]).map((id, i) => ({
        cityId: id,
        name: cities[id].name,
        caption: cities[id].region,
        point: i ? [74, 38, 80, 38] : [25, 67, 23, 65],
        pick: (pin: HTMLButtonElement) => selectCity(id, pin),
      }))
    : cities[city].areas.map((name, i) => ({
        cityId: undefined,
        name,
        caption: "",
        point: rooftops[i],
        pick: () => selectArea(areaId(name)),
      }));
  return (
    <section
      className={"atlas-screen " + (modeScreen ? "mode-screen" : "")}
      aria-label={title}
    >
      <header className="screen-heading">
        <div className="overline">
          <Compass /> {city ? cities[city].name : "Flight atlas"}
          {modeScreen && " / " + areaName({ city, area })}
        </div>
        <h1>{title}</h1>
      </header>
      {modeScreen ? (
        <div className="mode-picker">
          {(Object.keys(modes) as Mode[]).map((m, i) => {
            const Icon = [Feather, Swords, Users][i];
            return (
              <button
                key={m}
                aria-pressed={mode === m}
                className="mode-option"
                onClick={() => selectMode(m)}
              >
                <Icon />
                <span>
                  {modes[m].name}
                  {guest && m === "preview" && (
                    <LockKeyhole
                      className="locked-mode"
                      aria-label="Account required"
                    />
                  )}
                  <small>{modes[m].tag}</small>
                </span>
                <i />
              </button>
            );
          })}
          {mode === "duel" && (
            <fieldset className="duel-levels">
              <legend>Bot difficulty</legend>
              {(Object.keys(duelPrizes) as Level[]).map((l) => (
                <button
                  key={l}
                  aria-pressed={level === l}
                  onClick={() => selectLevel(l)}
                >
                  {l}{" "}
                  <small>
                    +{duelPrizes[l]} <Coins role="img" aria-label="coins" />
                  </small>
                </button>
              ))}
            </fieldset>
          )}
          <button className="gold-button" onClick={launch}>
            {mode === "preview" ? "Open local preview" : "Launch flight"}
            <ArrowRight />
          </button>
        </div>
      ) : (
        <>
          <div
            className={city ? "roof-map" : "city-map"}
            onPointerDown={begin}
            onPointerMove={move}
            onLostPointerCapture={end}
            onPointerUp={end}
            onPointerCancel={end}
            onClickCapture={(e) => {
              if (!city && moved.current && e.detail > 0) e.stopPropagation();
            }}
          >
            <div className="map-pins">
              {pins.map(({ cityId, name, caption, point, pick }) => (
                <button
                  key={name}
                  data-city={cityId}
                  aria-label={caption ? name + ", " + caption : name}
                  title={
                    guest && city && areaId(name) !== guestRooftop(city)
                      ? "Log in to unlock " + name
                      : undefined
                  }
                  className={"atlas-pin " + (city ? "roof-pin" : "city-pin")}
                  style={
                    {
                      "--x": point[0] + "%",
                      "--y": point[1] + "%",
                      "--mx": point[2] + "%",
                      "--my": point[3] + "%",
                    } as CSSProperties
                  }
                  onClick={(event) => pick(event.currentTarget)}
                >
                  <span className="pin-target">
                    <Flag size={15} />
                  </span>
                  <span className="pin-label">
                    {caption && <small>{caption}</small>}
                    {name}
                    {guest && city && areaId(name) !== guestRooftop(city) && (
                      <LockKeyhole aria-hidden="true" />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="atlas-legend">
            <Flag size={15} />
            {city
              ? "Select a rooftop to launch from"
              : "Drag the map · Select a city"}
          </div>
        </>
      )}
    </section>
  );
}
