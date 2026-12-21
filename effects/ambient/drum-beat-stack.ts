import { clamp01, defineEffect, ease, keys, TAU, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'beats' | 'spacing' | 'dotSize' | 'twist' | 'pop' | 'ripple' | 'pulse' | 'sparks';

/** One cycle of the drum loop, in seconds: 4 beats every 2 seconds is a 120 BPM groove. */
const DURATION = 2;
/** Height of the first dot's base above the floor in units. */
const BASE_HEIGHT = 0.58;
/** Radians between consecutive dots round the stack's vertical axis. */
const TURN = 2.4;
/** How a height projects up the screen in the flat 2D view of a ground mesh, and how depth does. */
const SLOPE = 0.8660254;
const DISC_ROOM = 0.88;

const closeShrink = (e: number): number => Math.max(0, 1 - e);

function compose(fx: Fx<Param>, calm: boolean): void {
  const { spacing, dotSize, twist, pop, ripple, pulse, sparks } = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.round(fx.p.beats));
  const interval = DURATION / n;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.angle();
  const seedSize: number[] = [];
  for (let i = 0; i < n; i += 1) seedSize.push(1 + fx.rand.range(-0.05, 0.05));
  const rBase = dotSize * k;
  const spring = calm ? Math.min(0.3, 0.25 * pop) : pop;
  const flatStyle = fx.look.solid > 0;

  // 1. Dots: one solid dome in space for every beat, stacked upward in a gentle 3D spiral above the floor.
  for (let i = 0; i < n; i += 1) {
    const at = i * interval;
    const win = DURATION - at;
    const ang = phase + i * TURN;
    const x = twist * Math.cos(ang);
    const away = twist * Math.sin(ang);
    const height = BASE_HEIGHT + i * spacing;
    const r = rBase * (seedSize[i] ?? 1);
    const popDur = Math.min(0.26, interval * 0.72);
    const outDur = Math.min(0.22, interval * 0.45);
    const size = (u: number): number => {
      const t = u * DURATION;
      if (t <= 0 || t >= win) return 0;
      const g = clamp01(t / popDur);
      const grow = spring <= 0.01 ? ease.out(g) : 1 + (ease.outBack(g) - 1) * (1 + 0.9 * spring);
      let bob = 0;
      for (let j = i + 1; j < n; j += 1) {
        const d = t - (j - i) * interval;
        if (d > 0) bob += Math.exp(-d * 15);
      }
      return r * grow * (1 + 0.11 * bob) * ease.in(clamp01((win - t) / outDur));
    };
    fx.mesh({
      name: 'dots', geometry: 'dome', pos: [x, away, height],
      size, variation: 0, at, dur: DURATION, loop: true,
      color: 'core', color2: 'primary', color3: 'accent', rim: 1, emissive: 0.65,
      close: { size: closeShrink },
      fallback: {
        shape: disc,
        spec: {
          at, dur: DURATION, loop: true,
          pos: [x, SLOPE * height + 0.5 * away + 0.25 * r],
          size: (u) => size(u) / DISC_ROOM,
          color: 'core', color2: 'primary', glow: 0.5,
          p: { radius: DISC_ROOM, hole: -0.1, bloom: 0.8 },
          close: { size: closeShrink },
        },
      },
    });
  }

  // 2. Ripple: one ring per beat snaps outward across the floor from under the stack.
  const ringReach = ripple * 0.8 * k;
  const snap = 1 + 1.5 * (calm ? 0.35 * pop : pop);
  fx.shape(ring, {
    name: 'ripple', space: 'ground', dur: interval, loop: true,
    size: ringReach / 0.8,
    color: 'accent', color2: 'core', glow: 0.65,
    alpha: calm ? keys([0, 0], [0.1, 0.75], [0.5, 0.65], [0.92, 0.3], [1, 0]) : keys([0, 0], [0.06, 1], [0.55, 0.9], [0.92, 0.35], [1, 0]),
    p: {
      radius: (u) => calm ? 0.3 + 0.32 * (1 - (1 - u) ** 1.4) : 0.1 + 0.68 * (1 - (1 - u) ** snap),
      width: (u) => 0.13 * (1 - 0.68 * u),
      bloom: 0.7,
    },
    close: { size: closeShrink, alpha: closeShrink },
  });

  // 3. Pool: a soft floor glow under the stack that pulses with every beat, with a matching point light.
  const poolBeat = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * u);
  const poolPeak = Math.min(1, (0.28 + 0.42 * pulse) * (calm ? 0.75 : 1));
  const poolSize = (0.3 + 0.26 * pulse) * k / 0.92;
  if (flatStyle) {
    // Flat themes draw a solid disc pad that swells and shrinks with the beat, not a see-through glow.
    fx.shape(disc, {
      name: 'pool', space: 'ground', dur: interval, loop: true,
      size: poolSize,
      color: 'secondary', color2: 'primary', glow: 0.2,
      p: { radius: (u) => 0.28 + 0.5 * (0.3 + 0.7 * poolBeat(u)), hole: -0.1, bloom: 0.4 },
      close: { size: closeShrink },
    });
  } else {
    fx.shape(glow, {
      name: 'pool', space: 'ground', dur: interval, loop: true,
      size: poolSize,
      color: 'secondary', color2: 'primary', glow: 0.45,
      alpha: (u) => poolPeak * (0.3 + 0.7 * poolBeat(u)),
      p: { radius: 0.92, power: 1.8 },
      close: { size: closeShrink, alpha: closeShrink },
    });
  }
  fx.light({
    name: 'pool', color: 'primary', at: 0, dur: interval, loop: true,
    radius: (1.2 + 0.5 * pulse) * k,
    intensity: (u) => (0.25 + 0.75 * poolBeat(u)) * (0.35 + 0.45 * pulse) * (calm ? 0.6 : 1),
  });

  // 4. Flecks: a few small white motes kicked up from the floor round the stack on every beat.
  const sparkCount = Math.round(sparks * fx.intensity * (calm ? 0.35 : 1));
  fx.sprites({
    name: 'sparks', sprite: 'mote', at: 0, dur: interval, loop: true,
    count: sparkCount,
    from: { shape: 'disc', r: 0.15 * k, at: [0, 0.1] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.16 * k, 0], r: 0.15 * k } },
    speed: [0.5 * k, (calm ? 0.8 : 1.9) * k],
    gravity: -1, drag: 2,
    life: [interval * 0.5, interval * 0.92],
    size: [(0.036 + 0.012 * pulse) * k, (0.06 + 0.02 * pulse) * k],
    sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.8], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.9,
  });

  // One drum thump and one small pop for every beat.
  for (let i = 0; i < n; i += 1) {
    const at = i * interval;
    fx.sound('heavy', { at, pitch: 0.8 + 0.08 * i, volume: 0.5 });
    fx.sound('pop', { at, pitch: 0.95 + 0.07 * i, volume: 0.2 });
  }
}

export default defineEffect({
  id: 'ambient.drum-beat-stack',
  title: 'Drum beat dot stack',
  category: 'ambient',
  use: 'Place on a drum pad, beat counter or rhythm stage: every drum beat pops one more white dot onto a rising stack above a pulsing floor ring.',
  find: {
    en: ['drum beats stack white dots', 'drum beat stack', 'white dots stack', 'beat counter', 'rhythm dot stack', 'drum beat dots', 'music beat meter', 'stacking white dots'],
    zh: ['鼓点堆叠白点', '白点堆叠', '鼓点白点', '节拍白点', '节奏白点堆'],
  },
  events: ['world.quake'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  extent: 1.55,
  extentMax: 2.7,
  center: [0, 0.5],
  kind: 'lamprow',
  objects: [],
  params: {
    beats: { default: 4, min: 2, max: 5, about: 'White dots stacked in one cycle, one added per beat: 2 is a slow beat every second, 5 a fast roll every 0.4 seconds. Rounded to a whole number.' },
    spacing: { default: 0.43, min: 0.27, max: 0.6, about: 'Vertical gap in units between the bases of two stacked dots.' },
    dotSize: { default: 0.18, min: 0.11, max: 0.24, about: 'Radius in units of each white dot.' },
    twist: { default: 0.16, min: 0, max: 0.32, about: 'How far consecutive dots swing round the stack axis in depth: 0 for a straight column, 0.32 a wide zigzag.' },
    pop: { default: 1, min: 0, max: 2, about: 'How springy each new dot pops in and how fast its beat ring snaps outward: 0 for a plain steady grow and linear ring, 2 for a bold overshoot and quick ring.' },
    ripple: { default: 1, min: 0, max: 2, about: 'Reach in units of the floor ring each beat sends out: 0 for no floor rings.' },
    pulse: { default: 1, min: 0.2, max: 2, about: 'How bright and wide the floor glow pool under the stack flashes on each beat.' },
    sparks: { default: 8, min: 0, max: 16, about: 'Small white flecks kicked up from the floor by each beat: 0 for none.' },
  },
  variants: {
    drumRoll: {
      about: 'A fast five-beat drum roll: small dots stack quickly over tight wide rings with a strong springy pop and a burst of flecks.',
      colors: ['#ff8a3d', '#ffd35c', '#fff3d6'],
      params: { beats: 5, spacing: 0.3, dotSize: 0.135, twist: 0.2, pop: 1.8, ripple: 1.5, pulse: 1.2, sparks: 15 },
    },
    club: {
      about: 'A club remix: three big dots over a wide violet floor pulse and bright cyan rings, glowing hard on every beat.',
      colors: ['#ff2df0', '#7a00ff', '#7df9ff'],
      glow: 1.2,
      params: { beats: 3, spacing: 0.54, dotSize: 0.2, twist: 0.26, pop: 1.4, ripple: 1.8, pulse: 1.8, sparks: 11 },
    },
    calm: {
      about: 'A slow ambient groove: three large dots stack gently with a small breathing ring and a soft low pulse.',
      params: { beats: 3, spacing: 0.5, dotSize: 0.21, twist: 0.22, pop: 0.4, ripple: 0.5, pulse: 0.55, sparks: 3 },
      speed: 0.8,
    },
    marker: {
      about: 'A compact rhythm-game marker: three big tidy dots in a straight column with a broad glow pulse and no rings or flecks.',
      params: { beats: 3, spacing: 0.36, dotSize: 0.18, twist: 0, pop: 0.5, ripple: 0, pulse: 1.1, sparks: 0 },
      scale: 0.85,
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
