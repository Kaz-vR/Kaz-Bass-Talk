// Inside the plugin window (a WebView in the JUCE plugin) the UI talks to the C++
// engine instead of an AudioWorklet: the same calls as EngineHost, sent as JUCE
// events; the plugin answers with its parameters (host automation, program
// changes, a reopened window), the notes it plays and its output for the scope.

import { decodeDials, unpackWob } from './core/wobunit';
import { getParam, paramIndex, params, patchToArray, toEngineValue, validatePatch, type Patch, type ParamValue } from '../schema';
import { compileLoop, type Loop } from './core/sequencer';

interface JuceBackend {
  addEventListener(id: string, fn: (payload: unknown) => void): unknown;
  emitEvent(id: string, payload: unknown): void;
}
const juce = (): JuceBackend | undefined => (window as unknown as { __JUCE__?: { backend?: JuceBackend } }).__JUCE__?.backend;

/** True when the page runs inside the plugin window. */
export const inPlugin = (): boolean => !!juce();

/** What the plugin sends when the window opens or the host changes the whole patch. */
export interface PluginState {
  values: number[];
  name: string;
}
export interface PluginFeed {
  /** The whole patch (window opened, program change, state restored). */
  state(s: PluginState): void;
  /** Parameters the host changed (automation). */
  params(changes: [number, number][]): void;
  /** Notes the plugin is playing from the host's MIDI, and its mod wheel (-1: leave it). */
  notes(held: number[], wheel: number): void;
}

/** An AnalyserNode stand-in fed with the plugin's output. */
class PluginAnalyser {
  readonly fftSize = 4096;
  readonly frequencyBinCount = 2048;
  readonly context = { sampleRate: 48000 };
  private readonly buf = new Float32Array(4096);
  private readonly re = new Float32Array(4096);
  private readonly im = new Float32Array(4096);
  private readonly win = new Float32Array(4096);
  private readonly cos = new Float32Array(2048);
  private readonly sin = new Float32Array(2048);
  /** The smoothed magnitudes (as the browser's analyser, smoothingTimeConstant 0.6) and whether new samples came. */
  private readonly mag = new Float32Array(2048);
  private fresh = false;

  constructor() {
    const N = this.fftSize;
    for (let i = 0; i < N; i++) this.win[i] = 0.42 - 0.5 * Math.cos((2 * Math.PI * i) / N) + 0.08 * Math.cos((4 * Math.PI * i) / N);
    for (let k = 0; k < N / 2; k++) {
      this.cos[k] = Math.cos((-2 * Math.PI * k) / N);
      this.sin[k] = Math.sin((-2 * Math.PI * k) / N);
    }
  }

  feed(samples: Float32Array, sampleRate: number): void {
    this.context.sampleRate = sampleRate;
    const n = Math.min(samples.length, this.buf.length);
    if (n <= 0) return;
    this.buf.copyWithin(0, n);
    this.buf.set(samples.subarray(samples.length - n), this.buf.length - n);
    this.fresh = true;
  }

  getFloatTimeDomainData(out: Float32Array): void {
    out.set(this.buf.subarray(this.buf.length - out.length));
  }

  /**
   * dB magnitudes (Blackman window, radix-2 FFT, smoothed 0.6), as the AnalyserNode gives them. The FFT runs once
   * per batch of new samples, however many prints ask in a frame.
   */
  getFloatFrequencyData(out: Float32Array): void {
    if (this.fresh) {
      this.fresh = false;
      this.transform();
    }
    const m = this.mag;
    for (let i = 0; i < out.length; i++) out[i] = 20 * Math.log10(m[i] + 1e-12);
  }

  private transform(): void {
    const N = this.fftSize, re = this.re, im = this.im;
    for (let i = 0; i < N; i++) {
      re[i] = this.buf[i] * this.win[i];
      im[i] = 0;
    }
    for (let i = 1, j = 0; i < N; i++) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const half = len >> 1, step = N / len;
      for (let i = 0; i < N; i += len) {
        for (let k = 0; k < half; k++) {
          const cr = this.cos[k * step], ci = this.sin[k * step];
          const p = i + k, q = p + half;
          const tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
          re[q] = re[p] - tr;
          im[q] = im[p] - ti;
          re[p] += tr;
          im[p] += ti;
        }
      }
    }
    const m = this.mag;
    for (let i = 0; i < m.length; i++) m[i] = 0.6 * m[i] + 0.4 * (Math.hypot(re[i], im[i]) / N);
  }
}

/** The RUIN page's taps as the plugin sends them ("lt-ruin"): the shape EngineHost.ruinTaps gives. */
export interface PluginRuinTaps {
  spec: Float32Array[];
  rms: number[];
  peak: number[];
  binHz: number;
}

const b64 = (s: string): Uint8Array => {
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

/** Where a phase (0..1) will be `dt` seconds on at `rate` cycles a second. */
const ahead = (phase: number, rate: number, dt: number): number => {
  const p = phase + rate * dt;
  return p - Math.floor(p);
};

/** Engine values (schema order) → a patch, keeping the meta given. */
export function arrayToPatch(values: number[], meta: Patch['meta']): Patch {
  const patch: Record<string, unknown> = { meta };
  params.forEach((p, i) => {
    const v = values[i];
    if (v === undefined) return;
    patch[p.id] = p.type === 'enum' ? p.options![Math.round(v)] : p.type === 'bool' ? v > 0.5 : p.type === 'int' ? Math.round(v) : v;
  });
  return validatePatch(patch).patch;
}

const LAYERS = ['osc1', 'osc2', 'sub', 'noise', 'breath', 'texture'];
const mask = (names: string[]) => names.reduce((m, n) => (LAYERS.includes(n) ? m | (1 << LAYERS.indexOf(n)) : m), 0);

export class PluginHost {
  readonly analyser = new PluginAnalyser() as unknown as AnalyserNode;
  private wheelAt = -Infinity;
  /** The engine's live values (see LowTalkProcessor::live): cutoff, res, wobble phase, wobble filter, LFO phases ×4, values ×4, RUIN fc ×4, res ×4, LFO 5-6 phases and values. */
  private live: number[] = [];
  /**
   * The plugin sends the live values 60 times a second, the page draws at the screen's rate: between two packets
   * each LFO's phase moves on at the rate it was last seen moving, so a dot glides as in the prototype instead of
   * stepping (at most one packet's worth ahead; a jump, as a retrigger, is followed at once).
   */
  private liveAt = 0;
  private readonly lfoRate = new Float64Array(6);
  private readonly wobRate = new Float64Array(4);
  private lastLfo: number[] = [];
  private lastWob: (number | null)[] = [];
  /** RUIN's taps (only while its page shows: the page asks for them, see ruinTaps). */
  private ruinView: PluginRuinTaps | null = null;
  private ruinAsked = 0;

  constructor(feed: PluginFeed) {
    const b = juce()!;
    b.addEventListener('lt-state', (p) => feed.state(p as PluginState));
    b.addEventListener('lt-params', (p) => feed.params(p as [number, number][]));
    b.addEventListener('lt-live', (p) => {
      const { scope, rate, held, wheel, live } = p as { scope: string; rate: number; held: number[]; wheel: number; live?: number[] };
      if (live) this.takeLive(live);
      if (scope) (this.analyser as unknown as PluginAnalyser).feed(new Float32Array(b64(scope).buffer), rate);
      // The wheel the plugin plays, unless it's the on-screen wheel being moved right now.
      feed.notes(held, performance.now() - this.wheelAt < 500 ? -1 : wheel);
    });
    b.addEventListener('lt-ruin', (p) => {
      const { spec, rms, peak, binHz } = p as { spec: string; rms: number[]; peak: number[]; binHz: number };
      const bytes = b64(spec), bins = bytes.length / rms.length;
      const v = this.ruinView ?? { spec: rms.map(() => new Float32Array(bins)), rms: [], peak: [], binHz };
      // one byte per bin: half a dB a step, -127.5 … 0 dB
      v.spec.forEach((sp, k) => {
        for (let i = 0; i < bins; i++) sp[i] = bytes[k * bins + i] / 2 - 127.5;
      });
      v.rms = rms;
      v.peak = peak;
      v.binHz = binHz;
      this.ruinView = v;
    });
    this.send({ type: 'ready' });
  }

  /** A packet of live values: note how fast each LFO moved since the last one. */
  private takeLive(live: number[]): void {
    const now = performance.now() / 1000, dt = now - this.liveAt;
    const lfo = [4, 5, 6, 7, 20, 21].map((i) => live[i] ?? 0);
    const wob = [...unpackWob(live[2] ?? -1), ...unpackWob(live[3] ?? -1)];
    const rate = (a: number, b: number) => {
      const d = b - a - Math.round(b - a); // the shorter way round
      return dt > 0.004 && dt < 0.25 ? d / dt : 0;
    };
    lfo.forEach((p, i) => {
      const r = this.lastLfo.length ? rate(this.lastLfo[i], p) : 0;
      // a big jump is a retrigger or a new note: don't glide past it
      this.lfoRate[i] = Math.abs(r * dt) > 0.3 ? 0 : 0.5 * this.lfoRate[i] + 0.5 * r;
    });
    wob.forEach((p, i) => {
      const q = this.lastWob[i];
      const r = p !== null && q !== null && q !== undefined ? rate(q, p) : 0;
      this.wobRate[i] = Math.abs(r * dt) > 0.3 ? 0 : 0.5 * this.wobRate[i] + 0.5 * r;
    });
    this.lastLfo = lfo;
    this.lastWob = wob;
    this.liveAt = now;
    this.live = live;
  }

  /** How far past the last packet to glide (s): at most about one packet. */
  private since(): number {
    return Math.min(0.02, Math.max(0, performance.now() / 1000 - this.liveAt));
  }

  /** The RUIN page's taps right now (null until the first arrive); asking tells the plugin the page shows them. */
  ruinTaps(): PluginRuinTaps | null {
    const now = performance.now();
    if (now - this.ruinAsked > 250) {
      this.ruinAsked = now;
      this.send({ type: 'ruin' });
    }
    return this.ruinView;
  }

  private send(m: Record<string, unknown>): void {
    juce()?.emitEvent('lt', m);
  }

  /** Validate, clamp and send a whole patch (it becomes the plugin's parameters). */
  setPatch(input: unknown, _immediate = false): Patch {
    const { patch } = validatePatch(input);
    this.send({ type: 'patch', values: Array.from(patchToArray(patch)), name: String(patch.meta.name ?? '') });
    return patch;
  }

  setParam(id: string, value: ParamValue): void {
    const p = getParam(id);
    if (p) this.send({ type: 'param', index: paramIndex(id), value: toEngineValue(p, value) });
  }

  /** A key the DAW should have (space: play / stop): the plugin passes it on to the host's window. */
  hostKey(key: string, down: boolean): void {
    this.send({ type: 'key', key, down });
  }

  noteOn(note: number, velocity = 0.8): void {
    this.send({ type: 'noteOn', note, velocity });
  }

  noteOff(note: number): void {
    this.send({ type: 'noteOff', note });
  }

  pitchBend(value: number): void {
    this.send({ type: 'bend', value });
  }

  modWheel(value: number): void {
    this.wheelAt = performance.now();
    this.send({ type: 'wheel', value });
  }

  monitor(solo: string[], mute: string[]): void {
    this.send({ type: 'monitor', solo: mask(solo), mute: mask(mute) });
  }

  setLoop(loop: Loop | null): void {
    const c = loop ? compileLoop(loop) : null;
    this.send({ type: 'loop', bpm: c?.bpm ?? 120, length: c?.lengthBeats ?? 4, events: c ? Array.from(c.events.subarray(0, c.count * 4)) : [] });
  }

  play(): void {
    this.send({ type: 'play' });
  }

  stop(): void {
    this.send({ type: 'stop' });
  }

  panic(): void {
    this.send({ type: 'panic' });
  }

  async resume(): Promise<void> {}

  /** The newest voice's cutoff (Hz) and resonance, or null when nothing sounds. */
  liveFilter(): { cutoff: number; res: number } | null {
    const c = this.live[0];
    return c > 0 ? { cutoff: c, res: this.live[1] } : null;
  }

  /** Where each custom LFO is in its cycle (0..1), or null when it is off. */
  liveWobble(): (number | null)[] {
    const dt = this.since();
    return this.lastWob.length ? this.lastWob.map((p, i) => (p === null ? null : ahead(p, this.wobRate[i], dt))) : [null, null, null, null];
  }

  /** The dials the LFOs move right now: parameter index -> position in its 0..1 range. */
  liveDials(): Map<number, number> {
    return decodeDials(this.live[40] ?? 0, (k) => this.live[41 + k] ?? 0);
  }

  /** Each LFO's phase (0..1) and value (-1..1). */
  liveLfos(): { phase: number[]; value: number[] } {
    const dt = this.since();
    return { phase: [4, 5, 6, 7, 20, 21].map((i, k) => ahead(this.live[i] ?? 0, this.lfoRate[k], dt)), value: [8, 9, 10, 11, 22, 23].map((i) => this.live[i] ?? 0) };
  }

  /** Each RUIN phaser's left and right LFO, packed (-1 off). */
  livePhaser(): number[] {
    return [32, 33, 34, 35, 36, 37, 38, 39].map((i) => this.live[i] ?? -1);
  }

  /** Each GRIND stage's filter frequency (Hz, -1 off) and resonance. */
  liveGrind(): { fc: number[]; res: number[]; ph: number[] } {
    return { ph: this.livePhaser(), fc: [12, 13, 14, 15, 24, 25, 26, 27].map((i) => this.live[i] ?? -1), res: [16, 17, 18, 19, 28, 29, 30, 31].map((i) => this.live[i] ?? 0) };
  }
}
