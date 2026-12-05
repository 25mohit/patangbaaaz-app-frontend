"use client";
import { localFlight, useSectionVisit } from "./useSectionVisit";
import {
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ScrollText,
  Trophy,
  UserRound,
  ChevronRight,
  Compass,
  LogOut,
  Diamond,
  Play,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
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
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PilotSection } from "./PilotSection";
import { PilotLocker } from "./PilotLocker";
import { Standings } from "./Standings";
import { Modal } from "./Modal";
import { GameBar } from "./GameBar";
import { useGameAudio } from "./useGameAudio";
import { useGameLeaveWarning } from "./useGameLeaveWarning";
import { authClient } from "../lib/auth-client";
import { entryQuery, guestRooftop, type Entry } from "../game/access";
import { FlightGuide } from "../game/guide";
import { audio } from "../game/audio";
import { profiles, starter } from "../game/profile";
import {
  localMatch,
  type MatchTransport,
  payout,
  type FlightMode,
  type MatchSpec,
  type MatchState,
} from "../game/rules";
import { captureCityMap, ScenePainter } from "./Canvas";
import { Atlas, mapMargin } from "./Atlas";
import { PlayerSettings } from "./PlayerSettings";
import { Hangar } from "./Hangar";
import Flight from "./Flight";
import { CoinAward, EarnCoins, useWallet } from "./PilotAccount";
import { beginDuel, buyGear, settleDuel } from "../lib/pilot-actions";
import { duelPrizes, type Level } from "../game/rewards";
import { Multiplayer } from "./Multiplayer";

type Dialog =
  | "help"
  | "settings"
  | "room"
  | "duelStart"
  | "guide"
  | "menu"
  | "leave"
  | "browserFullscreen"
  | "earnCoins"
  | "account"
  | null;
interface FlightSession {
  spec: MatchSpec;
  transport: MatchTransport;
}
type PilotDestination = "profile" | "leaderboard";
type Screen = "deck" | "atlas" | "flight" | "shop" | "result";
export default function League({
  user,
  entry,
  onReady,
  starting,
  newPilot,
}: {
  newPilot: boolean;
  starting: boolean;
  user?: { id: string; email: string; emailVerified: boolean };
  entry: Entry | null;
  onReady: () => void;
}) {
  const path = usePathname();
  const section =
    path === "/profile"
      ? "profile"
      : path === "/leaderboard"
        ? "leaderboard"
        : null;
  const sectionTitle = section === "profile" ? "Pilot profile" : "Leaderboard";
  function backFromSection() {
    if (window.history.state?.pilotFromGame) window.history.back();
    else window.history.replaceState(null, "", "/");
  }
  const signedIn = !!user;
  const { wallet, accept, welcome, refresh, error } = useWallet(
    user?.id,
    newPilot,
    !starting,
  );
  const [level, setLevel] = useState<Level>("easy");
  const [paid, setPaid] = useState<number | null>(null);
  const [payError, setPayError] = useState(false);
  const duelInputs = useRef("");
  const pendingDuel = useRef<string | null>(null);
  const [startError, setStartError] = useState(false);
  useEffect(
    () => () => {
      pendingDuel.current = null;
    },
    [],
  );
  const [requested, setRequested] = useState<Entry | null>(null);
  const [accountError, setAccountError] = useState("");
  function requireAccount(destination: Entry) {
    if (signedIn) return false;
    setRequested(destination);
    setDialog("account");
    return true;
  }
  function openSettings() {
    setDialog("settings");
  }

  const saved = useSyncExternalStore(
    profiles.subscribe,
    profiles.read,
    () => starter,
  );
  const profile = useMemo(
    () =>
      signedIn
        ? {
            ...saved,
            coins: wallet?.coins ?? 0,
            owned: [...new Set([...starter.owned, ...(wallet?.gear ?? [])])],
          }
        : saved,
    [saved, signedIn, wallet],
  );
  const equipGear = (id: string) => {
    if (profile.owned.includes(id))
      profiles.update((p) => ({
        ...p,
        owned: [...new Set([...p.owned, id])],
        loadout: { ...p.loadout, [itemById(id).kind]: id },
      }));
  };
  const [screen, setScreen] = useState<Screen>(
      entry?.open === "atlas" || entry?.open === "shop" ? entry.open : "deck",
    ),
    [dialog, setDialog] = useState<Dialog>(
      entry?.open === "settings" ||
        entry?.open === "guide" ||
        entry?.open === "help"
        ? entry.open
        : null,
    );
  const [city, setCity] = useState<CityId | null>(entry?.city ?? null),
    [area, setArea] = useState(entry?.area ?? ""),
    [mode, setMode] = useState<Mode>(entry?.mode ?? "free");
  const [location, setLocation] = useState<Location>(defaultLocation),
    [session, setSession] = useState<FlightSession | null>(null);
  const spec = session?.spec;
  const [result, setResult] = useState<MatchState | null>(null);
  const [shopId, setShopId] = useState("suraj"),
    [shopFrom, setShopFrom] = useState<Screen>("deck");
  const cityDepartureRef = useRef<ReturnType<typeof captureCityMap>>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const guideReturn = useRef<{
    screen: Screen;
    flight: FlightSession | null;
  } | null>(entry?.open === "guide" ? { screen: "deck", flight: null } : null);
  const [leaveTo, setLeaveTo] = useState<Screen | PilotDestination>("atlas");
  const requestLeave = useCallback(
    (destination: Screen | PilotDestination = "atlas") => {
      setLeaveTo(destination);
      setDialog("leave");
    },
    [],
  );
  const [shopNote, setShopNote] = useState("");
  useEffect(() => {
    audio.configure(profile.settings);
  }, [profile.settings]);
  useGameAudio();
  useGameLeaveWarning(screen === "flight");
  function openPilotSection(page: PilotDestination) {
    if (screen === "flight") requestLeave(page);
    else {
      setDialog(null);
      window.history.pushState({ pilotFromGame: true }, "", "/" + page);
    }
  }
  const surface = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const exitingViaFullscreenButton = useRef(false);
  const observedWindowChrome = useRef(false);
  useEffect(() => {
    const displayMode = matchMedia("(display-mode: fullscreen)");
    let wasDocumentFullscreen = !!document.fullscreenElement;
    const sync = () => {
      // Desktop browser shortcuts can resize the window without dispatching
      // fullscreenchange or giving the page a fullscreenElement.
      const display = window.screen;
      if (
        !document.fullscreenElement &&
        !displayMode.matches &&
        window.innerHeight < window.outerHeight &&
        window.innerHeight < display.height
      ) {
        observedWindowChrome.current = true;
      }
      const fillsScreen =
        matchMedia("(pointer: fine)").matches &&
        (observedWindowChrome.current ||
          display.availHeight < display.height ||
          display.availWidth < display.width) &&
        Math.abs(window.innerWidth - display.width) <= 1 &&
        Math.abs(window.innerHeight - display.height) <= 1 &&
        Math.abs(window.outerHeight - display.height) <= 1;
      const browserFullscreen = displayMode.matches || fillsScreen;
      setExpanded(!!document.fullscreenElement || browserFullscreen);
      setCanExpand(!!document.fullscreenEnabled || browserFullscreen);
    };
    const change = () => {
      const active = !!document.fullscreenElement;
      if (
        wasDocumentFullscreen &&
        !active &&
        !exitingViaFullscreenButton.current &&
        screen === "flight" &&
        !dialog &&
        !section &&
        document.visibilityState === "visible"
      )
        requestLeave();
      wasDocumentFullscreen = active;
      exitingViaFullscreenButton.current = false;
      sync();
    };
    sync();
    document.addEventListener("fullscreenchange", change);
    window.addEventListener("resize", sync);
    window.addEventListener("focus", sync);
    displayMode.addEventListener("change", sync);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      window.removeEventListener("resize", sync);
      window.removeEventListener("focus", sync);
      displayMode.removeEventListener("change", sync);
    };
  }, [screen, dialog, section, requestLeave]);
  const backAtlas = useCallback(() => {
    if (area) setArea("");
    else if (city) {
      cityDepartureRef.current = captureCityMap(surface.current, city);
      setCity(null);
    } else {
      setScreen("deck");
      setDialog(null);
    }
  }, [area, city]);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (starting || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && e.repeat) {
        e.preventDefault();
        return;
      }
      if (dialog) return;
      if (section) {
        if (e.key === "Escape") {
          e.preventDefault();
          backFromSection();
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        if (screen === "flight") requestLeave();
        else if (screen === "atlas") backAtlas();
        else if (screen === "shop") setScreen(shopFrom);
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
  }, [screen, dialog, section, backAtlas, shopFrom, requestLeave, starting]);
  const mute = () =>
    profiles.update((p) => ({
      ...p,
      settings: { ...p.settings, muted: !p.settings.muted },
    }));
  function navigate(next: Screen) {
    if (screen === "flight") {
      requestLeave(next);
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
  async function launch(m: FlightMode, loc = location, retryId?: string) {
    const id =
      retryId ??
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, "0"),
      ).join("");
    const spec = { id, mode: m, location: loc, level };
    if (m === "duel" && signedIn) {
      duelInputs.current = "";
      pendingDuel.current = id;
      setStartError(false);
      setDialog("duelStart");
      try {
        await beginDuel(id, level, loc);
      } catch {
        if (pendingDuel.current === id) setStartError(true);
        return;
      }
      if (pendingDuel.current !== id) return;
      pendingDuel.current = null;
    }
    setPayError(false);
    setPaid(null);
    const transport = m === "guide" ? new FlightGuide(spec) : localMatch(spec);
    if (m === "duel" && signedIn) {
      const step = transport.step.bind(transport);
      transport.step = (input, dt) => {
        duelInputs.current += String((input.steer + 1) * 3 + input.line + 1);
        return step(input, dt);
      };
    }
    if (m !== "duel" || !signedIn) localFlight(spec, "started");
    setSession({ spec, transport });
    setDialog(null);
    setScreen("flight");
  }
  function prepare(loc: Location) {
    if (signedIn && profile.guide === "new") setDialog("guide");
    else launch(mode, loc);
  }
  function choose() {
    if (!city || !area) return;
    if (
      (area !== guestRooftop(city) || mode === "preview") &&
      requireAccount({ open: "atlas", city, area, mode })
    )
      return;
    const loc = { city, area };
    setLocation(loc);
    if (mode === "preview") {
      setDialog("room");
    } else prepare(loc);
  }
  function finishGuide(complete: boolean) {
    if (session?.spec.mode === "guide")
      localFlight(
        session.spec,
        complete ? "finished" : "left",
        session.transport.snapshot(),
      );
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
  const payDuel = useCallback(
    async (s: MatchState) => {
      setPayError(false);
      const amount = payout(s);
      if (!signedIn) {
        profiles.update((p) =>
          p.lastReward === s.spec.id
            ? p
            : { ...p, coins: p.coins + amount, lastReward: s.spec.id },
        );
        setPaid(amount);
        if (amount > 0) audio.coinSound();
        return;
      }
      try {
        const receipt = await settleDuel(s.spec.id, duelInputs.current);
        accept(receipt.pilot);
        setPaid(receipt.amount);
        if (receipt.amount > 0) audio.coinSound();
      } catch {
        setPayError(true);
      }
    },
    [signedIn, accept],
  );
  const finish = useCallback(
    (s: MatchState) => {
      if (!signedIn) localFlight(s.spec, "finished", s);
      void payDuel(s);
      audio.cue(
        s.scores[0] > s.scores[1]
          ? "win"
          : s.scores[0] < s.scores[1]
            ? "loss"
            : "draw",
      );
      setResult(s);
      setScreen("result");
      setDialog(null);
    },
    [payDuel, signedIn],
  );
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
    pendingDuel.current = null;
    setDialog(null);
  }
  const scene = section
    ? "clubhouse"
    : screen === "deck"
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
  useSectionVisit(
    starting || dialog === "settings" || dialog === "room"
      ? null
      : (dialog ??
          section ??
          (screen === "flight"
            ? spec?.mode === "guide"
              ? "guide-flight"
              : (spec?.mode ?? null)
            : screen === "atlas"
              ? scene
              : screen)),
    !dialog && !section && screen === "flight" ? spec?.location : undefined,
  );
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
  if (dialog === "room")
    return (
      <Multiplayer
        coins={wallet?.coins ?? null}
        welcome={welcome && !starting}
        location={location}
        onPaid={accept}
        onExit={close}
      />
    );
  const backLabel = section
    ? "Back to game"
    : screen === "atlas"
      ? area
        ? "Rooftops"
        : city
          ? "Cities"
          : "Main menu"
      : screen === "shop"
        ? "Back"
        : screen === "result"
          ? "Main menu"
          : null;
  function handleBack() {
    if (section) backFromSection();
    else if (screen === "atlas") backAtlas();
    else navigate(screen === "shop" ? shopFrom : "deck");
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      exitingViaFullscreenButton.current = true;
      void document.exitFullscreen().catch(() => {
        exitingViaFullscreenButton.current = false;
      });
    } else if (expanded) setDialog("browserFullscreen");
    else void root.current?.requestFullscreen().catch(() => {});
  }
  const surfaceName =
    screen === "flight"
      ? "Rooftop flight arena"
      : inMap
        ? "Interactive flight atlas"
        : "Rooftop game scene";
  return (
    <main
      aria-label={section ? sectionTitle : undefined}
      inert={starting}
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
      className={
        "game-stage scene-" +
        (section || (screen === "flight" ? "flight" : scene))
      }
    >
      <canvas
        ref={surface}
        className="world-canvas"
        role="img"
        aria-label={surfaceName}
      />
      {screen !== "flight" && (starting || dialog !== "settings") && (
        <ScenePainter
          onReady={onReady}
          surface={surface}
          cityDepartureRef={cityDepartureRef}
          scene={scene}
          city={city}
          location={sceneLocation}
          item={selectedItem}
          sky={profile.sky}
        />
      )}
      <GameBar
        coins={signedIn && !wallet ? null : profile.coins}
        welcome={welcome && !starting}
        muted={profile.settings.muted}
        expanded={expanded}
        onEarnCoins={() => setDialog("earnCoins")}
        onMute={mute}
        onFullscreen={canExpand ? toggleFullscreen : undefined}
        onMenu={section ? undefined : () => setDialog("menu")}
        onSettings={!section && screen === "deck" ? openSettings : undefined}
      >
        {backLabel ? (
          <button className="back-key" onClick={handleBack}>
            <ArrowLeft /> {backLabel}
          </button>
        ) : screen === "flight" ? (
          <button
            className="back-key"
            onClick={() => requestLeave()}
            aria-label="Exit flight"
            aria-keyshortcuts="Escape"
            title="Exit flight (Esc)"
          >
            <LogOut /> Exit
          </button>
        ) : (
          <div className="scene-tag">
            <span className="crest">
              <Diamond fill="currentColor" size={15} />
            </span>
            Main menu
            <i />
          </div>
        )}
      </GameBar>
      {section && (
        <PilotSection key={section} title={sectionTitle}>
          {section === "profile" ? (
            <PilotLocker
              profile={profile}
              location={sceneLocation}
              wallet={wallet}
              user={user}
              accept={accept}
              error={error}
              retry={refresh}
            />
          ) : (
            <Standings signedIn={signedIn} />
          )}
        </PilotSection>
      )}
      <div className="scene-ui" hidden={!!section}>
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
                <button
                  className="menu-line"
                  onClick={() => openPilotSection("leaderboard")}
                >
                  <Trophy /> Leaderboard <ChevronRight />
                </button>
                <button
                  className="menu-line"
                  onClick={() => openPilotSection("profile")}
                >
                  <UserRound /> Pilot profile <ChevronRight />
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

              <div className="nav-hint">
                <kbd>↑</kbd>
                <kbd>↓</kbd> Navigate <kbd>↵</kbd> Select
              </div>
            </footer>
          </>
        )}
        {screen === "atlas" && (
          <Atlas
            level={level}
            selectLevel={setLevel}
            guest={!signedIn}
            pan={pan}
            onPan={setPan}
            city={city}
            area={area}
            mode={mode}
            selectCity={(id, pin) => {
              cityDepartureRef.current = captureCityMap(
                surface.current,
                id,
                pin,
              );
              setCity(id);
              setArea("");
            }}
            selectArea={(next) => {
              if (
                city &&
                next !== guestRooftop(city) &&
                requireAccount({ open: "atlas", city, area: next, mode })
              )
                return;
              setArea(next);
            }}
            selectMode={(next) => {
              if (
                city &&
                next === "preview" &&
                requireAccount({ open: "atlas", city, area, mode: next })
              )
                return;
              setMode(next);
            }}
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
            paused={!!dialog || !!section}
            onEnd={finish}
            onGuide={finishGuide}
            onLearned={learned}
          />
        )}
        {screen === "shop" && (
          <Hangar
            guest={!signedIn}
            item={selectedItem}
            profile={profile}
            note={shopNote}
            select={(i) => {
              setShopId(i.id);
              setShopNote("");
            }}
            act={async () => {
              if (requireAccount({ open: "shop" })) return;
              const owned = profile.owned.includes(shopId);
              try {
                if (owned) equipGear(shopId);
                else {
                  accept(await buyGear(shopId));
                  audio.coinSound();
                }
              } catch {
                setShopNote(
                  "Purchase could not be completed. Please try again.",
                );
                return;
              }
              setShopNote(
                selectedItem.name + (owned ? " equipped." : " purchased."),
              );
            }}
          />
        )}
        {screen === "result" && result && (
          <section className="result-console">
            <div className="overline">Bot duel · Full time</div>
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
                Rooftop bot
                <strong>{result.scores[1]}</strong>
              </div>
            </div>
            {paid !== null ? (
              <CoinAward amount={paid} />
            ) : payError ? (
              <button className="outline" onClick={() => payDuel(result)}>
                Retry coin settlement
              </button>
            ) : (
              <p role="status">Settling coins…</p>
            )}
            <p>
              {result.spec.level ?? "easy"} ·{" "}
              {duelPrizes[result.spec.level ?? "easy"]} coins for a win ·{" "}
              {result.cuts} cuts
            </p>
            <div className="actions">
              <button
                className="gold-button"
                disabled={signedIn && paid === null}
                onClick={() => launch(result.spec.mode)}
              >
                <RotateCcw /> Rematch
              </button>
              <button className="menu-line" onClick={() => navigate("shop")}>
                <ShoppingBag /> Kite Shop
              </button>
            </div>
          </section>
        )}
      </div>
      {dialog === "duelStart" && (
        <Modal title="Starting duel" close={close}>
          {startError ? (
            <>
              <p role="alert">
                The duel could not start. Check your connection and try again.
              </p>
              <button
                className="outline"
                onClick={() =>
                  launch("duel", location, pendingDuel.current ?? undefined)
                }
              >
                Retry
              </button>
            </>
          ) : (
            <p role="status">Connecting to the rooftop…</p>
          )}
        </Modal>
      )}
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
                Most points in 90 seconds wins. Easy pays 25 coins, Medium 50
                and Hard 100. Draws and losses earn zero.
              </span>
            </p>
          </div>
          <button className="primary full" onClick={close}>
            Got it
          </button>
        </Modal>
      )}
      {dialog === "account" && (
        <Modal title="Log in to unlock" close={close}>
          <p>
            Fly on every rooftop, enter multiplayer, and customize your pilot
            and equipment with an account.
          </p>
          <div className="actions gate-actions">
            <Link className="primary" href={"/login" + entryQuery(requested)}>
              Log in
            </Link>
            <Link className="outline" href={"/signup" + entryQuery(requested)}>
              Sign up
            </Link>
          </div>
        </Modal>
      )}
      {dialog === "browserFullscreen" && (
        <Modal title="Exit browser fullscreen" close={close}>
          <p>
            Use your browser’s View menu or its fullscreen shortcut to return to
            a window.
          </p>
        </Modal>
      )}
      {dialog === "earnCoins" && (
        <Modal title="How to earn more coins" close={close}>
          <EarnCoins />
        </Modal>
      )}
      {dialog === "menu" && (
        <Modal title="Flight menu" close={close}>
          <div className="menu-list">
            {screen === "flight" && (
              <button onClick={() => requestLeave()}>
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
              <ScrollText /> Flight rules <ChevronRight />
            </button>
            <button onClick={() => navigate("shop")}>
              <ShoppingBag /> Kite shop <ChevronRight />
            </button>
            <button onClick={openSettings}>
              <SlidersHorizontal /> Player settings <ChevronRight />
            </button>
            <button onClick={() => openPilotSection("leaderboard")}>
              <Trophy /> Leaderboard <ChevronRight />
            </button>
            <button onClick={() => openPilotSection("profile")}>
              <UserRound /> Pilot profile <ChevronRight />
            </button>
            {signedIn ? (
              <button
                onClick={async () => {
                  setAccountError("");
                  try {
                    const result = await authClient.signOut();
                    if (result.error) throw new Error();
                    window.location.replace("/");
                  } catch {
                    setAccountError("Could not log out. Please try again.");
                  }
                }}
              >
                <LogOut /> Log out <ChevronRight />
              </button>
            ) : (
              <div className="actions gate-actions">
                <Link className="outline" href="/login">
                  Log in
                </Link>
                <Link className="outline" href="/signup">
                  Sign up
                </Link>
              </div>
            )}
            {accountError && <p role="alert">{accountError}</p>}
          </div>
        </Modal>
      )}
      {dialog === "settings" && (
        <Modal title="Player settings" close={close} fullScreen>
          <PlayerSettings
            equipItem={equipGear}
            guest={!signedIn}
            profile={profile}
            location={sceneLocation}
            mute={mute}
          />
        </Modal>
      )}
      {dialog === "leave" && spec && (
        <Modal title="Leave this flight?" close={close}>
          <p>
            {spec.mode === "duel"
              ? "Win the duel to earn coins. Leaving now ends this match."
              : "Your current flight will end."}
          </p>
          <div className="actions">
            <button className="primary" onClick={close}>
              Keep flying
            </button>
            <button
              className="outline"
              onClick={() => {
                if (session && (spec.mode !== "duel" || !signedIn))
                  localFlight(spec, "left", session.transport.snapshot());
                const destinationSection =
                  leaveTo === "profile" || leaveTo === "leaderboard";
                if (leaveTo === "atlas" || destinationSection) {
                  setCity(spec.location.city);
                  setArea(spec.location.area);
                  if (spec.mode !== "guide") setMode(spec.mode);
                }
                guideReturn.current = null;
                setSession(null);
                setShopFrom("deck");
                if (destinationSection) {
                  setScreen("atlas");
                  window.history.pushState(
                    { pilotFromGame: true },
                    "",
                    "/" + leaveTo,
                  );
                } else setScreen(leaveTo);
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
