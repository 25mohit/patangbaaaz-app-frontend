import type { Settings } from "./profile";
export type LobbySound = "join" | "leave" | "ready" | "unready";
const lobbyNotes = {
  join: [660, 880],
  leave: [466, 294],
  ready: [740, 988],
  unready: [587, 440],
};
function instrumental(ctx: AudioContext) {
  const rate = 22050,
    beat = 0.39,
    length = 64 * beat,
    buffer = ctx.createBuffer(1, Math.round(rate * length), rate),
    samples = buffer.getChannelData(0);
  function pluck(
    note: number,
    when: number,
    duration: number,
    volume: number,
    bass = false,
  ) {
    const freq = 440 * 2 ** ((note - 69) / 12);
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate,
        phase = 2 * Math.PI * freq * t,
        env = Math.min(1, t / 0.008) * Math.exp(-t * (bass ? 3.8 : 5.4));
      const tone =
        Math.sin(phase) +
        0.34 * Math.sin(2 * phase + 0.7 * Math.exp(-t * 9)) +
        0.14 * Math.sin(3 * phase);
      samples[(Math.floor(when * rate) + i) % samples.length] +=
        volume * tone * env;
    }
  }
  const phrase = [62, 69, 74, 0, 72, 69, 67, 0, 65, 69, 67, 62, 0, 65, 67, 0];
  for (let i = 0; i < 64; i++) {
    const n = phrase[i % 16],
      root = [38, 41, 36, 43][Math.floor(i / 16)];
    if (n) {
      const note = n + (i >= 32 && i % 8 === 2 ? 5 : 0);
      pluck(note, i * beat, 1.25, 0.13);
      pluck(note, i * beat + 0.18, 0.75, 0.029);
    }
    if (i % 4 === 0) pluck(root, i * beat, 1.2, 0.17, true);
    if (i % 4 === 2) pluck(root + 12, i * beat, 0.6, 0.07, true);
    if (i % 2 === 0)
      for (let j = 0; j < rate * 0.13; j++) {
        const t = j / rate;
        samples[(Math.floor(i * beat * rate) + j) % samples.length] +=
          0.09 *
          Math.sin(2 * Math.PI * (81 * t + 1.6 * (1 - Math.exp(-t * 25)))) *
          Math.exp(-t * 29);
      }
  }
  return buffer;
}
class Sound {
  private ctx?: AudioContext;
  private music?: GainNode;
  private effects?: GainNode;
  private track?: AudioBufferSourceNode;
  private wind?: AudioBufferSourceNode;
  private windLevel?: GainNode;
  private settings: Settings = { muted: false, music: 0.45, effects: 0.65 };
  private flying = false;
  private nextLobbySound = 0;
  unlock = () => {
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(ctx.destination);
      this.effects = ctx.createGain();
      this.effects.gain.value = 0;
      this.effects.connect(ctx.destination);
      this.track = ctx.createBufferSource();
      this.track.buffer = instrumental(ctx);
      this.track.loop = true;
      this.track.connect(this.music);
      this.track.start();
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
        data = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = 0.97 * last + 0.03 * (Math.random() * 2 - 1);
        data[i] = last;
      }
      this.wind = ctx.createBufferSource();
      this.wind.buffer = noise;
      this.wind.loop = true;
      this.windLevel = ctx.createGain();
      this.windLevel.gain.value = 0;
      this.wind.connect(this.windLevel);
      this.windLevel.connect(this.effects);
      this.wind.start();
      this.configure(this.settings);
      this.flight(this.flying);
    }
    if (this.ctx.state !== "running") return this.ctx.resume().catch(() => {});
  };
  configure(s: Settings) {
    this.settings = s;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.music?.gain.setTargetAtTime(s.muted ? 0 : s.music * 0.7, now, 0.025);
    this.effects?.gain.setTargetAtTime(s.muted ? 0 : s.effects, now, 0.025);
  }
  flight(active: boolean) {
    this.flying = active;
    if (this.ctx)
      this.windLevel?.gain.setTargetAtTime(
        active ? 0.45 : 0,
        this.ctx.currentTime,
        0.12,
      );
  }
  coinSound() {
    // Web Audio can begin suspended after a registration redirect. Scheduled
    // notes start together when the next player gesture unlocks the context.
    if (!this.ctx) this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.effects || this.settings.muted) return;
    for (let i = 0; i < 10; i++) {
      const start = ctx.currentTime + 0.08 + i * 0.067;
      for (const harmonic of [1, 2.46]) {
        const tone = ctx.createOscillator(),
          gain = ctx.createGain();
        tone.frequency.value = (1120 + (i % 3) * 137) * harmonic;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.075 / harmonic, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
        tone.connect(gain);
        gain.connect(this.effects);
        tone.start(start);
        tone.stop(start + 0.1);
      }
    }
  }
  async lobbySounds(sounds: LobbySound[]) {
    if (this.settings.muted || !this.settings.effects) return;
    const received = performance.now();
    const resumed = this.unlock();
    const ctx = this.ctx;
    if (resumed) await resumed;
    // Discard old alerts if the browser only unlocks on a later interaction.
    if (
      !ctx ||
      ctx !== this.ctx ||
      ctx.state !== "running" ||
      !this.effects ||
      this.settings.muted ||
      !this.settings.effects ||
      performance.now() - received > 3000
    )
      return;
    for (const sound of sounds) {
      const [first, second] = lobbyNotes[sound];
      const start = Math.max(ctx.currentTime + 0.015, this.nextLobbySound);
      this.nextLobbySound = start + 0.5;
      for (const [offset, hz, duration] of [
        [0, first, 0.16],
        [0.14, second, 0.3],
      ]) {
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        const when = start + offset;
        tone.type = "triangle";
        tone.frequency.setValueAtTime(hz, when);
        gain.gain.setValueAtTime(0.001, when);
        gain.gain.exponentialRampToValueAtTime(0.25, when + 0.012);
        gain.gain.setValueAtTime(0.25, when + 0.055);
        gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
        tone.connect(gain);
        gain.connect(this.effects);
        tone.start(when);
        tone.stop(when + duration);
      }
    }
  }
  cue(
    kind: "reel" | "cut" | "snap" | "win" | "loss" | "draw" | "tick" | "launch",
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.effects || ctx.state !== "running") return;
    const notes = {
      tick: [520],
      launch: [1040],
      win: [392, 494, 587, 784],
      loss: [392, 330, 294, 196],
      draw: [330, 330],
      cut: [700, 1160],
      snap: [330, 115],
      reel: [165],
    }[kind];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        g = ctx.createGain(),
        start = ctx.currentTime + i * 0.095;
      osc.type = kind === "reel" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(hz, start);
      osc.frequency.exponentialRampToValueAtTime(
        hz * (kind === "cut" ? 1.4 : 0.85),
        start + 0.11,
      );
      g.gain.setValueAtTime(0.001, start);
      g.gain.exponentialRampToValueAtTime(
        kind === "reel" ? 0.06 : 0.2,
        start + 0.008,
      );
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(g);
      g.connect(this.effects!);
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }
  dispose() {
    this.nextLobbySound = 0;
    this.track?.stop();
    this.wind?.stop();
    void this.ctx?.close();
    this.ctx = undefined;
    this.flying = false;
  }
}
export const audio = new Sound();
