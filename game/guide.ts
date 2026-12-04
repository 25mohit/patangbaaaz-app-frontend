import type { Control } from "./input";
import {
  advance,
  start,
  type FlightInput,
  type MatchSpec,
  type MatchState,
  type MatchTransport,
} from "./rules";

export interface Lesson {
  control: Control | "cut";
  title: string;
  instruction: string;
}
export const lessons: readonly Lesson[] = [
  {
    control: "left",
    title: "Steer left",
    instruction: "Hold A, ←, or the lit left control to turn your kite.",
  },
  {
    control: "right",
    title: "Steer right",
    instruction: "Hold D, →, or the lit right control to turn back.",
  },
  {
    control: "pull",
    title: "Pull in",
    instruction: "Hold W, ↑, or Pull in. Bring tension up to 60%.",
  },
  {
    control: "release",
    title: "Let out",
    instruction: "Hold S, ↓, or Let out. Ease tension down to 55%.",
  },
  {
    control: "cut",
    title: "Cut the practice kite",
    instruction:
      "Steer right past the blue kite to cross strings. Keep tension at 47–75% until the cut meter fills.",
  },
];
const neutral: FlightInput = { steer: 0, line: 0 };
const inputs: Record<Control, FlightInput> = {
  left: { steer: -1, line: 0 },
  right: { steer: 1, line: 0 },
  pull: { steer: 0, line: 1 },
  release: { steer: 0, line: -1 },
};
function pressed(control: Lesson["control"], input: FlightInput) {
  const required = control === "cut" ? inputs.right : inputs[control];
  return required.steer !== 0
    ? input.steer === required.steer
    : input.line === required.line;
}
export interface GuideProgress {
  index: number;
  phase: "trying" | "checked" | "complete";
  releaseFirst: boolean;
}

/** Each rehearsal runs the same fixed-step physics as a flight. Only the requested axis is introduced. */
export class FlightGuide implements MatchTransport {
  private state: MatchState;
  private progress: GuideProgress = {
    index: 0,
    phase: "trying",
    releaseFirst: false,
  };
  private held = 0;
  private feedbackTime = 0;
  private encounterStarted = false;
  constructor(private readonly spec: MatchSpec) {
    this.state = start({ ...spec, mode: "free" });
  }
  snapshot() {
    return this.state;
  }
  lesson() {
    return this.progress;
  }
  step(input: FlightInput, dt: number): MatchState {
    const { index, phase, releaseFirst } = this.progress;
    if (phase === "complete") {
      // Let the cut kite drift through the success screen.
      if (this.state.drift > dt) this.state = advance(this.state, neutral, dt);
      return this.state;
    }
    if (phase === "checked") {
      this.state = advance(this.state, neutral, dt);
      this.feedbackTime += dt;
      if (this.feedbackTime >= 0.8) {
        const next = index + 1;
        this.progress = {
          index: next,
          phase: "trying",
          releaseFirst: pressed(lessons[next].control, input),
        };
        this.held = 0;
        if (lessons[next].control === "cut") {
          const { tension, lineLength } = this.state.player;
          this.state = start(this.spec);
          this.state.player = { ...this.state.player, tension, lineLength };
        }
      }
      return this.state;
    }
    const control = lessons[index].control;
    const active = pressed(control, input);
    if (releaseFirst) {
      if (!active) this.progress = { ...this.progress, releaseFirst: false };
      return this.state;
    }
    if (control === "cut") {
      this.encounterStarted ||= active;
      if (!this.encounterStarted) return this.state;
      this.state = advance(this.state, input, dt);
      if (this.state.cuts > 0)
        this.progress = { index, phase: "complete", releaseFirst: false };
      return this.state;
    }
    this.state = advance(this.state, active ? inputs[control] : neutral, dt);
    if (active) {
      this.held += dt;
      const done =
        control === "pull"
          ? this.state.player.tension >= 0.6
          : control === "release"
            ? this.state.player.tension <= 0.55
            : this.held >= 0.16;
      if (done) {
        this.progress = { index, phase: "checked", releaseFirst: false };
        this.feedbackTime = 0;
      }
    }
    return this.state;
  }
}
