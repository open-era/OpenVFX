import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { powerStripBody, powerStripLeds, powerStripPool } from '../../shapes/power-strip-relight.ts';

type Params = 'sockets' | 'stripLength' | 'relightSpan' | 'ledSize' | 'halo' | 'flicker' | 'sparks' | 'motes';

/** The whole play, in seconds. */
const D = 2.2;
/** Width over height of the strip quad, matched by the shapes' layout. */
const ASPECT = 4.2;
/** Normalized play time when the first indicator begins to relight. */
const START_U = 0.075;
/** Clean power-down of the whole strip at the end, shrinking shut on flat themes. */
const FADE_START = 0.8;
const FADE_END = 0.96;

const leave = keys([0, 1], [FADE_START, 1], [FADE_END, 0]);

const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. In reduced motion (`calm`), the flicker stops and the dust and
 *  sparks drift slower, while the indicators still relight one at a time and each stays lit in turn. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.stripLength;
  const n = Math.max(2, Math.min(8, Math.round(fx.p.sockets)));
  const span = fx.p.relightSpan;
  const ledSize = fx.p.ledSize;
  const halo = fx.p.halo;
  const flicker = calm ? 0 : fx.p.flicker;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.next();

  // Strip layout in the shapes' own p-space (p = uv * vec2(ASPECT, 1)), mirrored here for the spark emitters.
  const hx = ASPECT * 0.965;
  const left = -hx + 0.98;
  const right = hx - 0.36;
  const pitchP = (right - left) / n;
  const halfW = L / 2;
  const halfH = L / (2 * ASPECT);
  const ledP = (i: number): number => left + (i + 0.5) * pitchP;
  const ledX = (i: number): number => (ledP(i) / ASPECT) * halfW;
  // Pool quad is wider than the strip quad: map the socket positions into the pool's uv column.
  const poolX0 = ledP(0) / (ASPECT * 1.44);
  const poolDx = pitchP / (ASPECT * 1.44);

  // Sequential relight clock: indicator i begins at START_U + i * stepU and takes 0.38 of a step to latch.
  const stepU = span / n;
  const stepSec = stepU * D;
  const latchAt = (i: number): number => (START_U + i * stepU) * D;
  // Fractional count of indicators that have begun relighting; the shapes clamp and smooth it per indicator.
  const litCurve = (u: number): number => (u - START_U) / stepU;
  const litFrac = (u: number): number => clamp01(litCurve(u) / n);

  // 1. Pool of light on the floor under the strip, spreading under each outlet as it energizes.
  fx.shape(powerStripPool, {
    name: 'glow',
    space: 'ground',
    dur: D,
    size: [0.72 * L, 0.3 * L],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: leave,
    glow: soft ? 0.55 : 0,
    p: { sockets: n, lit: litCurve, x0: poolX0, dx: poolDx, bloom: halo },
  });

  // 2. The power strip housing and sockets lying on the floor (the prop the relight happens to).
  fx.shape(powerStripBody, {
    name: 'strip',
    space: 'ground',
    dur: D,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: leave,
    glow: soft ? 0.18 : 0.05,
    p: { sockets: n, lit: litCurve, energy: 0.35 + 0.65 * Math.min(1.4, halo) },
  });

  // 3. The indicator LED row on the strip's far edge: each latches on in turn, pops, and stays lit.
  fx.shape(powerStripLeds, {
    name: 'leds',
    space: 'ground',
    dur: D,
    size: [halfW, halfH],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: leave,
    glow: soft ? 0.85 : 0.1,
    p: {
      sockets: n,
      start: START_U,
      step: stepU,
      lens: 0.28 * ledSize,
      bloom: halo,
      flicker,
      seed,
    },
  });

  // 4. Small electric spark pops lifted in 3D off each indicator as it latches.
  const bursts = Math.round(fx.p.sparks * fx.intensity);
  if (bursts > 0) {
    for (let i = 0; i < n; i += 1) {
      const at = latchAt(i);
      fx.field({
        name: 'sparks',
        sprite: 'spark',
        at,
        count: bursts,
        emit: 0.04,
        life: calm ? [0.14, 0.22] : [0.16, 0.3],
        from3d: { shape: 'sphere', at: [ledX(i), 0.08, 0], r: 0.045 + 0.015 * k },
        dir: UP,
        spread: 1.9,
        tilt: 0.85,
        speed: calm ? [0.35, 0.75] : [0.55, 1.3],
        gravity: 1.9,
        drag: 2.2,
        size: [0.038 * k, 0.066 * k],
        aspect: [1.6, 2.8],
        rot: 'velocity',
        sizeOver: (u: number) => 1 - u * u,
        alphaOver: keys([0, 0.15], [0.2, 1], [0.7, 0.8], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: 0.9,
      });
    }
  }

  // 5. Dust motes lifting and drifting in a 3D volume above the relit strip.
  const motesN = Math.round(fx.p.motes * fx.intensity);
  if (motesN > 0) {
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count: motesN,
      emit: 0.95,
      life: [0.55, 0.95],
      from3d: { shape: 'box', at: [0, 0.34, 0], w: L * 0.86, h: 0.36, d: L * 0.3 },
      dir: UP,
      spread: 1.0,
      tilt: 0.6,
      speed: calm ? [0.02, 0.06] : [0.04, 0.12],
      gravity: calm ? -0.16 : -0.26,
      drag: 0.8,
      size: [0.05 * k, 0.095 * k],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.75, 0.85], [1, 0]),
      alphaOver: keys([0, 0.15], [0.2, 0.85], [0.72, 0.7], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // A warm light from the energized strip itself, growing with the lit indicators.
  fx.light({
    name: 'glow',
    pos: [0, 0.08],
    color: 'primary',
    intensity: (u: number) => halo * 1.2 * Math.pow(litFrac(u), 0.85) * leave(u),
    radius: 1.2 * L + 0.8,
  });

  // Feel and sound: the rocker clicks on, each indicator ticks as it latches, then a quiet chime when all are lit.
  fx.feel({ at: 0.02, shake: 0.05, zoom: 0.008 });
  fx.sound('click', { at: 0.03, volume: 0.5, pitch: 0.86 });
  for (let i = 0; i < n; i += 1) {
    const t = n > 1 ? i / (n - 1) : 0;
    fx.sound('tick', { at: latchAt(i), volume: 0.2 + 0.14 * t, pitch: 0.86 + 0.3 * t });
  }
  fx.sound('sparkle', { at: latchAt(n - 1) + 0.38 * stepSec, volume: 0.3, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.power-strip-relight',
  title: 'Power strip relight',
  category: 'light',
  use: 'A floor power strip powers back up when the grid returns: play it where the strip lies on the ground and its indicator LEDs relight one after another, each staying lit in turn.',
  find: {
    en: [
      'power strip leds relight sequentially',
      'power strip relight',
      'sockets relight one by one',
      'indicator leds light in sequence',
      'power restore strip',
      'outlets power on in order',
      'surge protector lights',
      'socket leds latch on',
    ],
    zh: [
      '插排指示灯依次亮起',
      '插座依次通电',
      '电源条重新点亮',
      '排插LED逐个点亮',
      '电源恢复依次亮灯',
      '插排逐个指示灯点亮',
    ],
  },
  events: ['level.start', 'scene.change', 'ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  center: [0, 0.1],
  extentMax: 3.5,
  kind: 'lamprow',
  objects: ['strip'],
  elemental: true,
  params: {
    sockets: {
      default: 5,
      min: 2,
      max: 8,
      about: 'Number of sockets and indicator LEDs along the power strip; rounded to a whole number.',
    },
    stripLength: {
      default: 3.4,
      min: 2.2,
      max: 4.6,
      about: 'Length of the power strip in units.',
    },
    relightSpan: {
      default: 0.6,
      min: 0.2,
      max: 0.68,
      about: 'Share of the play over which the indicators relight one after another: small is a quick ripple, large a slow climb.',
    },
    ledSize: {
      default: 1,
      min: 0.65,
      max: 1.3,
      about: 'Size of each indicator LED lens and its latch flare.',
    },
    halo: {
      default: 1,
      min: 0.35,
      max: 1.6,
      about: 'Strength of the glow around the lit LEDs, the floor pool and the strip light.',
    },
    flicker: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'How much each indicator flickers before holding steady; 0 for a clean snap on.',
    },
    sparks: {
      default: 6,
      min: 0,
      max: 14,
      about: 'Spark ticks thrown off each indicator as it latches; 0 for none.',
    },
    motes: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Dust motes drifting up in 3D above the relit strip; 0 for none.',
    },
  },
  variants: {
    serverRack: {
      about: 'A long eight-outlet rack strip whose green indicators snap on in a quick cascade with dusty spark ticks.',
      colors: ['#3dff9e', '#0c3a2b', '#b6ffdd', '#f4fff9'],
      speed: 1.1,
      params: { sockets: 8, stripLength: 4.3, relightSpan: 0.34, ledSize: 0.82, flicker: 0.35, sparks: 10, motes: 5, halo: 1.1 },
    },
    slowSurge: {
      about: 'A slow dramatic power restore: big flickering indicators climb the strip one at a time with heavy glows.',
      colors: ['#ffbf4d', '#5a2a0c', '#ffe7a8', '#fffbe8'],
      speed: 0.88,
      params: { relightSpan: 0.68, ledSize: 1.28, halo: 1.55, flicker: 0.95, sparks: 3, motes: 18 },
    },
    homeStrip: {
      about: 'A short warm three-outlet home strip with large glowing indicators and gentle floating dust.',
      colors: ['#ff8a5c', '#4d1a12', '#ffd0a6', '#fff4e6'],
      params: { sockets: 3, stripLength: 2.6, relightSpan: 0.56, ledSize: 1.25, halo: 1.25, flicker: 0.5, sparks: 5, motes: 10 },
    },
    bareLeds: {
      about: 'Only the indicator row and its glow, for covering your own prop: cold blue LEDs relight in sequence with no sparks or dust.',
      colors: ['#63d5ff', '#15345c', '#c6f3ff', '#ffffff'],
      parts: { strip: { off: true }, sparks: { off: true }, motes: { off: true } },
      params: { relightSpan: 0.5, ledSize: 1.15, halo: 0.85, flicker: 0.25 },
    },
    tightRow: {
      about: 'A compact bold warning strip: chunky red indicators latch on fast with heavy flicker and hard flares.',
      colors: ['#ff4d3d', '#3d0f10', '#ffd36b', '#fff6dc'],
      params: { sockets: 6, stripLength: 2.9, relightSpan: 0.3, ledSize: 1.3, halo: 1.35, flicker: 0.85, sparks: 12, motes: 3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
