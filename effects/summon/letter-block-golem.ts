import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { alphabetRing, letterBlock } from '../../shapes/letter-block-golem.ts';

type Controls = 'swirl' | 'turns' | 'tumble' | 'lock' | 'golemScale' | 'ringSize' | 'glyphGlow' | 'sparks' | 'burst';

/** The whole play, in seconds. */
const DUR = 2.4;
/** Half-height of a just-arrived block, relative to its `size`, used by the fallback tile. */
const TILE = 1.05;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

const gauss = (t: number, at: number, w: number): number => {
  const z = (t - at) / w;
  return Math.exp(-z * z);
};

/** Five-by-five blocky capitals, one row per entry, left to right, as bit masks. */
const FONT: Record<string, readonly [number, number, number, number, number]> = {
  L: [16, 16, 16, 16, 31],
  E: [31, 16, 30, 16, 31],
  T: [31, 4, 4, 4, 4],
  R: [30, 17, 30, 18, 17],
  B: [30, 17, 30, 17, 30],
  O: [14, 17, 17, 17, 14],
  C: [15, 16, 16, 16, 15],
  K: [17, 18, 28, 18, 17],
  S: [15, 16, 14, 1, 30],
};

interface BlockDef {
  /** Local slot: right, away (positive is further from the viewer) and height above the floor. */
  x: number;
  away: number;
  h: number;
  /** Half-width of the block in units. */
  size: number;
  glyph: keyof typeof FONT;
  /** Arrival relative to the lock time, in seconds. */
  delta: number;
  /** Flight start, in seconds. */
  start: number;
  colors: readonly [Role, Role, Role];
}

/** Golem built bottom-up: two feet, two legs, hips, chest, two arms, two fists, head. */
const GOLEM: readonly BlockDef[] = [
  { x: -0.64, away: -0.18, h: 0.34, size: 0.34, glyph: 'L', delta: -0.20, start: 0.02, colors: ['secondary', 'primary', 'accent'] },
  { x: 0.64, away: -0.18, h: 0.34, size: 0.34, glyph: 'E', delta: -0.20, start: 0.02, colors: ['secondary', 'primary', 'accent'] },
  { x: -0.54, away: -0.02, h: 0.72, size: 0.36, glyph: 'T', delta: -0.13, start: 0.04, colors: ['secondary', 'primary', 'accent'] },
  { x: 0.54, away: -0.02, h: 0.72, size: 0.36, glyph: 'T', delta: -0.13, start: 0.04, colors: ['secondary', 'primary', 'accent'] },
  { x: 0, away: -0.02, h: 1.22, size: 0.46, glyph: 'R', delta: -0.07, start: 0.07, colors: ['primary', 'secondary', 'accent'] },
  { x: 0, away: 0.00, h: 1.88, size: 0.56, glyph: 'B', delta: -0.02, start: 0.09, colors: ['primary', 'secondary', 'accent'] },
  { x: -0.92, away: -0.05, h: 1.80, size: 0.38, glyph: 'L', delta: -0.10, start: 0.06, colors: ['secondary', 'primary', 'accent'] },
  { x: 0.92, away: -0.05, h: 1.80, size: 0.38, glyph: 'O', delta: -0.10, start: 0.06, colors: ['secondary', 'primary', 'accent'] },
  { x: -1.02, away: -0.16, h: 1.12, size: 0.42, glyph: 'C', delta: 0.02, start: 0.10, colors: ['accent', 'secondary', 'core'] },
  { x: 1.02, away: -0.16, h: 1.12, size: 0.42, glyph: 'K', delta: 0.02, start: 0.10, colors: ['accent', 'secondary', 'core'] },
  { x: 0, away: 0.02, h: 2.55, size: 0.42, glyph: 'S', delta: 0.08, start: 0.12, colors: ['core', 'primary', 'accent'] },
];

function build(fx: Fx<Controls>): void {
  const p = fx.p as Record<Controls, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const D = DUR;
  const lock = p.lock;
  const tOut = Math.min(lock + 0.78, D - 0.5);
  const outSpan = Math.max(0.12, D - tOut);
  const soft = fx.look.edge > 0.2;
  const wind = fx.look.wind;
  const g = p.golemScale * k;
  const ringR = p.ringSize * k;
  const ringHalf = ringR / 0.8;
  const burst = p.burst * k;

  // One random phase per golem block, drawn in one fixed order so a restyle redraws the same play.
  const rnd = GOLEM.map(() => [fx.rand.next(), fx.rand.next(), fx.rand.next()] as const);

  // ---- the alphabet circle on the floor, drawn first so the golem stands over it.
  const ringSpin0 = fx.rand.angle();
  const ringRate = (calm ? 0.08 : 0.2) * TAU;
  fx.shape(alphabetRing, {
    name: 'ring', space: 'ground', at: 0, dur: D,
    size: (u) => {
      const t = u * D;
      const growIn = ease.outCubic(clamp01(t / 0.34));
      const oq = clamp01((t - tOut) / outSpan);
      return ringHalf * (0.18 + 0.82 * growIn) * (0.92 + 0.08 * gauss(t, lock, 0.14)) * (1 - ease.in(oq));
    },
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: (u) => 1 - smooth(clamp01((u * D - (D - 0.34)) / 0.32)),
    glow: 0.85,
    p: {
      spin: (u) => ringSpin0 + ringRate * u * D,
      pulse: (u) => {
        const t = u * D;
        return 1.15 * gauss(t, lock, 0.085) + 0.12 * (0.5 + 0.5 * Math.sin(t * TAU * 2.4));
      },
      glow: p.glyphGlow,
      letters: clamp01(0.82 + 0.18 * p.glyphGlow),
    },
  });

  // ---- shock ring leaving the alphabet circle as the blocks lock.
  const shockAt = Math.max(0, lock - 0.02);
  const shockDur = Math.max(0.22, Math.min(0.64, D - shockAt - 0.08));
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: shockAt, dur: shockDur,
    size: ringHalf * (0.95 + 0.35 * p.burst),
    color: 'secondary', color2: 'core', glow: 0.8,
    alpha: (u) => 1 - smooth(clamp01((u - 0.5) / 0.5)),
    p: {
      radius: ramp(0.34, 0.86, ease.outCubic),
      width: (u) => 0.13 * burst * (1 - ease.out(u)),
      bloom: 0.5,
    },
  });

  // ---- the golem blocks: rigid glowing cubes assembled in space from their own swirl round each slot.
  for (const [i, def] of GOLEM.entries()) {
    const rd = rnd[i] ?? [0.5, 0.5, 0.5];
    const r1 = rd[0];
    const r2 = rd[1];
    const r3 = rd[2];
    const start = def.start;
    const arrive = lock + def.delta;
    const flight = Math.max(0.22, arrive - start);
    const q = (t: number): number => clamp01((t - start) / flight);
    const oq = (t: number): number => clamp01((t - tOut) / outSpan);
    const base = def.size * g;
    const spread = p.swirl * k * (0.5 + 0.8 * r1);
    const outPush = (0.32 + 0.32 * r2) * g * (calm ? 0.35 : 1);
    const dir = r3 < 0.5 ? 1 : -1;
    const turns = p.turns * (0.6 + 0.8 * r1) * (calm ? 0.4 : 1) * dir;
    const tumble = p.tumble * (0.55 + 0.7 * r2) * (calm ? 0.3 : 1) * (r1 < 0.5 ? 1 : -1);
    const tiltPhase = (r3 * 2 - 1) * Math.PI;
    const yaw = (r1 * 2 - 1) * 0.35;

    // Desired offset of the block from its slot, in the ground plane before the game's wind adds its push.
    const orbit = (t: number): [number, number] => {
      const e = smooth(q(t));
      const o = ease.in(oq(t));
      const r = spread * (1 - e) + outPush * o;
      const a = yaw + turns * TAU * (1 - e) + 0.7 * o * dir;
      return [r * Math.cos(a), r * Math.sin(a)];
    };
    // Cancel the steady wind the core adds to a flying mesh, so the formation still closes on the golem.
    const localRadius = (t: number): number => {
      const [ox, oy] = orbit(t);
      return Math.hypot(ox - wind * t * t * 0.5, oy);
    };
    const localAngle = (t: number): number => {
      const [ox, oy] = orbit(t);
      return Math.atan2(oy, ox - wind * t * t * 0.5);
    };
    const sizeAt = (t: number): number => {
      const qq = q(t);
      const appear = ease.outCubic(clamp01((t - start) / 0.16));
      const grow = 0.42 + 0.58 * smooth(qq);
      const pop = 1 + 0.16 * gauss(t, arrive, 0.085);
      return base * grow * appear * pop * (1 - ease.in(oq(t)));
    };
    const erodeAt = (t: number): number => {
      const from = tOut + 0.08;
      if (t <= from) return 0;
      return smooth(clamp01((t - from) / Math.max(0.1, D - 0.05 - from)));
    };
    const rows = FONT[def.glyph]!;
    const [x0, away0, h0] = [def.x * g, def.away * g, def.h * g];

    fx.mesh({
      name: 'blocks',
      geometry: 'chunks',
      count: 1,
      variation: 0,
      speed: 0,
      lift: 0,
      gravity: 0,
      drag: 0,
      spin: 0,
      at: 0,
      dur: D,
      pos: [x0, away0, h0],
      size: (u) => sizeAt(u * D),
      radius: (u) => localRadius(u * D),
      rot: (u) => localAngle(u * D),
      tilt: (u) => {
        const t = u * D;
        const e = smooth(q(t));
        const o = ease.in(oq(t));
        return tumble * TAU * (1 - e) + tiltPhase * (1 - e) + 0.5 * o;
      },
      erode: (u) => erodeAt(u * D),
      color: def.colors[0],
      color2: def.colors[1],
      color3: def.colors[2],
      rim: 0.55,
      emissive: 0.3,
      fallback: {
        shape: letterBlock,
        spec: {
          name: 'blocks', at: 0, dur: D,
          pos: (u) => {
            const t = u * D;
            const [ox, oy] = orbit(t);
            const px = x0 + ox;
            const py = away0 + oy;
            return [px, 0.866 * h0 + 0.5 * py];
          },
          size: (u) => TILE * sizeAt(u * D),
          color: def.colors[0], color2: def.colors[1], color3: def.colors[2],
          alpha: (u) => 1 - ease.in(oq(u * D)),
          glow: 0.6,
          p: { r0: rows[0], r1: rows[1], r2: rows[2], r3: rows[3], r4: rows[4] },
        },
      },
    });
  }

  // ---- soft halo round the golem's chest (soft themes only, so flat themes stay crisp).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', at: 0.02, dur: D - 0.06,
      pos: [0, 1.45 * g],
      size: (u) => {
        const t = u * D;
        const rise = ease.outCubic(clamp01(t / 0.5));
        const pulse = 1 + 0.16 * gauss(t, lock, 0.16);
        return (0.75 + 1.05 * g) * rise * pulse;
      },
      color: 'primary', color2: 'core', glow: 0.9,
      alpha: (u) => {
        const t = u * D;
        const lockP = gauss(t, lock, 0.2);
        const outK = 1 - smooth(clamp01((t - tOut) / outSpan));
        return clamp01((0.16 + (0.55 + 0.45 * p.burst) * lockP) * outK);
      },
      p: { radius: 0.95, power: 1.8 },
    });
  }

  // ---- sparks thrown off the forming golem when the blocks lock (in 3D, from its chest).
  fx.field({
    name: 'sparks', sprite: 'flare', at: shockAt, count: Math.max(6, Math.round(p.sparks * fx.intensity)),
    life: [0.32, 0.78],
    from3d: { shape: 'sphere', at: [0, 1.15 * g, 0], r: 0.55 * g },
    speed: [0.9 * k, 2.7 * k], drag: 2.4, gravity: 1.15 * k,
    size: [0.032 * k, 0.072 * k], sizeOver: (u) => Math.sin(Math.PI * Math.min(1, u * 1.05)),
    spin: [-5, 5], aspect: [1, 1.9], color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // ---- small motes lifting off the alphabet circle while the blocks rise.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.04, dur: D - 0.04,
    count: Math.max(6, Math.round(18 * fx.intensity)), emit: 1.45, life: [0.35, 0.7],
    from3d: { shape: 'sphere', at: [0, 0.25 * g, 0], r: 0.85 * g },
    speed: [0.12 * k, 0.42 * k], drag: 1.1, gravity: -0.6,
    size: [0.03 * k, 0.066 * k], sizeOver: (u) => 1 - u * u,
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.8], [1, 0]),
    color: ['accent', 'primary', 'core'], glow: 0.85,
  });

  fx.sound('rise', { at: 0.02, volume: 0.34 });
  fx.sound('boom', { at: lock, volume: 0.42 });
  fx.sound('chime', { at: lock + 0.02, volume: 0.32 });
  fx.sound('sparkle', { at: lock + 0.08, volume: 0.28 });
  fx.feel({ at: lock, shake: 0.16, zoom: 0.02, hitstop: 26 });
  fx.signal('formed', lock);
}

export default defineEffect({
  id: 'summon.letter-block-golem',
  title: 'Glowing letter blocks form golem',
  category: 'summon',
  use: 'Play on the floor when a construct of glowing alphabet blocks spirals out of a summoning ring and locks into a golem.',
  find: {
    en: ['glowing letter blocks form golem', 'alphabet blocks assemble golem', 'rune blocks summon golem', 'letter cube construct', 'glowing blocks rise into golem'],
    zh: ['发光字母方块组成魔像', '字母积木拼成魔像', '符文方块召唤石像', '发光方块拼装傀儡'],
  },
  events: ['spawn', 'spawn.enemy', 'spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.75,
  center: [0, 0.72],
  extentMax: 4.3,
  kind: 'debris',
  objects: [],
  params: {
    swirl: { default: 0.95, min: 0.35, max: 1.8, about: 'How far from its slot each block starts its spiral, in units; 0 starts in the slot.' },
    turns: { default: 1.0, min: 0.25, max: 2.0, about: 'Turns each block makes round its slot before snapping in.' },
    tumble: { default: 1.1, min: 0.2, max: 2.4, about: 'How many times each block tumbles over before landing upright.' },
    lock: { default: 1.05, min: 0.7, max: 1.35, about: 'Seconds until the blocks lock together into the golem.' },
    golemScale: { default: 1.0, min: 0.7, max: 1.2, about: 'Size of the whole golem figure.' },
    ringSize: { default: 1.32, min: 0.9, max: 1.7, about: 'Radius of the glowing alphabet ring on the floor.' },
    glyphGlow: { default: 1.0, min: 0.3, max: 1.7, about: 'Brightness of the letters and halo around the alphabet ring.' },
    sparks: { default: 26, min: 8, max: 48, about: 'Number of sparks thrown off when the blocks lock.' },
    burst: { default: 1.0, min: 0.5, max: 1.5, about: 'Size and strength of the shock ring and chest flash when the golem forms.' },
  },
  variants: {
    mini: {
      about: 'A small quick golem that snaps together in under a second over a tight ring.',
      params: { golemScale: 0.72, ringSize: 1.0, swirl: 0.6, lock: 0.75, tumble: 0.7, sparks: 12, burst: 0.7 },
    },
    colossus: {
      about: 'A huge bronze-gold golem rising slowly over a wide ring with heavy tumbling blocks.',
      colors: ['#ffb347', '#b45a1c', '#ffe9a8', '#fff6d8'],
      params: { golemScale: 1.2, ringSize: 1.68, swirl: 1.7, lock: 1.3, tumble: 1.9, sparks: 44, burst: 1.4, glyphGlow: 1.3 },
      speed: 0.9,
    },
    storm: {
      about: 'Cold blue-white blocks whirling wide with a bright burst and plenty of sparks.',
      colors: ['#7fe0ff', '#2b6cff', '#d8f6ff', '#ffffff'],
      params: { turns: 1.9, tumble: 2.2, swirl: 1.6, lock: 0.95, burst: 1.5, sparks: 46, glyphGlow: 1.4 },
    },
    quiet: {
      about: 'A dusty quiet stone golem with dim lettering, a gentle swirl and only a handful of sparks.',
      colors: ['#b9a7c9', '#5b4b6b', '#e7dff0', '#f7f2ff'],
      params: { glyphGlow: 0.45, sparks: 8, turns: 0.35, tumble: 0.4, swirl: 0.55, lock: 1.25, burst: 0.6 },
      speed: 0.9,
    },
  },
  build,
});
