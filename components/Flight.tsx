"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Wind,
  Clock3,
  LogOut,
  MapPin,
  Check,
  Scissors,
} from "lucide-react";
import { arena, winds } from "../game/art";
import { areaName, cities, modes } from "../game/catalog";
import { audio } from "../game/audio";
import { FlightControls, type Control } from "../game/input";
import {
  type MatchTransport,
  timed,
  type MatchSpec,
  type MatchState,
} from "../game/rules";
import { FlightGuide, lessons } from "../game/guide";
import type { Profile } from "../game/profile";
import {
  backdrop,
  scaleCanvas,
  loadRoof,
  roofPaint,
  type Surface,
} from "./Canvas";
interface Props {
  surface: Surface;
  spec: MatchSpec;
  match: MatchTransport;
  loadout: Profile["loadout"];
  paused: boolean;
  onEnd: (s: MatchState) => void;
  onGuide: (complete: boolean) => void;
  onLearned: () => void;
  onExit: () => void;
}
export default function Flight({
  surface,
  spec,
  match: transport,
  loadout,
  paused,
  onEnd,
  onGuide,
  onLearned,
  onExit,
}: Props) {
  const [controls] = useState(() => new FlightControls());
  const trial = transport instanceof FlightGuide ? transport : null;
  const [hud, setHud] = useState(() => transport.snapshot());
  const [progress, setProgress] = useState(() => trial?.lesson());
  const loadoutRef = useRef(loadout);
  useEffect(() => {
    loadoutRef.current = loadout;
  }, [loadout]);
  useEffect(() => {
    const el = surface.current!;
    let view = scaleCanvas(el),
      bg = backdrop(view.w, view.h, view.dpr, spec.location, false);
    let frame = 0,
      last = 0,
      hudAt = 0,
      reelAt = 0,
      accumulator = 0;
    let live = true;
    let painted: HTMLImageElement | undefined;
    function paintRoof() {
      if (!painted) return;
      const c = bg.getContext("2d")!;
      roofPaint(c, painted, view.w, view.h, spec.location);
    }
    void loadRoof(spec.location.city)
      .then((image) => {
        if (live) {
          painted = image;
          paintRoof();
          render(transport.snapshot());
        }
      })
      .catch(() => {});
    const render = (s: MatchState) => {
      const { c, w, h } = view;
      c.drawImage(bg, 0, 0, w, h);
      winds(c, w, h, s.time, s.wind);
      arena(c, w, h, s, loadoutRef.current);
    };
    const observer = new ResizeObserver(() => {
      view = scaleCanvas(el);
      bg = backdrop(view.w, view.h, view.dpr, spec.location, false);
      paintRoof();
      render(transport.snapshot());
    });
    observer.observe(el);
    const unbind = paused ? () => {} : controls.listen();
    audio.flight(!paused);
    const visibility = () => {
      last = 0;
      controls.clear();
    };
    document.addEventListener("visibilitychange", visibility);
    function tick(now: number) {
      if (!last) last = now;
      if (!paused && !document.hidden) {
        accumulator += Math.min(
          (now - last) / 1000,
          timed(spec.mode) ? 90 : 0.25,
        );
        const input = controls.read();
        if (input.line && now - reelAt > 220) {
          audio.cue("reel");
          reelAt = now;
        }
        while (accumulator >= 1 / 60) {
          const old = transport.snapshot(),
            previousLesson = trial?.lesson(),
            s = transport.step(input, 1 / 60);
          accumulator -= 1 / 60;
          if (s.event && !old.event) audio.cue(s.event);
          const lesson = trial?.lesson();
          if (lesson && lesson !== previousLesson) {
            setProgress(lesson);
            if (lesson.phase === "complete") onLearned();
          }
          if (s.finished) {
            render(s);
            setHud(s);
            onEnd(s);
            return;
          }
        }
      }
      last = now;
      const s = transport.snapshot();
      render(s);
      if (now - hudAt >= 75) {
        setHud(s);
        hudAt = now;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      unbind();
      audio.flight(false);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [spec, controls, transport, paused, onEnd, onLearned, surface, trial]);
  const isGuide = spec.mode === "guide",
    solo = spec.mode === "free",
    name = isGuide
      ? "Flight playground"
      : modes[spec.mode as keyof typeof modes].name;
  const tension = Math.round(hud.player.tension * 100),
    cut = Math.min(100, Math.round(hud.player.progress * 100));
  const msg = hud.lost
    ? hud.event === "snap"
      ? hud.lost === "player"
        ? "Your line snapped!"
        : "Rival line snapped!"
      : hud.lost === "rival"
        ? "You cut the rival!"
        : "Rival cut your line!"
    : hud.cross
      ? "Strings crossed"
      : solo
        ? "Open sky"
        : "Cross the rival’s string";
  const lesson = progress ? lessons[progress.index] : null;
  const complete = progress?.phase === "complete";
  const checked = progress?.phase === "checked";
  const icons = {
    left: ArrowLeft,
    right: ArrowRight,
    pull: ArrowUp,
    release: ArrowDown,
    cut: Scissors,
  };
  const cutControl =
    hud.player.tension < 0.47
      ? "pull"
      : hud.player.tension > 0.75
        ? "release"
        : hud.cross
          ? null
          : "right";
  const target =
    complete || checked
      ? null
      : lesson?.control === "cut"
        ? cutControl
        : lesson?.control;
  const cutHint = hud.lost
    ? "Your kite will relaunch. Try crossing the strings again."
    : cutControl === "pull"
      ? "Pull in until tension reaches the green band, then steer across the blue kite."
      : cutControl === "release"
        ? "Let out a little line to bring tension back into the green band."
        : hud.cross
          ? "Strings crossed. Keep tension in the green band until the meter fills."
          : lesson?.instruction;
  const hint = progress?.releaseFirst
    ? "Release the held control, then try it again."
    : lesson?.control === "cut"
      ? cutHint
      : lesson?.instruction;
  const pad = (action: Control, label: string, icon: React.ReactNode) => (
    <button
      key={action}
      type="button"
      className={"pad" + (target === action ? " pad-target" : "")}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        controls.press(e.pointerId, action);
      }}
      onPointerUp={(e) => controls.release(e.pointerId)}
      onPointerCancel={(e) => controls.release(e.pointerId)}
      onLostPointerCapture={(e) => controls.release(e.pointerId)}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
  return (
    <section className="flight">
      <div className="section-head">
        <div>
          <div className="eyebrow">
            <MapPin size={13} />
            {cities[spec.location.city].name} / {areaName(spec.location)}
          </div>
          <h1>
            {name}
            {spec.mode === "preview" ? " preview" : ""}
          </h1>
        </div>
        {!isGuide && (
          <button className="outline" onClick={onExit}>
            <LogOut size={16} /> Exit flight
          </button>
        )}
      </div>
      {progress && lesson && (
        <aside className="trial-coach" aria-label="Practice lesson">
          <div className="trial-heading">
            <span>Flight school</span>
            <span>
              {complete
                ? lessons.length + " / " + lessons.length
                : "Step " + (progress.index + 1) + " of " + lessons.length}
            </span>
          </div>
          <ol className="trial-track" aria-label="Lesson progress">
            {lessons.map((item, i) => {
              const done =
                complete ||
                i < progress.index ||
                (i === progress.index && checked);
              const Icon = done ? Check : icons[item.control];
              return (
                <li
                  key={item.control}
                  data-state={
                    done ? "done" : i === progress.index ? "current" : "pending"
                  }
                  aria-current={
                    i === progress.index && !done ? "step" : undefined
                  }
                  aria-label={item.title + (done ? " complete" : "")}
                >
                  <Icon aria-hidden="true" />
                </li>
              );
            })}
          </ol>
          <div className="trial-main">
            <div role="status" aria-live="polite" aria-atomic="true">
              <h2>
                {complete
                  ? "Guide complete"
                  : checked
                    ? lesson.title + " complete"
                    : lesson.title}
              </h2>
              <p>
                {complete
                  ? "You cut the practice kite and completed all five steps."
                  : checked
                    ? "Next · " + lessons[progress.index + 1].title
                    : hint}
              </p>
            </div>
            <button
              className={complete ? "primary" : "outline"}
              onClick={() => onGuide(complete)}
            >
              {complete ? "Continue" : "Skip guide"}
            </button>
          </div>
        </aside>
      )}
      <div className="arena">
        <div className="arena-top">
          <span className="sky-chip">
            <Wind size={16} />
            {hud.wind < 0 ? "← W" : "E →"} ·{" "}
            {Math.round(5 + Math.abs(hud.wind) * 12)} km/h
          </span>
          <span className="sky-chip">
            <Clock3 size={14} />
            {timed(spec.mode) ? Math.ceil(90 - hud.time) + "s" : "Untimed"}
          </span>
        </div>
        {!isGuide && (
          <div className="sky-notice" role="status">
            {msg}
          </div>
        )}
      </div>
      <div
        className={
          "flight-hud" +
          (lesson?.control === "pull" || lesson?.control === "release"
            ? " coach-tension"
            : "")
        }
      >
        <div>
          <span className="eyebrow">Tension · {tension}%</span>
          <div
            className="tension-meter"
            role="meter"
            aria-label="Line tension"
            aria-valuenow={tension}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <i style={{ left: tension + "%" }} />
          </div>
          <small>
            {tension > 90
              ? "Snap risk! Let line out"
              : tension > 75
                ? "Too tight"
                : tension < 47
                  ? "Slack · pull in"
                  : "In the cut band"}{" "}
            · Target 47–75%
          </small>
        </div>
        <div>
          <span className="eyebrow">Cut progress · {cut}%</span>
          <progress aria-label="Your cut progress" max="100" value={cut} />
          <small>
            {solo
              ? "Free flight"
              : "Rival progress · " +
                Math.min(100, Math.round(hud.rival.progress * 100)) +
                "%"}
          </small>
        </div>
        <div>
          <span className="eyebrow">Score</span>
          <strong className="score">
            {hud.scores[0]} <em>–</em> {hud.scores[1]}
          </strong>
          <small>
            You / {spec.mode === "preview" ? "Simulated guest" : "Rival"}
          </small>
        </div>
      </div>
      <div className="pads">
        <div>
          {pad("left", "Steer left", <ArrowLeft />)}
          {pad("right", "Steer right", <ArrowRight />)}
        </div>
        <div>
          {pad("pull", "Pull in", <ArrowUp />)}
          {pad("release", "Let out", <ArrowDown />)}
        </div>
      </div>
    </section>
  );
}
