"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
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
  ScrollText,
  Trophy,
  UserRound,
  ChevronRight,
  Compass,
  Maximize,
  Minimize,
  LogOut,
  Diamond,
  Menu,
  Play,
  RotateCcw,
  ShoppingBag,
  SlidersHorizontal,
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
import Link from "next/link";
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
import { ScenePainter } from "./Canvas";
import { Atlas, mapMargin } from "./Atlas";
import { PlayerSettings } from "./PlayerSettings";
import { Hangar } from "./Hangar";
import Flight from "./Flight";
import {
  CoinAward,
  EarnCoins,
  PilotProfile,
  RankDialog,
  useWallet,
} from "./PilotAccount";
import { beginRound, buyGear, settleRound } from "../lib/pilot-actions";
import { duelPrizes, type Level, type MatchClaim } from "../game/rewards";
import { MultiplayerPreview } from "./MultiplayerPreview";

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
  useLayoutEffect(() => {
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
type Dialog =
  | "help"
  | "settings"
  | "room"
  | "guide"
  | "menu"
  | "leave"
  | "profile"
  | "leaderboard"
  | "earnCoins"
  | "account"
  | null;
interface FlightSession {
  spec: MatchSpec;
  transport: MatchTransport;
}
type Screen = "deck" | "atlas" | "flight" | "shop" | "result";
export default function League({
  user,
  entry,
  onReady,
  starting,
}: {
  starting: boolean;
  user?: { id: string; email: string; emailVerified: boolean };
  entry: Entry | null;
  onReady: () => void;
}) {
  const signedIn = !!user;
  const {
    wallet,
    accept,
    refresh,
    welcome,
    error: walletError,
  } = useWallet(user?.id);
  const [level, setLevel] = useState<Level>("easy");
  const [paid, setPaid] = useState<number | null>(null);
  const [payError, setPayError] = useState(false);
  const ticket = useRef<Promise<void> | null>(null);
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
            owned: [...new Set([...saved.owned, ...(wallet?.gear ?? [])])],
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
      (entry?.open === "profile" && signedIn) ||
        entry?.open === "leaderboard" ||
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
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const guideReturn = useRef<{
    screen: Screen;
    flight: FlightSession | null;
  } | null>(entry?.open === "guide" ? { screen: "deck", flight: null } : null);
  const [leaveTo, setLeaveTo] = useState<Screen>("atlas");
  const requestLeave = useCallback((destination: Screen = "atlas") => {
    setLeaveTo(destination);
    setDialog("leave");
  }, []);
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
  const exitingViaFullscreenButton = useRef(false);
  useEffect(() => {
    let wasFullscreen = document.fullscreenElement === root.current;
    const sync = () => {
      const fullscreen = document.fullscreenElement === root.current;
      if (
        wasFullscreen &&
        !fullscreen &&
        !exitingViaFullscreenButton.current &&
        screen === "flight" &&
        !dialog &&
        document.visibilityState === "visible"
      ) {
        requestLeave();
      }
      wasFullscreen = fullscreen;
      exitingViaFullscreenButton.current = false;
      setExpanded(fullscreen);
      setCanExpand(!!document.fullscreenEnabled);
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, [screen, dialog, requestLeave]);
  function backAtlas() {
    if (area) setArea("");
    else if (city) setCity(null);
    else navigate("deck");
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (starting || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape" && e.repeat) {
        e.preventDefault();
        return;
      }
      if (dialog) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (screen === "flight") requestLeave();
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
  }, [screen, dialog, area, city, shopFrom, requestLeave, starting]);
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
  function launch(m: FlightMode, loc = location) {
    const id =
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, "0"),
      ).join("");
    const spec = { id, mode: m, location: loc, level };
    if (m === "duel" && signedIn) {
      ticket.current = beginRound(id, "duel", level);
      void ticket.current.catch(() => {});
    }
    setPayError(false);
    setPaid(null);
    setSession({
      spec,
      transport: m === "guide" ? new FlightGuide(spec) : localMatch(spec),
    });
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
        return;
      }
      try {
        await ticket.current?.catch(() =>
          beginRound(s.spec.id, "duel", s.spec.level),
        );
        const claim: MatchClaim = {
          kind: "duel",
          id: s.spec.id,
          level: s.spec.level ?? "easy",
          scores: s.scores,
        };
        const receipt = await settleRound(claim);
        accept(receipt.pilot);
        setPaid(receipt.amount);
      } catch {
        setPayError(true);
      }
    },
    [signedIn, accept],
  );
  const finish = useCallback(
    (s: MatchState) => {
      void payDuel(s);
      audio.cue("result");
      setResult(s);
      setScreen("result");
      setDialog(null);
    },
    [payDuel],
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
  if (dialog === "room")
    return (
      <MultiplayerPreview
        outfit={profile.outfit}
        location={location}
        onPaid={accept}
        onExit={close}
      />
    );
  const balanceLabel =
    signedIn && !wallet ? "Coin balance loading" : profile.coins + " coins";
  const balance = (
    <>
      <span className="coin">◆</span>
      {signedIn && !wallet ? "…" : profile.coins}
      {welcome && (
        <span className="welcome-grant" aria-hidden="true">
          +1,000 welcome coins
        </span>
      )}
    </>
  );
  const surfaceName =
    screen === "flight"
      ? "Rooftop flight arena"
      : inMap
        ? "Interactive flight atlas"
        : "Rooftop game scene";
  return (
    <main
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
      className={"game-stage scene-" + (screen === "flight" ? "flight" : scene)}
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
          {screen === "flight" && (
            <button
              className="icon exit-flight"
              onClick={() => requestLeave()}
              aria-label="Exit flight"
              aria-keyshortcuts="Escape"
              title="Exit flight (Esc)"
            >
              <LogOut aria-hidden="true" /> Exit
            </button>
          )}
          {screen === "deck" ? (
            <button
              type="button"
              className="wallet"
              aria-label={balanceLabel}
              title="How to earn more coins"
              aria-haspopup="dialog"
              onClick={() => setDialog("earnCoins")}
            >
              {balance}
            </button>
          ) : (
            screen !== "flight" && (
              <span className="wallet" aria-label={balanceLabel}>
                {balance}
              </span>
            )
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
              onClick={openSettings}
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
                if (document.fullscreenElement) {
                  exitingViaFullscreenButton.current = true;
                  void document.exitFullscreen().catch(() => {
                    exitingViaFullscreenButton.current = false;
                  });
                } else void root.current?.requestFullscreen().catch(() => {});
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
                <button
                  className="menu-line"
                  onClick={() => setDialog("leaderboard")}
                >
                  <Trophy /> Leaderboard <ChevronRight />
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
            selectCity={(id) => {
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
            guest={!signedIn}
            item={selectedItem}
            profile={profile}
            note={shopNote}
            select={(i) => {
              setShopId(i.id);
              setShopNote("");
            }}
            back={() => navigate(shopFrom)}
            act={async () => {
              if (requireAccount({ open: "shop" })) return;
              const owned = profile.owned.includes(shopId);
              try {
                if (owned) equipGear(shopId);
                else accept(await buyGear(shopId));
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
            Fly on every rooftop, enter multiplayer preview, and customize your
            pilot and equipment with an account.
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
      {dialog === "earnCoins" && (
        <Modal title="How to earn more coins" close={close}>
          <EarnCoins showTitle={false} />
        </Modal>
      )}
      {dialog === "leaderboard" && (
        <Modal title="Leaderboard" close={close}>
          <RankDialog />
        </Modal>
      )}
      {dialog === "profile" && user && (
        <Modal title="Pilot profile" close={close}>
          {wallet ? (
            <PilotProfile
              wallet={wallet}
              accept={accept}
              email={user.email}
              verified={user.emailVerified}
            />
          ) : (
            <p role="status">
              {walletError || "Loading your profile…"}
              {walletError && <button onClick={refresh}>Retry</button>}
            </p>
          )}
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
            <button onClick={() => setDialog("leaderboard")}>
              <Trophy /> Leaderboard <ChevronRight />
            </button>
            {signedIn && (
              <button onClick={() => setDialog("profile")}>
                <UserRound /> Pilot profile <ChevronRight />
              </button>
            )}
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
                if (leaveTo === "atlas") {
                  setCity(spec.location.city);
                  setArea(spec.location.area);
                  if (spec.mode !== "guide") setMode(spec.mode);
                }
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
