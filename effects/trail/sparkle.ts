import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'rate' | 'starSize' | 'fall' | 'life' | 'spread' | 'twinkle' | 'headGlow' | 'sweep';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
// Default sparkle life (2/3 s) divides the 2 s period into 3 exact cycles so seamless loops never jump.
const PERIOD = 2;
const DEFAULT_LIFE = 0.6667;
// Seconds the release takes after stop().
const RELEASE = 0.6;

/** Shared builder for the normal and reduced-motion versions; `calm` softens motion and removes rapid twinkling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { rate, starSize, fall: gravity, life, spread, twinkle, headGlow } = fx.p;
  const sweep = calm ? fx.p.sweep * 0.75 : fx.p.sweep;
  const liftH = sweep * 0.68;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  // Flat themes boost small marks by `chunk` (1.5-1.7); balance star and mote weights so four-point stars stay the hero
  // in every art style without bloating in toon or vanishing in neon.
  const starScale = (soft ? 1.5 : pixel ? 0.96 : 1.24) * starSize;
  const moteScale = (soft ? 1.22 : pixel ? 0.56 : 0.68) * starSize;
  const glintScale = (soft ? 1.25 : pixel ? 0.68 : 0.84) * starSize;

  // Built-in graceful figure-eight flight path for previews and standalone plays. Always stays at y >= 0 so a game's
  // floor placed below the origin holds every falling sparkle cleanly. At sweep 0 it stays at [0, 0] for follow/moveTo.
  fx.motion((age) => {
    const t = (age / PERIOD) * TAU;
    return [sweep * Math.sin(t), liftH * (0.5 + 0.5 * Math.sin(2 * t))];
  });

  // Shrink cleanly to zero within the first 40% of the release so flat themes show no ghosts or single-pixel stragglers.
  const shrinkOut = { size: keys([0, 1], [0.4, 0]) };
  const headClose = { size: keys([0, 1], [0.16, 1.22], [0.44, 0]) };

  // Live movement gate (0 standing still drops nothing; 1 full emission) and per-star twinkle.
  const twinkleEach = (phaseShift: number, depth: number) => (p: Particle): void => {
    const moving = clamp01(fx.input('moving', 1));
    if (p.r[3] >= moving) {
      p.size = 0;
      p.alpha = 0;
      return;
    }
    if (!calm) {
      const blinks = (0.75 + 0.55 * p.r[0]) * twinkle;
      const wave = 0.5 + 0.5 * Math.cos((p.u * blinks + p.r[1] + phaseShift) * TAU);
      p.size *= 1 - depth + depth * wave;
      if (soft) p.alpha *= 1 - depth * 0.55 + depth * 0.55 * wave;
    }
  };

  // ---- Soft short glow following right behind the moving head: short-lived world-space wisps that taper smoothly
  // behind the tip without drawing a hard ribbon band or detaching on stop().
  if (headGlow > 0) {
    const wakeLife = soft ? 0.2 : 0.16;
    fx.sprites({
      name: 'wake', sprite: 'mote', rate: (calm ? 20 : soft ? 38 : 30) * Math.min(1.5, n), life: [wakeLife * 0.7, wakeLife],
      from: { shape: 'disc', r: 0.03 * headGlow }, speed: [0.02, 0.08], drag: 4,
      size: [(soft ? 0.22 : pixel ? 0.065 : 0.075) * headGlow, (soft ? 0.34 : pixel ? 0.09 : 0.11) * headGlow],
      sizeOver: fall(0, ease.out), color: ['core', 'primary', 'secondary', 'secondary'],
      alpha: soft ? 0.44 : 1, alphaOver: flat ? fade(0.02, 0.25) : fall(0, ease.out),
      glow: soft ? 1 : 0.12, world: true, close: { size: keys([0, 1], [0.32, 0]) },
      depthOffset: (p: Particle) => Math.sin(p.i * 2.39996 + p.r[2] * TAU) * spread * 0.55,
      each: (p: Particle) => {
        const moving = clamp01(fx.input('moving', 1));
        if (p.r[3] >= moving) {
          p.size = 0;
          p.alpha = 0;
        }
      },
    });
  }

  // ---- Drifting stardust motes left behind in world space.
  fx.sprites({
    name: 'motes', sprite: 'mote', rate: rate * 0.75 * (calm ? 0.5 : 1) * n, life: [life * 0.55, life],
    from: { shape: 'disc', r: spread * 1.45 }, speed: [0.12, 0.55], drag: 2.5, gravity: gravity * 1.15,
    size: [0.07 * moteScale, 0.125 * moteScale], sizeOver: keys([0, 0.25], [0.14, 1], [0.75, 0.74], [1, 0]),
    color: ['secondary', 'secondary', 'primary'], alphaOver: flat ? fade(0.04, 0.2) : fade(0.06, 0.35),
    glow: soft ? 1 : 0.1, wobble: calm ? undefined : { amp: 0.05, freq: 3.5 },
    depthOffset: (p: Particle) => Math.sin(p.i * 2.39996 + p.r[2] * TAU) * spread * (1.1 + 1.5 * p.u),
    world: true, close: shrinkOut, each: twinkleEach(0.35, 0.3),
  });

  // ---- Smaller jewel-like accent glints scattered slightly wider along the trail.
  fx.sprites({
    name: 'glints', sprite: 'shard', rate: rate * 0.4 * (calm ? 0.55 : 1) * n, life: [life * 0.55, life],
    from: { shape: 'disc', r: spread * 1.5 }, speed: [0.14, 0.56], drag: 2.4, gravity: gravity * 0.85,
    size: [0.095 * glintScale, 0.16 * glintScale], sizeOver: keys([0, 0.2], [0.12, 1], [0.72, 0.78], [1, 0]),
    rot: [0, Math.PI / 2], spin: calm ? 0 : [-2.2, 2.2],
    color: ['accent', 'accent', 'secondary'], alphaOver: flat ? fade(0.04, 0.2) : fade(0.06, 0.35),
    glow: soft ? 0.95 : 0.1, world: true, close: shrinkOut, each: twinkleEach(0.6, 0.45),
    depthOffset: (p: Particle) => Math.cos(p.i * 2.39996 + p.r[1] * TAU) * spread * (1.15 + 1.55 * p.u),
  });

  // ---- Hero four-point twinkling stars dropped in world space behind the moving head.
  fx.sprites({
    name: 'stars', sprite: 'flare', rate: rate * 0.6 * (calm ? 0.55 : 1) * n, life: [life * 0.65, life],
    from: { shape: 'disc', r: spread }, speed: [0.12, 0.44], drag: 2.2, gravity,
    size: [0.15 * starScale, 0.29 * starScale], sizeOver: keys([0, 0.12], [0.09, 1.05], [0.22, 0.9], [0.75, 0.78], [1, 0]),
    rot: pixel ? 0 : [-0.2, 0.2], spin: calm || pixel ? 0 : [-1.0, 1.0],
    color: ['core', 'primary', 'accent'], alphaOver: flat ? fade(0.04, 0.2) : fade(0.05, 0.3),
    glow: soft ? 0.95 : 0.1, world: true, close: shrinkOut, each: twinkleEach(0, 0.48),
    depthOffset: (p: Particle) => Math.sin(p.i * 1.97 + p.r[2] * TAU) * spread * (1.05 + 1.4 * p.u),
  });

  // ---- Parting twinkle scatter when the trail stops: a few tiny stars drift off from the final spot.
  fx.sprites({
    name: 'stars', when: 'stop', sprite: 'flare', count: (calm ? 2 : 4) * n, emit: 0.04, life: [0.18, 0.24],
    from: { shape: 'disc', r: spread * 0.7 }, speed: [0.4, 1.1], drag: 3.5, gravity,
    size: [0.12 * starScale, 0.2 * starScale], sizeOver: keys([0, 0.4], [0.2, 1], [0.82, 0.5], [1, 0]),
    rot: pixel ? 0 : [-0.3, 0.3], color: ['core', 'accent'], alphaOver: flat ? fade(0.02, 0.15) : fade(0.04, 0.35),
    glow: soft ? 0.95 : 0.1, world: true,
    depthOffset: (p: Particle) => Math.cos(p.i * 1.97 + p.r[1] * TAU) * spread * (0.9 + 1.3 * p.u),
  });

  // ---- Moving head: soft luminous aura (soft themes) + crisp four-point star + opening arrival pop.
  // Pinned to [0, 0] via pull so elemental lift/wind never drifts the head star away from the moving tip.
  if (headGlow > 0) {
    const pinned = { to: [0, 0] as const, over: 1 };
    if (soft) {
      fx.shape(glow, {
        name: 'head',
        size: (u) => 0.54 * headGlow * (0.9 + 0.1 * Math.cos(u * TAU * 2)),
        color: 'primary', color2: 'core', glow: 0.95, alpha: 0.58, p: { power: 2.2 },
        close: { size: headClose.size, alpha: keys([0, 1], [0.44, 0]) },
      });
    }
    fx.sprites({
      name: 'head', sprite: 'flare', count: 1, life: PERIOD, pull: pinned,
      size: (soft ? 0.32 : pixel ? 0.2 : 0.28) * headGlow,
      sizeOver: calm ? (u) => 0.94 + 0.06 * Math.cos(u * TAU * 2) : (u) => 0.86 + 0.16 * Math.cos(u * TAU * 3),
      rot: 0, spin: calm || pixel ? 0 : TAU / PERIOD, color: ['core', 'primary', 'core'],
      alphaOver: 1, glow: soft ? 1 : 0.15, close: headClose,
    });
    fx.sprites({
      name: 'head', loop: false, sprite: 'flare', count: 1, life: 0.26, pull: pinned,
      size: (soft ? 0.42 : 0.32) * headGlow, sizeOver: keys([0, 0.2], [0.25, 1], [1, 0]),
      rot: pixel ? 0 : 0.35, color: ['core', 'primary'], alphaOver: flat ? 1 : fade(0.05, 0.35), glow: soft ? 1 : 0.15,
    });
  }

  // ---- Soft travelling point light at the head.
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => (0.7 + 0.15 * Math.cos(u * TAU * 2)) * Math.max(0.25, headGlow * 0.65),
    radius: 2.5, close: { alpha: keys([0, 1], [0.4, 0]) },
  });

  // ---- Timed sounds: gentle looping sparkle shimmer and a quiet closing pop.
  fx.sound('sparkle', { loop: true, volume: 0.38, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.35, pitch: 1.35 });
}

export default defineEffect({
  id: 'trail.sparkle',
  title: 'Sparkle trail',
  category: 'trail',
  kind: 'trail',
  objects: [],
  use: 'Twinkling four-point stars and stardust left behind a moving fairy, wand tip or magic pickup. Attach it with follow or moveTo (with sweep 0 for no built-in loop) and call handle.set("moving", 0) while standing still so it drops nothing.',
  find: {
    en: ['sparkle trail', 'fairy dust', 'wand trail', 'magic trail', 'twinkle trail', 'stardust', 'glitter trail', 'star trail', 'pixie dust'],
    zh: ['星光拖尾', '仙尘', '魔法尾迹', '闪烁拖尾', '星尘', '魔杖轨迹', '星芒拖尾'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.1,
  extent: 2.0,
  extentMax: 3.3,
  center: [0, 0.4],
  elemental: true,
  params: {
    rate: { default: 32, min: 6, max: 72, about: 'Stars, glints and motes dropped behind the moving head per second. Drive live with handle.set("moving", 0..1); 0 drops nothing while standing still.' },
    starSize: { default: 1, min: 0.5, max: 2, about: 'Size of the four-point stars, glints and motes along the trail; 2 is twice as big.' },
    fall: { default: 0.9, min: 0, max: 2.6, about: 'Downward drift gravity on dropped stars and motes, in units per second squared; 0 floats weightlessly.' },
    life: { default: DEFAULT_LIFE, min: 0.3, max: 1, about: 'Seconds each dropped star and mote lingers and twinkles before fading out.' },
    spread: { default: 0.22, min: 0.05, max: 0.55, about: 'How wide across the path the dropped stars and motes scatter, in units.' },
    twinkle: { default: 1.5, min: 0.5, max: 3, about: 'How many twinkle cycles each star pulses through over its life.' },
    headGlow: { default: 1, min: 0, max: 2, about: 'Size of the glowing star head and its short trailing wake; 0 for none, leaving only the scattered sparkles.' },
    sweep: { default: 1.4, min: 0, max: 2.2, about: 'Half-width of the built-in figure-eight flight path in units; 0 holds the origin still when the game moves the effect with follow or moveTo.' },
  },
  variants: {
    fairy: {
      about: 'Warm golden fairy dust: bright gold and amber stars drifting gently behind a luminous wand-tip glow.',
      colors: ['#ffe055', '#ff8c24', '#fff7cc'],
      params: { rate: 42, starSize: 1.15, fall: 0.5, life: 0.8, headGlow: 1.35 },
    },
    frost: {
      about: 'Icy crystal trail: crisp pale blue and violet snowflakes that linger in the air and glint slowly.',
      colors: ['#7ce8ff', '#5c7cff', '#e6fbff'],
      shapes: { flare: 'star', shard: 'diamond', mote: 'diamond' },
      params: { fall: 0.25, twinkle: 0.8, life: 0.85, spread: 0.28 },
      speed: 0.8,
    },
    comet: {
      about: 'A fast shooting-star streak: a bright blazing head leaving dense trailing sparks and heavy falling stardust.',
      colors: ['#ff9d3b', '#ff3b5c', '#fff3a1'],
      params: { rate: 64, starSize: 1.4, headGlow: 1.65, fall: 1.6, spread: 0.14 },
      speed: 1.35,
    },
    snowfall: {
      about: 'Glittering white snowflakes and silver ice sparkles shed in a bright lively wake behind a moving gondola or snowy ride.',
      colors: ['#f4fbff', '#66bfff', '#ffffff'],
      shapes: { flare: 'star', shard: 'cross', mote: 'diamond' },
      params: { rate: 46, starSize: 1.35, fall: 0.85, life: 0.95, spread: 0.36, twinkle: 2.1, headGlow: 1.15 },
      glow: 1.25,
      speed: 1,
    },
    pixie: {
      about: 'Delicate pink and mint pixie dust: rapid, shimmering twinkles scattered wide with no solid head glow.',
      colors: ['#ee2ab8', '#7838ff', '#0cd6a4'],
      params: { rate: 70, starSize: 0.86, life: 0.92, spread: 0.44, twinkle: 2.5, fall: 0.4 },
      parts: { head: { off: true }, wake: { off: true } },
    },
    arcane: {
      about: 'Rising violet starlight: mystical purple and magenta sparkles that drift upward instead of falling.',
      colors: ['#b85cff', '#4f2bff', '#ff70e0'],
      gravity: -0.7,
      params: { rate: 36, starSize: 1.25, spread: 0.3, life: 0.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
