"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronRight,
  Coins,
  Compass,
  Maximize,
  Minimize,
  Diamond,
  Menu,
  Play,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  areaId,
  areaName,
  cities,
  defaultLocation,
  itemById,
  type CityId,
  type Location,
  type Mode,
} from "../game/catalog";
import { FlightGuide } from "../game/guide";
import { audio } from "../game/audio";
import { profiles, shop, starter } from "../game/profile";
import {
  localMatch,
  type MatchTransport,
  payout,
  rooms,
  sampleCode,
  type FlightMode,
  type MatchSpec,
  type MatchState,
  type Room,
} from "../game/rules";
import { ScenePainter } from "./Canvas";
import { Atlas, mapMargin } from "./Atlas";
import { PlayerSettings } from "./PlayerSettings";
import { Hangar } from "./Hangar";
import Flight from "./Flight";

function Modal({
  title,
  close,
  children,
  fullScreen,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  fullScreen?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={fullScreen ? "settings-screen" : undefined}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <header className="dialog-head">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" onClick={close} aria-label="Close dialog">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
type Dialog = "help" | "settings" | "room" | "guide" | "menu" | "leave" | null;
interface FlightSession {
  spec: MatchSpec;
  transport: MatchTransport;
}
type Screen = "deck" | "atlas" | "flight" | "shop" | "result";
export default function League() {
  const profile = useSyncExternalStore(
    profiles.subscribe,
    profiles.read,
    () => starter,
  );
  const [screen, setScreen] = useState<Screen>("deck"),
    [dialog, setDialog] = useState<Dialog>(null);
  const [city, setCity] = useState<CityId | null>(null),
    [area, setArea] = useState(""),
    [mode, setMode] = useState<Mode>("free");
  const [location, setLocation] = useState<Location>(defaultLocation),
    [session, setSession] = useState<FlightSession | null>(null);
  const spec = session?.spec;
  const [result, setResult] = useState<MatchState | null>(null),
    [room, setRoom] = useState<Room | null>(null),
    [code, setCode] = useState(""),
    [roomError, errorRoom] = useState("");
  const [shopId, setShopId] = useState("suraj"),
    [shopFrom, setShopFrom] = useState<Screen>("deck");
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const guideReturn = useRef<{
    screen: Screen;
    flight: FlightSession | null;
  } | null>(null);
  const [leaveTo, setLeaveTo] = useState<Screen>("deck");
  const [shopNote, setShopNote] = useState("");
  useEffect(() => {
    audio.configure(profile.settings);
  }, [profile.settings]);
  useEffect(() => {
    const resume = () => {
      if (!document.hidden && navigator.userActivation?.hasBeenActive)
        audio.unlock();
    };
    document.addEventListener("pointerdown", audio.unlock);
    document.addEventListener("keydown", audio.unlock);
    document.addEventListener("click", audio.unlock);
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("pointerdown", audio.unlock);
      document.removeEventListener("keydown", audio.unlock);
      document.removeEventListener("click", audio.unlock);
      document.removeEventListener("visibilitychange", resume);
      audio.dispose();
    };
  }, []);
  const surface = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  useEffect(() => {
    const sync = () => {
      setExpanded(!!document.fullscreenElement);
      setCanExpand(!!document.fullscreenEnabled);
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  function backAtlas() {
    if (area) setArea("");
    else if (city) setCity(null);
    else navigate("deck");
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (dialog || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        if (screen === "flight") setDialog("menu");
        else if (screen === "atlas") {
          if (area) setArea("");
          else if (city) setCity(null);
          else setScreen("deck");
        } else if (screen === "shop") setScreen(shopFrom);
        else setDialog("menu");
        return;
      }
      if (screen === "flight") return;
      const options = Array.from(
        root.current?.querySelectorAll<HTMLButtonElement>(
          ".scene-ui button:not(:disabled)",
        ) || [],
      ).filter((b) => b.offsetWidth > 0);
      if (!options.length) return;
      const i = options.indexOf(document.activeElement as HTMLButtonElement);
      const primary =
        options.find((b) =>
          b.matches(
            ".title-actions .gold-button,.atlas-pin,.mode-option[aria-pressed=true],.item-switch button,.result-console .gold-button",
          ),
        ) ?? options[0];
      if (e.key === "Enter" && document.activeElement === document.body) {
        e.preventDefault();
        primary.click();
        return;
      }
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key))
        return;
      e.preventDefault();
      const inc = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 1;
      const next =
        i < 0 ? primary : options[(i + inc + options.length) % options.length];
      next.focus();
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [screen, dialog, area, city, shopFrom]);
  const mute = () =>
    profiles.update((p) => ({
      ...p,
      settings: { ...p.settings, muted: !p.settings.muted },
    }));
  function navigate(next: Screen) {
    if (screen === "flight") {
      setLeaveTo(next);
      setDialog("leave");
      return;
    }
    if (next === "shop") {
      setShopFrom(screen === "result" ? "result" : "deck");
      setShopNote("");
      setShopId(profile.loadout.kite);
    }
    setScreen(next);
    setDialog(null);
  }
  function setup(m: Mode = "free") {
    setCity(null);
    setPan({ x: 0, y: 0 });
    setArea("");
    setMode(m);
    guideReturn.current = null;
    setScreen("atlas");
    setDialog(null);
  }
  function launch(m: FlightMode, loc = location) {
    const id =
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, "0"),
      ).join("");
    const spec = { id, mode: m, location: loc };
    setSession({
      spec,
      transport: m === "guide" ? new FlightGuide(spec) : localMatch(spec),
    });
    setDialog(null);
    setScreen("flight");
  }
  function prepare(loc: Location) {
    if (profile.guide === "new") setDialog("guide");
    else launch(mode, loc);
  }
  function choose() {
    if (!city || !area) return;
    const loc = { city, area };
    setLocation(loc);
    if (mode === "preview") {
      setRoom(null);
      setCode("");
      errorRoom("");
      setDialog("room");
    } else prepare(loc);
  }
  function finishGuide(complete: boolean) {
    profiles.update((p) =>
      p.guide === "complete"
        ? p
        : { ...p, guide: complete ? "complete" : "dismissed" },
    );
    const destination = guideReturn.current;
    guideReturn.current = null;
    if (destination) {
      setSession(destination.flight);
      setScreen(destination.screen);
      setDialog(null);
    } else launch(mode);
  }
  const learned = useCallback(
    () =>
      profiles.update((p) =>
        p.guide === "complete" ? p : { ...p, guide: "complete" },
      ),
    [],
  );
  const finish = useCallback((s: MatchState) => {
    const reward = payout(s);
    if (reward)
      profiles.update((p) =>
        p.lastReward === s.spec.id
          ? p
          : { ...p, coins: p.coins + reward, lastReward: s.spec.id },
      );
    audio.cue("result");
    setResult(s);
    setScreen("result");
    setDialog(null);
  }, []);
  const guideReplay = () => {
    if (screen === "flight" && spec?.mode === "guide") {
      setDialog(null);
      return;
    }
    guideReturn.current = {
      screen,
      flight: screen === "flight" ? session : null,
    };
    launch(
      "guide",
      screen === "atlas" && city
        ? { city, area: area || areaId(cities[city].areas[0]) }
        : location,
    );
  };
  function close() {
    setDialog(null);
  }
  const muteLabel = profile.settings.muted ? "Unmute sound" : "Mute sound";
  const scene =
    screen === "deck"
      ? "title"
      : screen === "atlas"
        ? !city
          ? "cities"
          : !area
            ? "areas"
            : "mode"
        : screen === "flight"
          ? "title"
          : screen;
  const inMap = scene === "cities" || scene === "areas";
  const selectedItem = itemById(
    screen === "shop" ? shopId : profile.loadout.kite,
  );
  const sceneLocation = useMemo(
    () =>
      screen === "deck"
        ? defaultLocation
        : screen === "atlas" && city
          ? { city, area: area || areaId(cities[city].areas[0]) }
          : location,
    [screen, city, area, location],
  );
  const surfaceName =
    screen === "flight"
      ? "Rooftop flight arena"
      : inMap
        ? "Interactive flight atlas"
        : "Rooftop game scene";
  return (
    <main
      ref={root}
      style={
        scene === "cities"
          ? ({
              "--map-margin": mapMargin + "%",
              "--map-left": pan.x - mapMargin + "%",
              "--map-top": pan.y - mapMargin + "%",
            } as CSSProperties)
          : undefined
      }
      className={"game-stage scene-" + (screen === "flight" ? "flight" : scene)}
    >
      <canvas
        ref={surface}
        className="world-canvas"
        role="img"
        aria-label={surfaceName}
      />
      {screen !== "flight" && (
        <ScenePainter
          surface={surface}
          scene={scene}
          city={city}
          location={sceneLocation}
          item={selectedItem}
          sky={profile.sky}
        />
      )}
      <header className="game-bar">
        {screen !== "flight" && (
          <div className="scene-tag">
            <span className="crest">
              <Diamond fill="currentColor" size={15} />
            </span>
            {screen === "deck"
              ? "Main menu"
              : screen === "atlas"
                ? "Flight atlas"
                : screen === "shop"
                  ? "Kite shop"
                  : "Match result"}
            <i />
          </div>
        )}
        <div className="top-tools">
          {screen !== "flight" && (
            <span className="wallet" aria-label={profile.coins + " coins"}>
              <span className="coin">◆</span>
              {profile.coins}
            </span>
          )}
          <button
            className="icon sound"
            onClick={mute}
            aria-label={muteLabel}
            title={muteLabel}
          >
            {profile.settings.muted ? <VolumeX /> : <Volume2 />}
          </button>
          {screen === "deck" && (
            <button
              className="icon"
              aria-label="Player settings"
              title="Player settings"
              onClick={() => setDialog("settings")}
            >
              <SlidersHorizontal />
            </button>
          )}
          {canExpand && (
            <button
              className="icon expand"
              aria-label={expanded ? "Exit fullscreen" : "Enter fullscreen"}
              title={expanded ? "Exit fullscreen" : "Enter fullscreen"}
              onClick={() => {
                if (document.fullscreenElement)
                  void document.exitFullscreen().catch(() => {});
                else void root.current?.requestFullscreen().catch(() => {});
              }}
            >
              {expanded ? <Minimize /> : <Maximize />}
            </button>
          )}
          <button
            className="icon"
            aria-label="Open menu"
            onClick={() => setDialog("menu")}
          >
            <Menu />
          </button>
        </div>
      </header>
      <div className="scene-ui">
        {screen === "deck" && (
          <>
            <section className="title-menu">
              <div className="title-kicker">
                <i /> Rooftop kite flying <i />
              </div>
              <h1 className="wordmark">PATANGBAAAZ</h1>
              <nav className="title-actions" aria-label="Main menu">
                <button
                  className="gold-button"
                  aria-label="Play now"
                  onClick={() => setup()}
                >
                  <Play fill="currentColor" /> Play <ChevronRight />
                </button>
                <button className="menu-line" onClick={() => navigate("shop")}>
                  <ShoppingBag /> Kite shop <ChevronRight />
                </button>
                <button className="menu-line" onClick={guideReplay}>
                  <BookOpen /> How to play <ChevronRight />
                </button>
              </nav>
            </section>
            <footer className="game-footer">
              <div className="location-tag">
                <Compass />
                <span>
                  <small>Ahmedabad · Gujarat</small>Maninagar rooftops
                </span>
              </div>
              <a className="site-link" href="https://patangbaaaz.in/">
                patangbaaaz.in
              </a>
              <div className="nav-hint">
                <kbd>↑</kbd>
                <kbd>↓</kbd> Navigate <kbd>↵</kbd> Select
              </div>
            </footer>
          </>
        )}
        {screen === "atlas" && (
          <Atlas
            pan={pan}
            onPan={setPan}
            city={city}
            area={area}
            mode={mode}
            selectCity={(id) => {
              setCity(id);
              setArea("");
            }}
            selectArea={setArea}
            selectMode={setMode}
            back={backAtlas}
            launch={choose}
          />
        )}
        {screen === "flight" && session && spec && (
          <Flight
            key={spec.id}
            surface={surface}
            spec={spec}
            match={session.transport}
            loadout={profile.loadout}
            sky={profile.sky}
            outfit={profile.outfit}
            paused={!!dialog}
            onEnd={finish}
            onGuide={finishGuide}
            onLearned={learned}
          />
        )}
        {screen === "shop" && (
          <Hangar
            item={selectedItem}
            profile={profile}
            note={shopNote}
            select={(i) => {
              setShopId(i.id);
              setShopNote("");
            }}
            back={() => navigate(shopFrom)}
            act={() => {
              const owned = profile.owned.includes(shopId);
              if (owned) shop.equip(shopId);
              else shop.purchase(shopId);
              setShopNote(
                selectedItem.name + (owned ? " equipped." : " purchased."),
              );
            }}
          />
        )}
        {screen === "result" && result && (
          <section className="result-console">
            <div className="overline">
              {result.spec.mode === "preview" ? "Local preview" : "Bot duel"} ·
              Full time
            </div>
            <h1>
              {result.scores[0] === result.scores[1]
                ? "It’s a draw"
                : result.scores[0] > result.scores[1]
                  ? "You win!"
                  : "Rival wins"}
            </h1>
            <p>
              {areaName(result.spec.location)} ·{" "}
              {cities[result.spec.location.city].name}
            </p>
            <div className="scoreboard">
              <div>
                You<strong>{result.scores[0]}</strong>
              </div>
              <i>VS</i>
              <div>
                {result.spec.mode === "preview"
                  ? "Simulated guest"
                  : "Rooftop bot"}
                <strong>{result.scores[1]}</strong>
              </div>
            </div>
            <div className="reward">
              <Coins /> +{payout(result)} coins earned
            </div>
            <p>
              {result.spec.mode === "duel"
                ? "10 for finishing + 5 × " +
                  result.cuts +
                  (result.cuts === 1 ? " cut" : " cuts")
                : "Preview matches award zero coins."}
            </p>
            <div className="actions">
              <button
                className="gold-button"
                onClick={() => launch(result.spec.mode)}
              >
                <RotateCcw /> Rematch
              </button>
              <button className="menu-line" onClick={() => navigate("shop")}>
                <ShoppingBag /> Kite Shop
              </button>
            </div>
            <button className="back-key" onClick={() => navigate("deck")}>
              <ArrowLeft /> Main menu
            </button>
          </section>
        )}
      </div>
      {dialog === "guide" && (
        <Modal title="Your first flight" close={close}>
          <p>
            Try steering, find the tension band, and cut a practice kite before
            your flight.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => launch("guide")}>
              Start guide <ArrowRight size={16} />
            </button>
            <button className="outline" onClick={() => finishGuide(false)}>
              Skip guide
            </button>
          </div>
        </Modal>
      )}
      {dialog === "room" && (
        <Modal title="Multiplayer preview" close={close}>
          <p className="preview-note">
            <Users size={17} /> Local preview · Simulated guest · Zero rewards
          </p>
          {!room ? (
            <>
              <button
                className="primary full"
                onClick={() => setRoom(rooms.create())}
              >
                Create room <ArrowRight size={16} />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const next = rooms.join(code);
                  if (next) setRoom(next);
                  else errorRoom("Use the sample room code PATANG.");
                }}
              >
                <label htmlFor="room-code">Join by code</label>
                <p>
                  Sample room code <b>{sampleCode}</b>
                </p>
                <div className="join-row">
                  <input
                    id="room-code"
                    value={code}
                    maxLength={10}
                    autoComplete="off"
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase());
                      errorRoom("");
                    }}
                    placeholder="Room code"
                  />
                  <button className="outline">Join room</button>
                </div>
                <p role="status">{roomError}</p>
              </form>
            </>
          ) : (
            <>
              <div className="room-code">
                <span className="eyebrow">Room lobby · {room.code}</span>
                <h3>
                  {room.state === "ready"
                    ? "Ready to fly"
                    : "Waiting for ready"}
                </h3>
              </div>
              <div className="lobby-row">
                <span>You · {room.role}</span>
                <b>{room.ready ? "Ready" : "Not ready"}</b>
              </div>
              <div className="lobby-row">
                <span>Simulated guest</span>
                <b>Ready</b>
              </div>
              <div className="actions">
                <button
                  className="outline"
                  onClick={() => setRoom(rooms.ready(room))}
                >
                  {room.ready ? "Undo ready" : "Mark ready"}
                </button>
                <button
                  className="primary"
                  disabled={!room.ready}
                  onClick={() => {
                    setRoom(rooms.launch(room));
                    prepare(location);
                  }}
                >
                  Start preview
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {dialog === "help" && (
        <Modal title="Flight rules" close={close}>
          <div className="help-lines">
            <p>
              <b>Steer</b>
              <span>A / D or ← / → moves your kite across the wind.</span>
            </p>
            <p>
              <b>Work the line</b>
              <span>
                W / ↑ pulls in. S / ↓ lets out. On touch, hold a steering
                control and a line control together.
              </span>
            </p>
            <p>
              <b>Win an exchange</b>
              <span>
                Cross the rival’s string away from the rooftops and keep tension
                at 47–75% to fill your cut meter. Slack clears progress. Above
                90%, your line can snap and give the rival a point.
              </span>
            </p>
            <p>
              <b>Bot Duel</b>
              <span>
                Most points in 90 seconds wins. Finish for 10 coins, plus 5 per
                cut. Free Flight and local previews pay zero.
              </span>
            </p>
          </div>
          <button className="primary full" onClick={close}>
            Got it
          </button>
        </Modal>
      )}
      {dialog === "menu" && (
        <Modal title="Flight menu" close={close}>
          <div className="menu-list">
            {screen === "flight" && (
              <button onClick={() => navigate("deck")}>
                <ArrowLeft /> Exit flight <ChevronRight />
              </button>
            )}
            <button onClick={guideReplay}>
              <BookOpen />{" "}
              {screen === "flight" && spec?.mode === "guide"
                ? "Resume guide"
                : screen !== "flight" && profile.guide !== "new"
                  ? "Replay Guide"
                  : "How to play"}{" "}
              <ChevronRight />
            </button>
            <button onClick={() => setDialog("help")}>
              <BookOpen /> Flight rules <ChevronRight />
            </button>
            <button onClick={() => navigate("shop")}>
              <ShoppingBag /> Kite shop <ChevronRight />
            </button>
            <button onClick={() => setDialog("settings")}>
              <SlidersHorizontal /> Player settings <ChevronRight />
            </button>
          </div>
        </Modal>
      )}
      {dialog === "settings" && (
        <Modal title="Player settings" close={close} fullScreen>
          <PlayerSettings
            profile={profile}
            location={sceneLocation}
            mute={mute}
          />
        </Modal>
      )}
      {dialog === "leave" && (
        <Modal title="Leave this flight?" close={close}>
          <p>
            {spec?.mode === "duel"
              ? "Finish the duel to earn coins. Leaving now ends this match."
              : "Your current flight will end."}
          </p>
          <div className="actions">
            <button className="primary" onClick={close}>
              Keep flying
            </button>
            <button
              className="outline"
              onClick={() => {
                guideReturn.current = null;
                setSession(null);
                setShopFrom("deck");
                setScreen(leaveTo);
                setDialog(null);
              }}
            >
              Leave flight
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
