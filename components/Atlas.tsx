import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Feather,
  Flag,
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
import type { CSSProperties } from "react";
const rooftops = [
  [22, 54, 22, 39],
  [39, 72, 69, 35],
  [49, 43, 46, 53],
  [65, 64, 23, 71],
  [80, 47, 74, 72],
];
interface Props {
  city: CityId | null;
  area: string;
  mode: Mode;
  selectCity: (c: CityId) => void;
  selectArea: (a: string) => void;
  selectMode: (m: Mode) => void;
  back: () => void;
  launch: () => void;
}
export function Atlas({
  city,
  area,
  mode,
  selectCity,
  selectArea,
  selectMode,
  back,
  launch,
}: Props) {
  const modeScreen = !!city && !!area;
  const title = !city
    ? "Choose a city"
    : !area
      ? "Choose a rooftop"
      : "Choose your flight";
  const pins = !city
    ? (Object.keys(cities) as CityId[]).map((id, i) => ({
        name: cities[id].name,
        caption: cities[id].region,
        point: i ? [74, 38, 80, 38] : [25, 67, 23, 65],
        pick: () => selectCity(id),
      }))
    : cities[city].areas.map((name, i) => ({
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
        <button className="back-key" onClick={back}>
          <ArrowLeft />{" "}
          {modeScreen ? "Rooftops" : city ? "Cities" : "Main menu"}
        </button>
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
                  <small>{modes[m].tag}</small>
                </span>
                <i />
              </button>
            );
          })}
          <button className="gold-button" onClick={launch}>
            {mode === "preview" ? "Open local preview" : "Launch flight"}
            <ArrowRight />
          </button>
        </div>
      ) : (
        <>
          {pins.map(({ name, caption, point, pick }) => (
            <button
              key={name}
              aria-label={caption ? name + ", " + caption : name}
              className={"atlas-pin " + (city ? "roof-pin" : "city-pin")}
              style={
                {
                  "--x": point[0] + "%",
                  "--y": point[1] + "%",
                  "--mx": point[2] + "%",
                  "--my": point[3] + "%",
                } as CSSProperties
              }
              onClick={pick}
            >
              <span className="pin-target">
                <Flag size={15} />
              </span>
              <span className="pin-label">
                {caption && <small>{caption}</small>}
                {name}
              </span>
            </button>
          ))}
          <div className="atlas-legend">
            <Flag size={15} />
            {city
              ? "Select a rooftop to launch from"
              : "Select a city to explore its rooftops"}
          </div>
        </>
      )}
    </section>
  );
}
