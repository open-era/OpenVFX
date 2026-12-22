import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

/** Whole play, in seconds. */
const DURATION = 3.1;
/** When the first toll sounds and how far apart the tolls are. */
const TOLL0 = 0.12;
const TOLL_GAP = 0.56;
/** How long one sound wave takes to cross the whole patch at waveSpeed 1, in seconds. */
const WAVE_TIME = 1.2;
/** Radius of a sound wave at its birth and the clearance it sweeps past the patch edge. */
const R0 = 0.28;
const R_MARGIN = 0.55;
/** Furthest uv radius the ground ring reaches inside its quad, leaving room for the soft halo. */
const RING_UV = 0.93;
/** Height of the bottom of the bell above the ground, in its own units. */
const BELL_H = 1.58;
/** How tall the bell's lathe profile is at size 1. */
const BELL_LEN = 1.03;
/** A blade bends quickly when the wave reaches it, then springs back and settles. */
const RISE = 0.085;
const DECAY = 1.9;
const FREQ = 5.5;
/** Blades grow in at the start and draw back into the ground at the end. */
const GROW = 0.16;
const RETRACT0 = 2.68;
/** Front-to-back radius of the patch as a share of its width. */
const DEPTH = 0.72;

type Param = 'blades' | 'height' | 'width' | 'span' | 'bend' | 'tolls' | 'waveSpeed' | 'bellSize' | 'swing' | 'motes' | 'pollen';

/** A lathed hand-bell: flared skirt and lip at the bottom, rounded shoulder, neck and a small finial on top. */
const BELL_PROFILE: readonly (readonly [number, number])[] = [
  [0.10, 0.00],
  [0.34, 0.025],
  [0.38, 0.09],
  [0.35, 0.22],
  [0.33, 0.40],
  [0.30, 0.54],
  [0.22, 0.68],
  [0.14, 0.79],
  [0.085, 0.86],
  [0.115, 0.93],
  [0.055, 1.00],
];

const BELL_GEOMETRY = { kind: 'lathe', profile: BELL_PROFILE, segments: 14 } as const;

type Blade = {
  rx: number;
  rz: number;
  len: number;
  wid: number;
  /** Direction toward the bell in the ground plane. */
  yaw: number;
  /** Direction the blade starts in, slightly off the bell direction. */
  restYaw: number;
  /** How far from upright the blade rests at the root. */
  restLean: number;
  phase: number;
  sway: number;
  gain: number;
  palette: readonly Role[];
  glow: number;
  /** Times each toll's wave front reaches this root. */
  arrivals: readonly number[];
  /** Seconds between the wave passing and the blade settling back upright. */
  settle: number;
};

function scene(fx: Fx<Param>) {
  const { blades, height, width, span, bend, tolls, waveSpeed, bellSize, swing, motes, pollen } = fx.p;
  const calm = fx.reduced === true;
  const nTolls = Math.max(1, Math.min(4, Math.round(tolls)));
  const nBlades = Math.max(1, Math.round(blades * fx.intensity));
  const waveDur = WAVE_TIME / waveSpeed;
  const R1 = span + R_MARGIN;
  const quad = R1 / 0.95;
  const lastToll = TOLL0 + (nTolls - 1) * TOLL_GAP;

  /** Wave front progress 0..1 from a root's distance to the bell (inverse of the ring's ease.out radius). */
  const startUv = R0 / quad;
  const frontInv = (d: number): number => {
    const p = clamp01((d / quad - startUv) / (RING_UV - startUv));
    return 1 - Math.sqrt(1 - p);
  };
  const arrivalAt = (d: number, j: number): number => TOLL0 + j * TOLL_GAP + waveDur * frontInv(d);

  /** Blade envelope: quick sprout at the start, draw back into the ground at the end. */
  const growAt = (t: number): number => ease.outCubic(clamp01(t / GROW));
  const retractAt = (t: number): number => 1 - ease.in(clamp01((t - RETRACT0) / (DURATION - RETRACT0)));
  const envAt = (t: number): number => growAt(t) * retractAt(t);

  /** The bell's rock as it rings, damping out after the last toll. */
  const bellSwing = (t: number): number => {
    const rock = Math.cos((Math.PI * (t - TOLL0)) / TOLL_GAP);
    const after = ease.smooth(clamp01((t - lastToll) / 0.9));
    return 0.13 * swing * rock * (1 - after) * envAt(t);
  };
  const bellCenterAt = (t: number): Vec3 => {
    const tilt = bellSwing(t);
    const h = 0.52 * BELL_LEN * bellSize;
    return [Math.sin(tilt) * h, BELL_H + Math.cos(tilt) * h, 0];
  };

  // ---- The bell: a lathed bronze bell hovering over the grass, rocking as each toll sounds.
  fx.mesh({
    name: 'bell',
    geometry: BELL_GEOMETRY,
    size: (u: number): number => bellSize * envAt(u * DURATION),
    pos: (u: number): Vec3 => {
      const t = u * DURATION;
      const env = envAt(t);
      return [0, 0, BELL_H + 0.025 * env * Math.sin(TAU * 0.85 * t)];
    },
    tilt: (u: number): number => bellSwing(u * DURATION),
    count: 1,
    variation: 0,
    spin: 0,
    speed: 0,
    lift: 0,
    gravity: 0,
    drag: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.45,
    fallback: 'none',
  });

  // ---- Sound itself: a halo ring pulsing off the bell and a wave rolling out over the grass at each toll.
  for (let j = 0; j < nTolls; j++) {
    const toll = TOLL0 + j * TOLL_GAP;
    fx.shape(ring, {
      name: 'sound',
      at: toll,
      dur: 0.5,
      size: (u: number): number => bellSize * (0.4 + 0.72 * ease.outCubic(clamp01(u))),
      pos: (u: number): Vec3 => bellCenterAt(toll + u * 0.5),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.85,
      p: { radius: 0.82, width: (u: number): number => 0.15 - 0.11 * ease.outCubic(clamp01(u)), bloom: 0 },
      alpha: (u: number): number => 1 - ease.in(clamp01(u)),
    });
    fx.shape(ring, {
      name: 'sound',
      space: 'ground',
      at: toll,
      dur: waveDur,
      pos: [0, 0, 0.03],
      size: quad,
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      glow: 0.6,
      p: {
        radius: (u: number): number => startUv + (RING_UV - startUv) * ease.out(clamp01(u)),
        width: (u: number): number => 0.055 - 0.038 * ease.out(clamp01(u)),
      },
      alpha: (u: number): number => 1 - ease.in(clamp01((u - 0.62) / 0.38)),
    });
  }

  // ---- Grass: blades rooted across the ground in three dimensions, each curving toward the bell as the wave hits.
  const list: Blade[] = [];
  const spacing = TAU / nBlades;
  const seedAngle = fx.rand.angle();
  for (let i = 0; i < nBlades; i++) {
    const ang = seedAngle + (i + fx.rand.range(0.1, 0.9)) * spacing;
    const rr = span * Math.sqrt(0.05 + 0.95 * fx.rand.next());
    const rx = Math.cos(ang) * rr;
    const rz = Math.sin(ang) * rr * DEPTH;
    const d = Math.hypot(rx, rz);
    const yaw = d > 0.08 ? Math.atan2(-rz, -rx) : fx.rand.angle();
    const depthT = clamp01((rz / (span * DEPTH)) * 0.5 + 0.5);
    const len = height * (0.62 + 0.44 * fx.rand.next()) * (0.84 + 0.24 * depthT);
    const wid = width * (0.82 + 0.3 * fx.rand.next()) * (0.84 + 0.22 * depthT);
    const arrivals: number[] = [];
    for (let j = 0; j < nTolls; j++) arrivals.push(arrivalAt(d, j));
    list.push({
      rx,
      rz,
      len,
      wid,
      yaw,
      restYaw: yaw + fx.rand.range(-0.35, 0.35),
      restLean: fx.rand.range(-0.14, 0.14),
      phase: fx.rand.next(),
      sway: fx.rand.range(0.03, 0.075),
      gain: fx.rand.range(0.8, 1.1),
      palette: depthT > 0.66 ? ['secondary', 'primary', 'accent', 'core'] : ['secondary', 'primary', 'accent'],
      glow: 0.12 + 0.2 * depthT,
      arrivals,
      settle: calm ? 4.2 : DECAY,
    });
  }
  list.sort((a, b) => a.rz - b.rz);

  const waveAt = (b: Blade, t: number): number => {
    let sum = 0;
    for (let j = 0; j < b.arrivals.length; j++) {
      const dt = t - (b.arrivals[j] ?? 0);
      if (dt > 0 && dt < RISE) {
        sum += ease.outCubic(dt / RISE);
      } else if (dt >= RISE) {
        const e = dt - RISE;
        sum += calm
          ? Math.exp(-e * b.settle)
          : Math.exp(-e * b.settle) * (0.75 + 0.25 * Math.cos(e * FREQ));
      }
    }
    return Math.max(0, Math.min(1.16, sum));
  };

  for (const b of list) {
    const path = (s: number, u: number): Vec3 => {
      const t = u * DURATION;
      const env = envAt(t);
      const len = b.len * env;
      const sway = b.sway * (calm ? 0.35 : 1) * Math.sin(TAU * (0.55 * t + b.phase));
      const rest = b.restLean + sway;
      const B = bend * b.gain * waveAt(b, t) * (calm ? 0.55 : 1);
      const steps = 6;
      const ds = s / steps;
      let px = 0;
      let py = 0;
      let pz = 0;
      for (let j = 0; j < steps; j++) {
        const q = (j + 0.5) * ds;
        const th = rest + B * Math.pow(q, 1.25);
        const ah = b.restYaw + (b.yaw - b.restYaw) * q;
        px += Math.sin(th) * Math.cos(ah) * len * ds;
        py += Math.cos(th) * len * ds;
        pz += Math.sin(th) * Math.sin(ah) * len * ds;
      }
      return [b.rx + px, Math.max(0, py), b.rz + pz];
    };
    fx.ribbon({
      name: 'grass',
      path,
      width: (u: number): number => b.wid * envAt(u * DURATION),
      taper: (s: number): number => Math.pow(1 - s, 0.75) * (0.55 + 0.45 * Math.min(1, s / 0.1)),
      color: b.palette,
      alpha: (u: number): number => retractAt(u * DURATION),
      glow: b.glow,
      segments: 6,
    });
  }

  // ---- Chime motes shaken off the bell at each toll.
  const nGlints = Math.round(motes * fx.intensity);
  if (nGlints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'mote',
      count: nGlints,
      at: Math.max(0, TOLL0 - 0.02),
      emit: TOLL_GAP * (nTolls - 1) + 0.14,
      life: [0.55, 0.95],
      from: { shape: 'box', w: 0.6 * bellSize, h: 0.4 * bellSize, at: [0, BELL_H + 0.52 * BELL_LEN * bellSize] },
      flight: {
        from3d: { shape: 'sphere', at: [0, BELL_H + 0.52 * BELL_LEN * bellSize, 0], r: 0.3 * bellSize },
        tilt: 0.18,
        dragZ: 1.2,
        flowZ: 0.12,
      },
      dir: Math.PI / 2,
      spread: 1.6,
      speed: [0.35, 0.95],
      gravity: -0.32,
      drag: 1.4,
      size: [0.065, 0.11],
      sizeOver: keys([0, 0], [0.18, 1], [1, 0]),
      alphaOver: fade(0.12, 0.5),
      wobble: { amp: 0.05, freq: 2.2 },
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
    });
  }

  // ---- Pale pollen shaken loose from the blades as each wave front passes through the patch.
  const nPollen = Math.round(pollen * fx.intensity);
  if (nPollen > 0) {
    const spots = 4;
    const per = Math.max(1, Math.round(nPollen / (nTolls * spots)));
    for (let j = 0; j < nTolls; j++) {
      for (let s = 0; s < spots; s++) {
        const ang = (s + 0.5 + 0.3 * fx.rand.next()) * (TAU / spots) + j * 0.9 + fx.rand.range(-0.25, 0.25);
        const rr = span * (0.35 + 0.45 * fx.rand.next());
        const sx = Math.cos(ang) * rr;
        const sz = Math.sin(ang) * rr * DEPTH;
        const arrival = arrivalAt(Math.hypot(sx, sz), j);
        if (arrival + 0.75 <= DURATION) {
          fx.sprites({
            name: 'fluff',
            sprite: 'mote',
            at: arrival,
            count: per,
            life: [0.42, 0.72],
            from: { shape: 'point', at: [sx, 0.5] },
            flight: { from3d: { shape: 'sphere', at: [sx, 0.5, sz], r: 0.32 }, tilt: 0.35, dragZ: 1.4, flowZ: 0.08 },
            dir: Math.PI / 2 + fx.rand.range(-0.55, 0.55),
            spread: 1.0,
            speed: [0.5, 1.3],
            gravity: 1.0,
            drag: 1.6,
            size: [0.05, 0.09],
            sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
            alphaOver: fade(0.1, 0.45),
            rot: [0, TAU],
            spin: [-1.5, 1.5],
            color: ['accent', 'primary', 'core'],
            glow: 0.4,
          });
        }
      }
    }
  }

  for (let j = 0; j < nTolls; j++) {
    fx.sound('chime', { at: TOLL0 + j * TOLL_GAP, volume: 0.34, pitch: 1 + 0.03 * j });
  }
  fx.sound('shimmer', { at: Math.max(0, TOLL0 - 0.04), volume: 0.12, pitch: 1.2 });
}

export default defineEffect({
  id: 'nature.grass-bends-toward-sound',
  title: 'Grass bending toward a ringing bell',
  category: 'nature',
  kind: 'wave',
  objects: ['bell'],
  use: 'Place over a patch of grass when a bell tolls above it: sound rings roll outward and every blade leans inward toward the sound, then settles.',
  find: {
    en: ['grass bends toward sound', 'grass bending toward a bell', 'grass leaning to a chime', 'sound wave through grass', 'listening grass', 'grass swaying to bell tolls', 'blades bow toward ringing bell'],
    zh: ['草向声音弯曲', '草叶朝铃声倾斜', '铃声让草弯下', '声波穿过草丛', '倾听的草地', '小草朝钟声弯腰'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.25,
  extentMax: 3.85,
  params: {
    blades: { default: 48, min: 20, max: 60, about: 'How many grass blades are rooted around the patch. Rounded to a whole number.' },
    height: { default: 1.2, min: 0.78, max: 1.5, about: 'Length of the tallest blades, in units.' },
    width: { default: 0.2, min: 0.13, max: 0.28, about: 'Full width of a blade at its root, in units.' },
    span: { default: 2.3, min: 1.6, max: 3.0, about: 'Radius of the patch of grass and of the sound wave that crosses it, in units.' },
    bend: { default: 1.0, min: 0.4, max: 1.3, about: 'How far a blade leans toward the bell at the wave peak, in radians: 0.4 a slight stoop, 1.3 bows almost flat.' },
    tolls: { default: 3, min: 1, max: 4, about: 'How many times the bell tolls, each sending its own sound wave across the grass. Rounded to a whole number.' },
    waveSpeed: { default: 1.4, min: 0.95, max: 2.0, about: 'How fast each sound wave travels across the patch; higher makes the blades answer sooner.' },
    bellSize: { default: 1.0, min: 0.75, max: 1.3, about: 'Size of the ringing bell, in units of its profile height.' },
    swing: { default: 1, min: 0, max: 1.6, about: 'How far the bell rocks from side to side as it rings; 0 holds it still.' },
    motes: { default: 18, min: 0, max: 30, about: 'Glowing motes shaken off the bell at its tolls. 0 for none.' },
    pollen: { default: 16, min: 0, max: 28, about: 'Pollen specks knocked up from the grass as each wave passes. 0 for none.' },
  },
  variants: {
    meadow: {
      about: 'A lush green meadow: dense, short blades bow quickly toward a small quiet bell.',
      colors: ['#57c84d', '#1d6b3a', '#f2e46b', '#ffffff'],
      params: { blades: 54, height: 0.9, width: 0.17, span: 2.2, bend: 0.85, waveSpeed: 1.75, bellSize: 0.8, motes: 22, pollen: 24 },
    },
    reeds: {
      about: 'Tall amber marsh reeds: sparse, thin stalks bend far toward a deep, high-swinging bell.',
      colors: ['#d9a441', '#7a4a1c', '#ffe7a3', '#fff5dc'],
      speed: 0.9,
      params: { blades: 24, height: 1.42, width: 0.13, span: 2.45, bend: 1.25, tolls: 2, waveSpeed: 1.05, bellSize: 1.25, swing: 1.4, motes: 8, pollen: 8 },
    },
    chime: {
      about: 'A pale frost chime: turquoise grass shivers through four rapid waves from a large bright bell.',
      colors: ['#8fe6ff', '#2f6fa8', '#ffe68a', '#ffffff'],
      params: { blades: 40, height: 1.05, width: 0.19, span: 2.4, bend: 1.05, tolls: 4, waveSpeed: 1.95, bellSize: 1.25, swing: 1.25, motes: 28, pollen: 18 },
    },
  },
  build: scene,
  reduced: scene,
});
