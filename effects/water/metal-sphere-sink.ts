import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { metalSphere, sinkBubble, sinkGlint, sinkWake } from '../../shapes/water-metal-sphere-sink.ts';

type Params = 'radius' | 'sink' | 'bubbles' | 'bubbleSize' | 'rise' | 'spread' | 'fizz' | 'glints' | 'shine' | 'turns' | 'wake';

// 3 s divides cleanly at 12 fps (36 steps) and 15 fps (45 steps); fizz lives up to 1 s divide the period.
const PERIOD = 3;
// Ball radius and bubble radius inside their quads, matching the shaders' radius defaults.
const SPHERE_FIT = 0.72;
const BUBBLE_FIT = 0.62;
// Outer wake ring radius as a share of its quad half-size.
const WAKE_FIT = 0.9;

interface BubbleSeed {
  lane: number;
  off: number;
  size: number;
  swayPhase: number;
  swayTurns: number;
  far: boolean;
}

/** Shared builder for the normal and reduced-motion plays; `calm` eases the descent and the bubble stream. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const R = p.radius;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const sinkH = p.sink * (calm ? 0.4 : 1);
  const riseH = p.rise * (calm ? 0.45 : 1);
  const swayAmp = calm ? 0.025 : 0.1;
  const swayPhase = fx.rand.next();
  const quad = R / SPHERE_FIT;

  // The ball enters at the top, sinks to the bottom and is scaled to nothing at the loop seam.
  const sphereG = (u: number): number => {
    const g = Math.min(1, Math.max(0, Math.min(u / 0.08, (1 - u) / 0.085)));
    return ease.smooth(g);
  };
  const spherePos = (u: number): [number, number] => [
    swayAmp * R * Math.sin(TAU * (u + swayPhase)),
    sinkH * (0.5 - u),
  ];
  const closeFast = { size: keys([0, 1], [0.09, 0]) };
  const closeSlow = { size: keys([0, 1], [0.32, 0]) };

  // ---- wake: two pressure rings pushed out around the sinking ball, drawn behind it
  const wakeReach = R * (0.75 + 0.45 * p.wake);
  const wakeQuad = wakeReach / WAKE_FIT;
  fx.shape(sinkWake, {
    name: 'wake',
    pos: spherePos,
    size: (u) => wakeQuad * sphereG(u),
    color: 'accent',
    color2: 'core',
    glow: flat ? 0 : 0.5,
    p: { inner: 0.3, outer: WAKE_FIT, width: 0.085 * chunk, count: 2, solid: flat ? 1 : 0 },
    close: closeFast,
  });

  // ---- bubbles: seeded lanes, sizes and phases around the ball; the far ones are drawn behind it
  const count = Math.min(16, Math.max(4, Math.round(p.bubbles * k)));
  const bubbles: BubbleSeed[] = [];
  for (let i = 0; i < count; i += 1) {
    bubbles.push({
      lane: ((i + 0.18 + 0.64 * fx.rand.next()) / count) * 2 - 1,
      off: fx.rand.next(),
      size: 0.7 + 0.42 * fx.rand.next(),
      swayPhase: fx.rand.next(),
      swayTurns: fx.rand.next() < 0.5 ? 1 : 2,
      far: i % 2 === 0,
    });
  }
  const drawBubble = (b: BubbleSeed): void => {
    const radius = 0.38 * p.bubbleSize * b.size * (b.far ? 0.8 : 1);
    const bubbleQuad = radius / BUBBLE_FIT;
    const age = (u: number): number => (b.off + u) % 1;
    const frame = (a: number): number => ease.smooth(Math.min(1, a * 8, (1 - a) * 6));
    fx.shape(sinkBubble, {
      name: 'bubbles',
      pos: (u) => {
        const a = age(u);
        const sway = Math.sin(TAU * (b.swayTurns * u + b.swayPhase));
        return [
          b.lane * p.spread + 0.14 * p.spread * sway * (calm ? 0.35 : 1),
          -riseH * 0.5 + riseH * a,
        ];
      },
      size: (u) => bubbleQuad * frame(age(u)),
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: flat ? 0 : 0.65,
      p: { radius: BUBBLE_FIT, wall: 0.24, film: flat ? 0 : 0.18, glint: 1, solid: flat ? 1 : 0 },
      close: closeSlow,
    });
  };
  for (const b of bubbles) if (b.far) drawBubble(b);

  // ---- the metal sphere: polished ball sinking along its path
  fx.shape(metalSphere, {
    name: 'sphere',
    pos: spherePos,
    size: (u) => quad * sphereG(u),
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.18,
    p: {
      radius: SPHERE_FIT,
      turn: (u) => TAU * ((calm ? 0 : p.turns) * u + swayPhase),
      shine: p.shine,
      band: calm ? 0.4 : 1,
      solid: flat ? 1 : 0,
    },
    close: closeFast,
  });

  // ---- glints: seeded four-point stars twinkling on the face of the metal
  const glintCount = Math.max(0, Math.min(8, Math.round(p.glints)));
  if (glintCount > 0) {
    fx.shape(sinkGlint, {
      name: 'glints',
      pos: spherePos,
      size: (u) => quad * sphereG(u),
      color: 'accent',
      color2: 'core',
      glow: flat ? 0 : 0.85,
      p: { radius: SPHERE_FIT, count: glintCount, motion: calm ? 0 : 1 },
      close: closeFast,
    });
  }

  // ---- the nearer bubbles pass in front of the ball
  for (const b of bubbles) if (!b.far) drawBubble(b);

  // ---- fizz: fine buoyant flecks rising on real negative gravity, so the game's gravity and wind reach them
  const rate = p.fizz * fx.intensity * (calm ? 0.4 : 1);
  if (rate >= 0.01) {
    fx.sprites({
      name: 'fizz',
      sprite: 'mote',
      rate,
      life: [0.6, 1],
      from: { shape: 'box', w: 1.8 * p.spread + 0.3, h: 1.2 + 0.3 * Math.max(sinkH, riseH) },
      speed: [0.02, 0.16],
      gravity: -(0.55 + 0.18 * p.rise) * (calm ? 0.75 : 1),
      drag: 1.1,
      wobble: { amp: 0.16 * p.spread * (calm ? 0.4 : 1), freq: calm ? 0.5 : 1.2 },
      size: [0.045 * (0.75 + 0.25 * p.bubbleSize), 0.09 * (0.75 + 0.25 * p.bubbleSize)],
      sizeOver: keys([0, 0.15], [0.18, 1], [0.78, 0.86], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.4 : 0.85,
      close: closeSlow,
    });
  }

  fx.sound('bubble', { loop: true, volume: 0.28, pitch: 0.9 });
  fx.sound('pop', { when: 'stop', volume: 0.4, pitch: 0.95 });
}

export default defineEffect({
  id: 'water.metal-sphere-sink',
  title: 'Metal sphere sinking through bubbles',
  category: 'water',
  use: 'A heavy metal ball sinks slowly through a stream of rising bubbles, light sweeping across its polished face; play it underwater or over a deep pool and stop it when the ball leaves.',
  find: {
    en: ['metal sphere sinking through bubbles', 'heavy ball sinking underwater', 'sinking metal orb in bubbles', 'polished sphere sinking in water', 'submerged metal ball with rising bubbles'],
    zh: ['金属球沉入气泡', '金属球下沉', '气泡中的金属球', '金属球沉入水中', '水下金属球冒泡'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.6,
  attack: 0.2,
  extent: 2,
  extentMax: 3,
  kind: 'bubbles',
  objects: ['sphere'],
  elemental: true,
  params: {
    radius: { default: 0.72, min: 0.45, max: 1, about: 'Radius of the metal sphere in units; 1 is about a character wide.' },
    sink: { default: 2.6, min: 1.2, max: 3.2, about: 'Distance in units the sphere sinks in one cycle, setting its descent speed.' },
    bubbles: { default: 10, min: 4, max: 12, about: 'Large bubbles rising past the sphere in one cycle; rounded to a whole number.' },
    bubbleSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the rising bubbles; 1.5 makes them half again as big.' },
    rise: { default: 2.6, min: 1.6, max: 3.6, about: 'Distance in units a bubble climbs in one cycle, setting its rise speed.' },
    spread: { default: 0.85, min: 0.45, max: 1.4, about: 'Half-width in units of the bubble stream around the sphere.' },
    fizz: { default: 16, min: 0, max: 32, about: 'Fine buoyant bubbles released per second around the stream; 0 for none.' },
    glints: { default: 4, min: 0, max: 8, about: 'Four-point glints twinkling on the metal per cycle; rounded to a whole number, 0 for none.' },
    shine: { default: 1, min: 0.4, max: 1.6, about: 'Size and strength of the highlight and glint on the metal; 0.4 subtle, 1.6 bold.' },
    turns: { default: 1, min: 0, max: 3, about: 'Turns the reflection sweeps across the metal in one cycle; 0 holds it still.' },
    wake: { default: 1, min: 0.4, max: 1.5, about: 'Reach of the expanding pressure rings around the sphere; 0.4 tight, 1.5 wide.' },
  },
  variants: {
    brass: {
      about: 'A warm brass ball sinking slowly through big lazy bubbles, for steampunk or treasure scenes.',
      colors: ['#ffb347', '#5a3410', '#ffe08a', '#fff2c4'],
      params: { radius: 0.86, sink: 1.6, bubbles: 7, bubbleSize: 1.25, spread: 0.95, turns: 2, shine: 1.15, fizz: 10, wake: 1.2 },
      speed: 0.85,
    },
    chrome: {
      about: 'A bright silver ball plunging fast through crisp small bubbles and sharp twinkling glints.',
      colors: ['#dcecff', '#31465f', '#ffffff', '#a8d8ff'],
      params: { radius: 0.62, sink: 3, bubbles: 10, bubbleSize: 0.72, rise: 3.2, spread: 1.05, glints: 7, shine: 1.45, turns: 3, fizz: 24 },
    },
    mini: {
      about: 'A small metal marble and tiny bubbles for a compact corner, a small prop or a pick-up.',
      params: { radius: 0.48, sink: 1.4, bubbles: 5, bubbleSize: 0.68, rise: 1.8, spread: 0.5, glints: 3, fizz: 8, wake: 0.7 },
      volume: 0.75,
    },
    heavy: {
      about: 'A huge pale steel ball crashing down through a thick storm of large bubbles and foaming fizz.',
      colors: ['#b8c4d0', '#3a424d', '#d8f3ff', '#ffe2a0'],
      params: { radius: 0.98, sink: 3, bubbles: 12, bubbleSize: 1.45, rise: 3.4, spread: 1.35, fizz: 30, glints: 2, shine: 1.2, wake: 1.5 },
      speed: 1.15,
    },
    polishedBrass: {
      about: 'Bright polished brass scoured by a dense stream of fine bubbles, with dark tarnish lifting off in the fizz.',
      colors: ['#ffd65c', '#6b4110', '#fff0a8', '#fffbe6'],
      params: { radius: 0.78, sink: 1.4, bubbles: 11, bubbleSize: 0.7, rise: 3.4, spread: 0.62, fizz: 32, glints: 6, shine: 1.4, turns: 2, wake: 0.9 },
      parts: {
        fizz: {
          size: 2.4,
          density: 1.25,
          glow: 0.5,
          colors: [
            { at: 0, color: '#3a220e' }, { at: 0.5, color: '#7a4e1e' }, { at: 0.82, color: '#e8b23a' }, { at: 1, color: '#fff6c8' },
          ],
        },
      },
      speed: 0.9,
    },
    pebble: {
      about: 'A small matte green river pebble sinking gently through bright bubbles, for ponds, cenotes and nature scenes.',
      colors: ['#22dd55', '#0e3d22', '#9cf5a8', '#eafff0'],
      params: { radius: 0.54, sink: 1.6, bubbles: 10, bubbleSize: 0.82, rise: 2.7, spread: 0.8, fizz: 10, glints: 0, shine: 0.4, turns: 0, wake: 0.75 },
      glow: 0.8,
      speed: 0.88,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
