import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { knuckleFist, knuckleFlush, knuckleHeat, squeezeRing } from '../../shapes/knuckle-redden.ts';
import { knuckleContact } from '../../shapes/ambient-knuckle-redden-depth.ts';

// One squeeze period. 2 s is a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps).
const PERIOD = 2;
// Release after stop(): long enough for the red flush to drain and the hand to settle shut.
const RELEASE = 0.6;
// The fist stands upright on the floor through the effect origin: knuckleFist's hand geometry reaches uv y = -0.725,
// so with a quad half-size S = 1.15 R the bottom of the wrist wrap sits at y = 0 when lifted by 0.725 S.
const HAND_BASE = 0.725;
// Half-size of the default quad, used for the declared centre (the middle of the fist above its floor contact).
const HAND_LIFT = HAND_BASE * 1.15;

type Params = 'radius' | 'squeeze' | 'flush' | 'spread' | 'clench' | 'hold' | 'pulse' | 'strain' | 'heat';

/** Shared builder for the normal and reduced-motion (`calm`) plays so the two stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, squeeze, flush, spread, clench, hold, pulse, strain, heat } = fx.p as Record<Params, number>;
  const curl = fx.rand.range(0.085, 0.125);
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  // Half-size of the fist quad in units. The hand geometry sits inside uv +-0.72 of it.
  const S = 1.15 * R;
  // Lift every part of the hand so its wrist wrap rests on the floor at y = 0, in front of its ground marks.
  const lift = HAND_BASE * S;
  const soft = fx.look.edge > 0.2;
  // Squeeze phases as shares of the period, held inside the period whatever the parameters ask for.
  const clenchF = Math.max(0.12, Math.min(0.8, clench));
  const holdF = Math.max(0, Math.min(0.9 - clenchF, hold));
  const peakEnd = Math.min(0.98, clenchF + holdF);
  const outSpan = Math.max(0.06, 1 - peakEnd);
  const amp = squeeze * (calm ? 0.55 : 1);

  // Clench: tightens fast, holds, then eases off to rest before the period ends.
  const squeezeEnv = (u: number): number => {
    const rise = ease.outCubic(clamp01(u / clenchF));
    const rel = ease.inOut(clamp01((u - peakEnd) / outSpan));
    return rise * (1 - rel);
  };
  const sq = (u: number): number => clamp01(squeezeEnv(u) * amp);
  // The red flush lags the clench slightly, peaks at full grip, holds, then drains.
  const heatIn = Math.min(0.92, clenchF * 0.88 + 0.03);
  const heatEnv = (u: number): number => {
    const rise = ease.outCubic(clamp01((u - 0.015) / heatIn));
    const rel = ease.inOut(clamp01((u - (peakEnd + 0.015)) / outSpan));
    return rise * (1 - rel);
  };
  const relEnv = (u: number): number => ease.inOut(clamp01((u - peakEnd) / outSpan));
  const ringW = (u: number): number => {
    const rise = ease.outCubic(clamp01((u - 0.012) / Math.max(0.05, clenchF * 0.8)));
    const rel = ease.smooth(clamp01((u - peakEnd) / outSpan));
    return rise * (1 - rel);
  };

  // A part keeps its meaning colours until the game gives colours of its own, then paints with the roles a list
  // of colours is laid on (main, secondary, accent, core), so every colour of a combination shows.
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
  // Over a light background core turns dark, so the hottest centre of the flush is the flush colour itself there.
  const hot = (part: string): Role => (fx.look.backdrop === 'light' ? own(part, 'accent', 'bad') : 'core');

  // Warm halo behind the knuckle row that swells with the flush.
  const halo = (u: number): number => heatEnv(u) * (0.45 * flush + 0.55 * heat);
  const haloSize = 1.15 * R * (0.85 + 0.15 * heat) * (calm ? 0.85 : 1);

  // Pressure ring lying on the floor around the foot of the standing fist, closing in on each clench.
  const ringSize = 1.42 * R * (0.9 + 0.1 * pulse);
  const ringGrip = calm ? 0.55 : 1;
  fx.shape(squeezeRing, {
    name: 'pulse',
    space: 'ground',
    pos: [0, 0],
    size: ringSize * 0.97,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.42 : 0.12,
    p: {
      radius: (u) => Math.min(0.84, 0.8 - (0.14 + 0.08 * pulse) * squeezeEnv(u) * ringGrip + 0.2 * pulse * relEnv(u)),
      width: (u) => (0.078 + 0.026 * pulse) * ringW(u),
      squeeze: sq,
      aspect: 1.05,
      ticks: 1,
    },
  });

  // The warm flush spilling down onto the floor in a pool under the fist. Soft styles feather a glow that swells
  // with the flush; flat styles keep a crisp opaque pool that grows and shrinks instead of fading.
  const poolGrow = (u: number): number => 0.76 + 0.24 * clamp01(halo(u));
  if (soft) {
    fx.shape(glow, {
      name: 'heat',
      space: 'ground',
      pos: [0, 0],
      size: [(u) => 1.24 * R * poolGrow(u), (u) => 0.5 * R * poolGrow(u)],
      color: own('heat', 'accent', 'bad'),
      color2: hot('heat'),
      glow: 0.72,
      alpha: (u) => 0.18 + 0.45 * clamp01(halo(u)),
      p: { radius: 0.96, power: 2 },
    });
  } else {
    fx.shape(disc, {
      name: 'heat',
      space: 'ground',
      pos: [0, 0],
      size: [(u) => 1.16 * R * poolGrow(u), (u) => 0.46 * R * poolGrow(u)],
      color: own('heat', 'accent', 'bad'),
      color2: own('heat', 'accent', 'bad'),
      glow: 0.1,
      p: { radius: (u) => 0.58 + 0.34 * clamp01(halo(u)), hole: 0, bloom: 0 },
    });
  }

  // Contact shadow the standing fist casts on the floor beneath it, pressed tighter on each clench.
  fx.shape(knuckleContact, {
    name: 'hand',
    space: 'ground',
    pos: [0, 0],
    size: [1.05 * S, 0.4 * S],
    color: own('hand', 'secondary', 'dark'),
    color2: own('hand', 'primary', 'dark'),
    glow: 0,
    p: { press: sq, soft: soft ? 0.55 : 0.3 },
  });

  // Weight of the flush on the scene around the knuckles: a warm light that swells with the reddening.
  fx.light({
    name: 'heat',
    color: own('heat', 'accent', 'bad'),
    pos: [0, lift + 0.57 * R],
    radius: 3.0 * haloSize,
    intensity: (u) => (calm ? 0.6 : 1) * (0.15 + 1.35 * clamp01(halo(u))),
  });

  // Warm halo behind the knuckle row, floating above the floor at the height of the knuckles.
  fx.shape(knuckleHeat, {
    name: 'heat',
    pos: [0, lift + 0.57 * R, -0.18 * S], facing: 'upright',
    size: haloSize,
    color: own('heat', 'accent', 'bad'),
    color2: hot('heat'),
    glow: soft ? 0.8 : 0.1,
    alpha: soft ? (u) => 0.55 * clamp01(halo(u)) : 1,
    p: { heat: (u) => clamp01(heatEnv(u)) * Math.min(1.4, 0.4 * flush + 0.6 * heat), spread },
  });

  // Behind the curled fingers the palm descends into the stitched wrist wrap.
  const hand = { name: 'hand', facing: 'upright', color: 'secondary', color2: 'primary',
    color3: 'accent', glow: soft ? 0.34 : 0.06 } as const;
  fx.shape(knuckleFist, { ...hand, pos: [0, lift, -0.045 * S], size: S, p: { squeeze: sq, layer: -1 } });

  // Each crest projects out from the palm on its own arc. Paint the flush on that same plane.
  for (let i = 0; i < 4; i++) {
    const x = i - 1.5;
    const z = (u: number) => S * (0.09 - 0.018 * x * x + sq(u) * (curl - 0.012 * Math.abs(x)));
    const pos = (u: number): [number, number, number] => [0, lift, z(u)];
    const size = [0.78 * S, 0.79 * S] as const;
    fx.shape(knuckleFist, { ...hand, pos, size, p: { squeeze: sq, layer: i } });
    fx.shape(knuckleFlush, {
      name: 'flush', facing: 'upright', pos, size,
      color: 'bad', color2: own('flush', 'accent', 'bad'), color3: hot('flush'),
      glow: soft ? 0.22 : 0,
      p: { squeeze: sq, heat: u => clamp01(heatEnv(u) * flush), spread, finger: i },
    });
  }
  // The thumb crosses the folded fingertips, pressing in as the grip closes.
  fx.shape(knuckleFist, { ...hand, pos: u => [0, lift, S * (0.29 - 0.04 * sq(u))],
    size: S, p: { squeeze: sq, layer: 4 } });

  // Little strain sparks that pop off the knuckles as the grip locks.
  const sparkCount = Math.round(strain * k * (calm ? 0.35 : 1));
  const burstAt = clenchF * PERIOD;
  if (sparkCount > 0) {
    fx.sprites({
      name: 'strain',
      sprite: 'spark',
      at: burstAt,
      count: sparkCount,
      emit: 0.06,
      life: [0.16, 0.4],
      from: { shape: 'line', from: [-0.7 * S, lift + 0.52 * S], to: [0.7 * S, lift + 0.52 * S] },
      // Sparks leave the knuckle row in a sphere and fly out of the fist's plane too, arcing in depth.
      flight: {
        from3d: { shape: 'sphere', at: [0, lift + 0.52 * S, 0], r: 0.62 * S },
        tilt: 0,
        dragZ: 2.4,
        flowZ: 0.45 * R,
      },
      speed: [1.1 * R, 2.6 * R],
      drag: 2.6,
      gravity: 1.1,
      size: [0.048, 0.086],
      aspect: [1.6, 2.6],
      sizeOver: keys([0, 0.7], [0.25, 1], [1, 0.15]),
      alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]),
      color: ['core', own('strain', 'primary', 'bad'), own('strain', 'accent', 'bad')],
      glow: 0.9,
      rot: 'velocity',
    });
  }

  fx.sound('tick', { at: burstAt, pitch: 0.72, volume: 0.45 });
}

export default defineEffect({
  id: 'ambient.knuckle-redden',
  title: 'Knuckles reddening with each squeeze',
  category: 'ambient',
  use: 'Place over a clenched hand or fist that keeps tightening, so the knuckles flush redder with every squeeze.',
  find: {
    en: ['knuckles redden with each squeeze', 'knuckle flush', 'clenched fist reddening', 'hand squeezing knuckles turning red', 'fist clenching flush', 'knuckles flush on clench'],
    zh: ['握拳指关节发红', '指节泛红', '拳头握紧变红', '每次攥拳指关节发红', '指关节充血'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.35,
  center: [0, HAND_LIFT],
  kind: 'glow',
  objects: ['hand'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.25, about: 'Overall size of the fist and its flush as a share of the usual.' },
    squeeze: { default: 1, min: 0.55, max: 1.35, about: 'How hard each clench squeezes: how far the knuckles lift and the fingers tighten.' },
    flush: { default: 1, min: 0.45, max: 1.5, about: 'How strongly the knuckles redden at the peak of each squeeze.' },
    spread: { default: 1, min: 0.6, max: 1.5, about: 'How far the red flush and its warm halo spread across the knuckle row.' },
    clench: { default: 0.42, min: 0.22, max: 0.62, about: 'Share of each period the fingers take to clench tight.' },
    hold: { default: 0.16, min: 0, max: 0.34, about: 'Share of each period the red flush holds at its peak; 0 lets it drain straight away.' },
    pulse: { default: 1, min: 0.35, max: 1.6, about: 'How far the pressure ring closes in around the fist on each squeeze.' },
    strain: { default: 7, min: 0, max: 14, about: 'Strain sparks that pop off the knuckles on each clench; 0 for none.' },
    heat: { default: 1, min: 0.4, max: 1.7, about: 'Size and warmth of the halo that swells behind the knuckles at peak squeeze.' },
  },
  variants: {
    whiteKnuckle: {
      about: 'A pale, tense squeeze where the knuckles flush faint pink with few sparks and no pressure ring.',
      colors: ['#ffb0a6', '#c95a50', '#ffe2d6'],
      params: { squeeze: 1.2, flush: 0.55, spread: 0.72, strain: 2, heat: 0.8, hold: 0.24 },
      parts: { pulse: { off: true } },
    },
    rageGrip: {
      about: 'A hard, fast clench that turns the knuckles deep crimson with heavy heat and many strain sparks.',
      colors: ['#ff2d20', '#a30f1a', '#ffd166'],
      speed: 1.3,
      params: { squeeze: 1.35, flush: 1.5, spread: 1.35, strain: 12, heat: 1.5, hold: 0.24, pulse: 1.25 },
    },
    coldHand: {
      about: 'A slow, stiff cold squeeze with icy blue knuckles, a tight pressure ring and few sparks.',
      colors: ['#a8e6ff', '#2f6fd0', '#d6f4ff'],
      speed: 0.72,
      params: { squeeze: 0.72, clench: 0.55, hold: 0.26, flush: 0.85, spread: 0.9, pulse: 1.35, strain: 3, heat: 1.1 },
    },
    rapidPulse: {
      about: 'A quick run of shallow squeezes with a bright closing ring and no strain sparks.',
      speed: 1.65,
      params: { clench: 0.28, hold: 0.08, squeeze: 0.85, pulse: 1.4, flush: 0.95, strain: 0, heat: 1, spread: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
