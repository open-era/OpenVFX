import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'beats' | 'wave' | 'fade' | 'depth' | 'spread' | 'size' | 'curl' | 'thickness';

/** The loop's length in seconds: 2 s is a whole number of drawings at 12 and at 15 a second, and so is each of its thirds. */
const LOOP = 2;
/** Where in a beat the wave leaves the heart, and how much of the beat the wave and its afterglow have to cross the tracery. */
const START = 0.1;
const TRAVEL = 0.78;
/** The longest afterglow in units: the wave is paced so that even this has left the last vessel before the beat ends. */
const FADE_MAX = 4;
/** Points along each vessel. */
const STEPS = 14;
/** Half-size, in units, that the tracery is scaled to fit, at `size` 1. */
const FIT = 2.1;

/** One vessel: a short curved run of points in space, and where along the route from the heart it starts. */
interface Vessel {
  pts: readonly Vec3[];
  cum: readonly number[];
  len: number;
  /** Distance from the heart to the start of this vessel, along the vessels. */
  d0: number;
  level: number;
}

/** The point a share `s` (0..1) of the way along a vessel, by length. */
function along(v: Vessel, s: number): Vec3 {
  const target = clamp01(s) * v.len;
  let i = 1;
  while (i < v.cum.length - 1 && (v.cum[i] ?? 0) < target) i += 1;
  const a = v.pts[i - 1] ?? [0, 0, 0];
  const b = v.pts[i] ?? a;
  const c0 = v.cum[i - 1] ?? 0;
  const c1 = v.cum[i] ?? c0;
  const t = c1 > c0 ? (target - c0) / (c1 - c0) : 0;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Grows the tracery from the heart at the top: a trunk, and at each level a vessel that carries on and a side vessel. */
function grow(fx: Fx<Params>): { vessels: readonly Vessel[]; heart: Vec3; reach: number } {
  const depth = Math.round(fx.p.depth);
  const spread = fx.p.spread;
  const curl = fx.p.curl;
  const raw: { pts: Vec3[]; level: number; parent: number; atStep: number }[] = [];
  const make = (from: Vec3, ang: number, len: number, level: number, parent: number, atStep: number, zPitch: number): void => {
    const wob = curl * len * 0.16 * fx.rand.sign();
    const freq = fx.rand.range(0.9, 1.7);
    const zWob = (0.1 + curl * 0.22) * len * fx.rand.sign();
    const zFreq = fx.rand.range(0.75, 1.45);
    const pts: Vec3[] = [];
    for (let i = 0; i <= STEPS; i += 1) {
      const t = i / STEPS;
      // Sideways swing that is nil at the start (so a branch leaves its parent cleanly) and grows toward the tip.
      const env = Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) * t;
      const side = wob * Math.sin(t * freq * Math.PI * 2) * env;
      const zSide = zWob * Math.sin(t * zFreq * Math.PI * 2) * env;
      pts.push([
        from[0] + Math.cos(ang) * len * t - Math.sin(ang) * side,
        from[1] + Math.sin(ang) * len * t + Math.cos(ang) * side,
        from[2] + zPitch * len * t + zSide,
      ]);
    }
    const idx = raw.length;
    raw.push({ pts, level, parent, atStep });
    if (level >= depth) return;
    const end = pts[STEPS] ?? from;
    const turn = fx.rand.sign();
    const zTurn = fx.rand.sign();
    // The vessel that carries on, bending a little the other way, and a side vessel springing from part way along.
    make(
      end,
      ang - turn * spread * fx.rand.range(0.2, 0.5),
      len * fx.rand.range(0.8, 0.92),
      level + 1,
      idx,
      STEPS,
      Math.max(-0.9, Math.min(0.9, zPitch - zTurn * spread * fx.rand.range(0.32, 0.62))),
    );
    const f = fx.rand.range(0.4, 0.68);
    const k = Math.min(STEPS, Math.max(1, Math.round(f * STEPS)));
    make(
      pts[k] ?? end,
      ang + turn * spread * fx.rand.range(0.75, 1.15),
      len * fx.rand.range(0.68, 0.85),
      level + 1,
      idx,
      k,
      Math.max(-0.9, Math.min(0.9, zPitch + zTurn * spread * fx.rand.range(0.55, 0.95))),
    );
  };
  make([0, 0, 0], -Math.PI / 2 + fx.rand.range(-0.12, 0.12), 1.0, 0, -1, 0, fx.rand.range(-0.28, 0.28));

  // Fit the whole tracery in a square of half-size FIT x size, centred, whatever the depth, spread and curl.
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; let maxZ = 0;
  for (const b of raw) for (const p of b.pts) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    maxZ = Math.max(maxZ, Math.abs(p[2]));
  }
  const k = (FIT * fx.p.size) / Math.max(1e-3, (x1 - x0) / 2, (y1 - y0) / 2);
  const zk = Math.min(k, (FIT * fx.p.size * 0.72) / Math.max(1e-3, maxZ));
  const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
  let reach = 0;
  const vessels: Vessel[] = [];
  for (const b of raw) {
    const pts = b.pts.map((p): Vec3 => [(p[0] - cx) * k, (p[1] - cy) * k, p[2] * zk]);
    const cum = [0];
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1] ?? [0, 0, 0];
      const q = pts[i] ?? a;
      cum.push((cum[i - 1] ?? 0) + Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]));
    }
    const len = cum[STEPS] ?? 0;
    const parent = b.parent >= 0 ? vessels[b.parent] : undefined;
    const d0 = parent ? parent.d0 + (parent.cum[b.atStep] ?? 0) : 0;
    reach = Math.max(reach, d0 + len);
    vessels.push({ pts, cum, len, d0, level: b.level });
  }
  const first = vessels[0]?.pts[0] ?? [0, 0, 0];
  return { vessels, heart: first, reach };
}

/**
 * The tracery and its heartbeat. `calm` is the reduced-motion version: nothing travels; the whole tracery swells
 * and settles once a beat.
 */
function body(fx: Fx<Params>, calm: boolean): void {
  const beats = Math.max(1, Math.round(fx.p.beats));
  const P = LOOP / beats;
  const { vessels, heart, reach } = grow(fx);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // A pixel grid cannot draw a line thinner than a block, so nothing is drawn under about one block there.
  const least = pix ? 0.13 : 0.045;
  const widthOf = (level: number): number => Math.max(least, 0.22 * fx.p.thickness * 0.72 ** level);
  const wave = fx.p.wave;
  const tailLen = fx.p.fade;
  // The wave's speed in units per second: it, and its afterglow of FADE_MAX, cross the longest route in TRAVEL of a beat.
  const v = (reach + FADE_MAX) / (TRAVEL * P);
  // How far down the route the wave's head is, at layer time u.
  const x = (u: number): number => v * P * (u - START);
  const at = (d: number): number => START * P + d / v;
  const closing = { size: ramp(1, 0, ease.in), alpha: ramp(1, 0, ease.in) };

  // The tracery itself: thin vessels that taper toward their tips. Paler than the wave, never see-through in flat styles.
  for (const b of vessels) {
    // Each vessel swells a little as the wave passes through its middle.
    const mid = START + (b.d0 + b.len / 2) / (v * P);
    const w = widthOf(b.level);
    fx.ribbon({
      name: 'vessels', dur: P, path: (s) => along(b, s), head: 1, tail: 0,
      width: (u) => w * (1 + 0.45 * Math.exp(-(((u - mid) / 0.1) ** 2))), taper: (q) => 1 - 0.4 * q,
      color: ['secondary', 'secondary', 'accent'], alpha: flat ? 1 : 0.7, glow: 0.4, segments: 10, close: closing,
    });
  }

  if (!calm) {
    // The comet tail the wave leaves: dimmer, longer, running down the vessels behind the bright wave.
    if (tailLen > 0.02) {
      for (const b of vessels) {
        fx.ribbon({
          name: 'afterglow', dur: P, path: (s) => along(b, s),
          head: (u) => clamp01((x(u) - b.d0) / b.len), tail: (u) => clamp01((x(u) - tailLen - b.d0) / b.len),
          width: widthOf(b.level) * 1.25, taper: (q) => q ** 0.9,
          color: ['accent', 'accent', 'primary'], alpha: 0.8, glow: 0.7, segments: 10, close: closing,
        });
      }
    }
    // The bright wave itself.
    for (const b of vessels) {
      fx.ribbon({
        name: 'wave', dur: P, path: (s) => along(b, s),
        head: (u) => clamp01((x(u) - b.d0) / b.len), tail: (u) => clamp01((x(u) - wave - b.d0) / b.len),
        width: widthOf(b.level) * 1.05 + 0.03, taper: (q) => q ** 0.7,
        color: ['primary', 'primary', 'core'], alpha: 1, glow: 0.8, segments: 6, close: closing,
      });
    }
  } else {
    // Calm: the whole tracery brightens and thickens together on the beat, then settles.
    const swell = keys([0, 0], [0.12, 1], [0.5, 0.35], [1, 0]);
    for (const b of vessels) {
      fx.ribbon({
        name: 'wave', dur: P, path: (s) => along(b, s), head: 1, tail: 0,
        width: (u) => widthOf(b.level) * (0.8 + 1.4 * swell(u)), taper: (q) => 1 - 0.4 * q,
        color: ['primary', 'core'], alpha: 1, glow: 0.8, segments: 10, close: closing,
      });
    }
  }

  // A small flare where the wave arrives at the end of each vessel (a fork, or a tip).
  if (!calm) {
    for (const b of vessels) {
      const t = at(b.d0 + b.len);
      const end = b.pts[STEPS] ?? heart;
      if (t < P * 0.97) fx.sprites({
        name: 'flares', sprite: 'mote', at: t, dur: P - t, count: Math.max(1, Math.round(2 * n)), emit: 0.04, life: [0.28, 0.4],
        from: { shape: 'disc', r: 0.04 + 0.04 * (3 - Math.min(3, b.level)), at: [end[0], end[1]] }, speed: [0.05, 0.3],
        depthOffset: (p) => end[2] + (p.r[3] - 0.5) * 0.2 * p.u,
        size: [0.09 / fx.look.chunk, 0.14 / fx.look.chunk], sizeOver: ramp(1, 0.2, ease.out), color: ['core', 'accent'], alpha: 0.9, alphaOver: fall(0.3), glow: 1,
        close: closing,
      });
    }
  }

  // The heart: a swelling disc where the wave starts, and a ring that opens from it on each beat.
  fx.shape(disc, {
    name: 'heart', dur: P, pos: heart, size: keys([0, 0.2], [0.08, 0.5], [0.22, 0.3], [0.5, 0.25], [1, 0.2]),
    color: 'primary', color2: 'core', alpha: keys([0, 0.5], [0.08, 1], [0.3, 0.7], [1, 0.45]), glow: 0.9, close: closing,
    p: { radius: 0.8, bloom: 1 },
  });
  fx.shape(ring, {
    name: 'heart', at: 0, dur: P * 0.45, pos: heart, size: ramp(0.35, 0.8, ease.outCubic),
    color: 'accent', color2: 'primary', alpha: fall(0.15, ease.out), glow: 0.7, close: closing,
    p: { radius: ramp(0.3, 0.95, ease.outCubic), width: ramp(0.2, 0.04, ease.out), bloom: 1 },
  });
  fx.sound('pop', { volume: 0.25, pitch: 0.5, loop: false });
}

export default defineEffect({
  id: 'ambient.anatomy',
  title: 'The Body Inside and Out',
  category: 'ambient',
  kind: 'pathpulse',
  objects: [],
  use: 'A living body shown from within: a heart that beats and a branching tracery of vessels it sends light down. Play it centred on the organ or limb; stop it when the scene ends.',
  find: {
    en: ['heartbeat', 'pulse', 'blood vessels', 'veins', 'arteries', 'anatomy', 'circulation', 'capillaries', 'life signs', 'x-ray body'],
    zh: ['心跳', '脉搏', '血管', '静脉', '动脉', '解剖', '血液循环', '毛细血管'],
  },
  events: ['buff.regen', 'player.lowhealth'],
  timing: 'loop',
  duration: LOOP,
  release: 0.5,
  extent: 3,
  extentMax: 4.1,
  params: {
    beats: { default: 1, min: 1, max: 3, about: 'Heartbeats in each 2 second loop, a whole number: 1 a slow beat every 2 s, 3 a quick one every two thirds of a second.' },
    wave: { default: 1.6, min: 0.3, max: 2.5, about: 'Length of the bright ribbon of light riding down the vessels, in units.' },
    fade: { default: 2.2, min: 0, max: FADE_MAX, about: 'Length of the dimmer afterglow that trails the wave and fades out before the next beat; 0 for none.' },
    depth: { default: 2, min: 1, max: 3, about: 'How many times the vessels fork, a whole number: 1 a few branches, 3 a dense tracery.' },
    spread: { default: 1, min: 0.5, max: 1.5, about: 'How widely the vessels fan out at each fork, in radians.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Overall size of the tracery: its half-width is 2.1 units at 1.' },
    curl: { default: 0.5, min: 0, max: 1, about: 'How much each vessel winds: 0 draws straight lines, 1 meandering curves.' },
    thickness: { default: 1, min: 0.7, max: 2, about: 'Width of the vessels, and of the wave that rides them: 0.7 fine threads, 2 heavy arteries.' },
  },
  variants: {
    capillary: {
      about: 'A fine web of thin vessels with a short, quick wave.',
      colors: ['#ff6b8a', '#a8203f', '#ffd0d9'], params: { depth: 3, thickness: 0.7, wave: 0.5, fade: 1.2, curl: 0.85 },
    },
    artery: {
      about: 'A few thick arteries with a long, strong wave and a slow, heavy beat.',
      colors: ['#ff2a2a', '#8f0f1c', '#ffb199'], params: { depth: 1, thickness: 1.9, wave: 2, fade: 3.2, curl: 0.2 },
    },
    neural: {
      about: 'A cold blue nerve net firing in a quick flutter.',
      colors: ['#4ac8ff', '#2548d6', '#d7f2ff'], params: { beats: 3, curl: 0.9, spread: 1.5, wave: 0.7, fade: 1 },
    },
    toxic: {
      about: 'A sickly green tracery with a slow, trailing pulse.',
      colors: ['#9dff2e', '#2f7a12', '#e8ff9a'], speed: 0.8, params: { fade: 3.6, curl: 0.7 }, parts: { flares: { off: true } },
    },
    mini: {
      about: 'A small, tight tracery for a slot or a badge.',
      scale: 0.7, params: { depth: 2, thickness: 1.9, wave: 0.8 },
    },
    leafVeins: {
      about: 'Branching emerald leaf veins with a soft glowing pulse flowing along the ribs.',
      colors: ['#24e058', '#156e32', '#7cff8a'], glow: 1.3,
      params: { depth: 3, spread: 1.1, curl: 0.3, thickness: 1.15, wave: 2.2, fade: 2.6 },
      parts: { heart: { off: true }, flares: { off: true } },
    },
  },
  source: 'anatomy/pulse-down-a-thread',
  build(fx) {
    body(fx, false);
  },
  reduced(fx) {
    body(fx, true);
  },
});
