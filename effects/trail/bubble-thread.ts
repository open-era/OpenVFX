import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, RngLike, Role } from '../../core/index.ts';
import { bubbleOrb, twinkleStar } from '../../shapes/bubble-thread.ts';

type Params = 'travel' | 'rise' | 'weave' | 'threadWidth' | 'glints' | 'glintSize' | 'bubbleSize' | 'dust';

/** Seconds: one gentle pass of a tiny bubble that leaves its thread behind. */
const DURATION = 2.4;
/** Share of the play over which the bubble glides from the start of the thread to its end. */
const GLIDE_START = 0.05;
const GLIDE_END = 0.68;
/** Share of the play over which the thread and its sparkles dissolve, leaving the frame empty. */
const FADE_START = 0.78;
const FADE_END = 0.94;
/** Share of the play at which the bubble swells and pops. */
const POP_START = 0.84;
const POP_END = 0.94;

interface Spark {
  /** Place along the thread (0 start .. 1 end); for a halo sparkle, ignored. */
  s: number;
  ox: number;
  oy: number;
  z: number;
  size: number;
  rate: number;
  phase: number;
  role: Role;
  rot: number;
  spin: number;
  /** Share of the play at which the thread reaches this star, or -1 for a sparkle orbiting the bubble. */
  born: number;
}

interface SparkState {
  sparks: Spark[];
}

/** Both the normal and the reduced-motion version share this builder; `calm` softens the weave and the twinkle. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  // Flat themes need a bolder stroke for the fine thread to read through ink and art pixels.
  const boost = flat ? (pixel ? 1.8 : 1.5) : 1;
  const travel = fx.p.travel * (calm ? 0.8 : 1);
  const rise = fx.p.rise * (calm ? 0.85 : 1);
  const weave = fx.p.weave * (calm ? 0.4 : 1);
  const threadW = fx.p.threadWidth;
  const glints = Math.max(2, Math.round(fx.p.glints));
  const glintSize = fx.p.glintSize;
  const bubbleR = fx.p.bubbleSize * (calm ? 0.95 : 1);
  const dust = Math.max(1, Math.round(fx.p.dust));
  // Seeded choices: the thread's S-wave phase and count, and the way halo sparkles turn.
  const phase = fx.rand.range(0, TAU);
  const waves = fx.rand.range(1.15, 1.75);
  const turn = fx.rand.sign();

  const A = travel / 2;
  const B = rise / 2;
  /** The thread's path in effect units; the tail starts at s = 0 and the bubble rides its head at s = glide(u). */
  const point = (s: number): [number, number] => {
    const t = clamp01(s);
    const env = Math.sin(Math.PI * t);
    return [-A + 2 * A * t, -B + 2 * B * t + weave * Math.sin(TAU * waves * t + phase) * env];
  };
  const glide = (u: number): number => ease.smooth(clamp01((u - GLIDE_START) / (GLIDE_END - GLIDE_START)));
  /** The share of the play at which the thread head first reaches s. */
  const arrive = (s: number): number => {
    let lo = GLIDE_START;
    let hi = GLIDE_END;
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (glide(mid) < s) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const fade = (u: number): number => 1 - ease.in(clamp01((u - FADE_START) / (FADE_END - FADE_START)));
  const pop = (u: number): number => 1 - ease.in(clamp01((u - POP_START) / (POP_END - POP_START)));

  // ---- 1. The fine continuous thread laid across the floor: a thin band growing from its pointed start behind the
  // bubble. Every main layer is in ground space, so the whole thread and bubble rotate with the world floor.
  const taper = (q: number): number => Math.pow(clamp01(q / 0.12), 0.7) * (0.55 + 0.45 * q);
  const bandW = (u: number): number => threadW * boost * k * fade(u) * (0.92 + 0.08 * Math.sin(u * TAU * 2 + phase));
  fx.ribbon({
    name: 'thread', space: 'ground', dur: DURATION, segments: 56, path: (s) => point(s),
    head: (u) => glide(u), tail: 0, width: bandW, taper, alpha: fade,
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.85 : 0.15,
  });
  // Hot core line riding the middle of the thread, brightest near the bubble.
  fx.ribbon({
    name: 'thread', space: 'ground', dur: DURATION, segments: 48, path: (s) => point(s),
    head: (u) => glide(u), tail: 0, width: (u) => bandW(u) * 0.42, taper, alpha: fade,
    color: ['primary', 'accent', 'core'], glow: soft ? 1 : 0.35,
  });

  // ---- 2. The single glinting bubble riding the head of the thread.
  const bubbleSize = (u: number): number => {
    const born = ease.outBack(clamp01(u / 0.08));
    const settle = 1 + 0.035 * Math.sin(u * TAU * 2.5 + phase);
    const swell = 1 + 0.16 * Math.sin(Math.PI * clamp01((u - 0.76) / 0.1));
    return bubbleR * 1.16 * k * born * settle * swell * pop(u);
  };
  const glintPulse = (u: number): number => 0.5 + 0.5 * Math.cos(u * TAU * (calm ? 1.5 : 3) + phase * 2);
  fx.shape(bubbleOrb, {
    name: 'bubble', space: 'ground', dur: DURATION, pos: (u) => point(glide(u)), size: bubbleSize,
    color: 'primary', color2: 'accent', color3: 'secondary', glow: soft ? 0.7 : 0,
    p: { glint: glintPulse, rim: 0.13, aura: soft ? 0.42 : 0 },
  });
  // Birth sparkle where the bubble appears and the small star that pops where it ends.
  const startAt = point(0);
  const endAt = point(1);
  fx.shape(twinkleStar, {
    name: 'bubble', space: 'ground', at: 0, dur: 0.42, pos: startAt,
    size: (u) => glintSize * 1.25 * k * keys([0, 0.1], [0.2, 1], [0.55, 0.58], [1, 0])(u),
    color: 'core', color2: 'accent', glow: soft ? 0.9 : 0.1,
  });
  fx.shape(twinkleStar, {
    name: 'bubble', space: 'ground', at: DURATION * 0.86, dur: 0.3, pos: endAt,
    size: (u) => glintSize * 1.7 * k * keys([0, 0.35], [0.28, 1.05], [1, 0])(u),
    color: 'accent', color2: 'core', glow: soft ? 0.9 : 0.1,
  });

  // ---- 3. Sparkle stars: twinkles strung along the thread as the bubble passes, and a few turning round the bubble.
  const sparkleSize = pixel ? 0.72 : soft ? 1.25 : 1;
  fx.sim<SparkState>({
    name: 'sparkles', space: 'ground',
    init(rng: RngLike): SparkState {
      const stars: Spark[] = [];
      const roles: readonly Role[] = ['accent', 'core', 'primary'];
      for (let i = 0; i < glints; i++) {
        const s = clamp01((i + 0.5 + rng.range(-0.38, 0.38)) / glints);
        const ang = rng.angle();
        const rad = rng.range(0.015, 0.12) * (0.6 + 0.4 * k);
        stars.push({
          s, ox: Math.cos(ang) * rad, oy: Math.sin(ang) * rad, z: rng.range(0.01, 0.16),
          size: glintSize * sparkleSize * rng.range(0.55, 1.05),
          rate: (calm ? 0.6 : 1) * rng.range(0.8, 1.35),
          phase: rng.next(),
          role: i % 3 === 0 ? 'core' : roles[rng.int(2)] ?? 'accent',
          rot: rng.range(0, Math.PI / 2),
          spin: (calm ? 0.2 : 1) * rng.range(-1.3, 1.3) * turn,
          born: arrive(s),
        });
      }
      const halo = Math.max(3, Math.round(4 + glints * 0.3));
      for (let i = 0; i < halo; i++) {
        stars.push({
          s: 1, ox: 0, oy: 0, z: rng.range(0.04, 0.22),
          size: glintSize * sparkleSize * rng.range(0.42, 0.78),
          rate: (calm ? 0.55 : 1) * rng.range(0.9, 1.7),
          phase: rng.next(),
          role: i % 2 === 0 ? 'core' : 'accent',
          rot: rng.range(0, Math.PI / 2),
          spin: (calm ? 0.15 : 1) * rng.range(-1.8, 1.8) * turn,
          born: -1,
        });
      }
      return { sparks: stars };
    },
    step() {},
    draw(state, pen, t, io) {
      const u = clamp01(t / DURATION);
      const end = fade(u);
      if (end <= 0.003) return;
      const density = Math.max(0, Math.min(1, io.density));
      const out = clamp01((u - 0.86) / 0.08);
      const haloLive = ease.out(clamp01((u - 0.05) / 0.09)) * (1 - ease.in(out));
      const head = point(glide(u));
      state.sparks.forEach((sp, i) => {
        // Deterministic subset thinning for the game's density setting.
        if (density < 1 && ((((i + 1) * 2654435761) >>> 0) / 4294967296) >= density) return;
        let x: number;
        let y: number;
        let live: number;
        if (sp.born < 0) {
          if (haloLive <= 0.003) return;
          const ang = sp.phase * TAU + (calm ? 0.35 : 1) * u * TAU * (0.9 + 0.6 * Math.abs(sp.spin)) * (sp.spin >= 0 ? 1 : -1);
          const rad = bubbleR * (1.02 + 0.36 * Math.sin(u * TAU * 2 + sp.phase * 5));
          x = head[0] + Math.cos(ang) * rad;
          y = head[1] + Math.sin(ang) * rad;
          live = haloLive;
        } else {
          if (u < sp.born) return;
          const age = (u - sp.born) * DURATION;
          const p = point(sp.s);
          x = p[0] + sp.ox + Math.sin(t * 1.7 + sp.phase * TAU) * 0.012;
          y = p[1] + sp.oy + 0.02 * age + Math.sin(t * 1.3 + sp.phase * TAU) * 0.012;
          live = ease.out(clamp01(age / 0.1));
        }
        const tw = 0.5 + 0.5 * Math.cos((t * sp.rate + sp.phase) * TAU);
        const pulse = 0.22 + 0.78 * tw * tw;
        const size = sp.size * k * pulse * live * end;
        if (size < 0.006) return;
        pen.mark({
          x, y, z: sp.z, size, sprite: 'flare', color: sp.role, alpha: 1,
          rot: pixel ? 0 : sp.rot + t * sp.spin, glow: soft ? 1 : 0.12,
        });
      });
    },
  });

  // ---- 4. Loose sparkle dust hanging in the volume around the thread (3D emission through a box around the path).
  const boxW = Math.max(0.4, travel * 1.04);
  const boxH = Math.max(0.3, rise + weave * 0.6 + 0.12);
  fx.field({
    name: 'dust', space: 'ground', sprite: 'mote', count: Math.round(dust * fx.intensity),
    at: DURATION * 0.05, emit: DURATION * 0.5, life: [0.5, 0.95],
    from3d: { shape: 'box', w: boxW, h: boxH, d: 0.4, at: [0, 0, 0.2] },
    speed: [0.02, 0.14], gravity: -0.1, drag: 1.6,
    flow: { strength: calm ? 0.05 : 0.12, scale: 0.45, scroll: 0.8, z: 0.1 },
    size: [0.015, 0.036],
    sizeOver: keys([0, 0.22], [0.28, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    alphaOver: soft ? keys([0, 0.2], [0.28, 0.85], [0.66, 0.7], [1, 0]) : 1,
    glow: soft ? 1 : 0.15,
  });

  // ---- Sound: a soft shimmer as the bubble appears and a light pop as it goes.
  fx.sound('shimmer', { at: 0.04, volume: 0.4, pitch: 1.2 });
  fx.sound('pop', { at: DURATION * 0.86, volume: 0.32, pitch: 1.3 });
}

export default defineEffect({
  id: 'trail.bubble-thread',
  title: 'Sparkling bubble thread',
  category: 'trail',
  use: 'A tiny glinting bubble drifts across the scene trailing a fine sparkling thread: play it for a wand, a pick-up or a quiet ambient moment, near the ground or in the air.',
  find: {
    en: ['sparkling bubble thread', 'bubble trail', 'bubble thread', 'glinting bubble', 'tiny bubble trail', 'soap bubble trail', 'bubble wake', 'fairy thread'],
    zh: ['闪亮泡泡丝线', '泡泡拖尾', '气泡丝线', '小泡泡拖尾', '闪光泡泡', '泡泡光丝'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 0.95,
  extentMax: 1.45,
  kind: 'trail',
  objects: [],
  params: {
    travel: { default: 1.15, min: 0.5, max: 1.75, about: 'Distance the bubble glides across the scene in units.' },
    rise: { default: 0.85, min: 0.25, max: 1.45, about: 'How far the bubble climbs along the thread in units.' },
    weave: { default: 0.26, min: 0, max: 0.45, about: 'Amplitude of the thread\'s S-wave in units; 0 glides a straight diagonal.' },
    threadWidth: { default: 0.05, min: 0.022, max: 0.1, about: 'Width of the fine thread at the bubble in units.' },
    glints: { default: 18, min: 6, max: 36, about: 'Sparkle stars strung along the thread; rounded to a whole number.' },
    glintSize: { default: 0.11, min: 0.06, max: 0.19, about: 'Size of each twinkle star in units.' },
    bubbleSize: { default: 0.22, min: 0.13, max: 0.36, about: 'Radius of the glinting bubble in units.' },
    dust: { default: 46, min: 16, max: 120, about: 'Tiny sparkle motes floating around the thread; rounded to a whole number.' },
  },
  variants: {
    glitter: { about: 'A generous sparkle: many more, larger twinkle stars and a fuller dust cloud around the thread.', params: { glints: 34, glintSize: 0.16, dust: 110 } },
    wisp: { about: 'A bare fine thread with only a few tiny sparkles, quiet and minimal.', params: { glints: 6, glintSize: 0.07, dust: 16, threadWidth: 0.03 } },
    wide: { about: 'A wider S-weave with a bigger bubble and a bolder thread for larger characters.', scale: 1.25, params: { weave: 0.44, bubbleSize: 0.34, threadWidth: 0.08 } },
    quick: { about: 'A brisk dart along a short straight line, over in about a second.', speed: 1.6, params: { travel: 1.5, rise: 0.5, weave: 0.06, glints: 12 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
