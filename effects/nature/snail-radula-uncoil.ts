import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';

type Params = 'reach' | 'coils' | 'spool' | 'girth' | 'teeth' | 'toothDepth' | 'waves' | 'sway' | 'unroll' | 'droplets' | 'glints';

/** The mouth anchor where the feeding ribbon leaves the coil. */
const AX = 0;
const AY = -0.18;

const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full play and the calm (reduced-motion) version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, coils, spool, girth, teeth, toothDepth, waves, sway, unroll, droplets, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const phase = fx.rand.angle();
  const twist = fx.rand.range(-0.25, 0.25);

  const rch = reach * k;
  const spr = spool * k;
  const band = girth * k;
  const amp = sway * k * (calm ? 0.38 : 1);
  const lead = 0.12 * k;
  const coilDepth = spr * 0.22;
  const toothCount = Math.max(2, Math.round(teeth));

  // 0 at the start, 1 once the ribbon is paid out, held until the short close.
  const paid = (u: number): number => {
    const time = u * D;
    if (calm) return 0.58 + 0.24 * smooth(time / (0.75 * D));
    return smooth(time / Math.max(0.12, unroll));
  };
  // The band opens quickly and closes cleanly to nothing before the end (no ghost in flat themes).
  const show = (u: number): number => smooth(u / 0.035) * smooth((0.975 - u) / 0.13);
  const fade = (u: number): number => smooth((0.98 - u) / 0.1);

  // The ribbon path: a shrinking 3D coil at the mouth, handing off to a helicoidal tongue reaching +x.
  const path = (s: number, u: number): Vec3 => {
    const p = paid(u);
    const left = 1 - 0.86 * p;
    const split = 0.82 * left;
    if (s >= split) {
      const t = (s - split) / (1 - split);
      const theta = phase + TAU * waves * t - TAU * 0.24 * (calm ? 0.4 : 1) * u;
      const env = smooth(t / 0.18) * (0.62 + 0.38 * t);
      const x = AX + (lead + rch * p) * t;
      const y = AY + 0.14 * t * t + amp * 0.62 * Math.sin(theta) * env;
      const z = amp * Math.cos(theta) * env;
      return [x, y, z];
    }
    const q = s / split;
    const span = coils * TAU * Math.pow(left, 0.85);
    const radScale = 0.30 + 0.70 * left;
    const rTail = spr * radScale;
    const rExit = spr * 0.48 * radScale;
    const a = -span * (1 - q) + twist * (1 - q);
    const r = rExit + (rTail - rExit) * (1 - q);
    const cy = AY + rExit;
    return [
      AX + r * Math.sin(a),
      cy - r * Math.cos(a),
      coilDepth * Math.pow(1 - q, 0.9) * Math.sin(a * 0.85),
    ];
  };

  // Leaning saw teeth cut into both edges of the band: slow rise toward the tip, steep back.
  const serrate = (s: number): number => {
    const x = s * toothCount;
    const f = x - Math.floor(x);
    const tri = f < 0.68 ? f / 0.68 : (1 - f) / 0.32;
    return 1 - toothDepth * (1 - tri);
  };

  const glow = soft ? 0.16 : flat ? 0.04 : 0.1;
  const spineGlow = soft ? 0.28 : flat ? 0.05 : 0.18;

  // 1. The serrated feeding band itself, with a role gradient from the coiled tail to the reaching head.
  fx.ribbon({
    name: 'radula', path, head: 1, tail: 0, segments: 200,
    width: (u) => band * show(u), taper: serrate,
    color: ['secondary', 'primary', 'accent'],
    alpha: fade, glow,
  });
  // 2. The bright central ridge that runs down the middle of the ribbon, pinching toward the head.
  fx.ribbon({
    name: 'ridge', path: (s, u) => {
      const [x, y, z] = path(s, u);
      return [x, y, z + 0.03 * k];
    },
    head: 1, tail: 0, segments: 160,
    width: (u) => band * 0.18 * show(u), taper: (s) => 0.85 - 0.4 * s,
    color: ['core', 'accent', 'core'],
    alpha: fade, glow: spineGlow,
  });

  // 3. Mucus droplets flung off the uncoiling ribbon, launched through a small 3D sphere near the mouth.
  const dropAt = D * 0.06;
  const emit = Math.max(0.18, Math.min(unroll * 0.82, D - dropAt - 0.78));
  fx.sprites({
    name: 'droplets', sprite: 'mote',
    at: dropAt, emit,
    count: Math.max(1, Math.round(droplets * fx.intensity)),
    life: [0.36, 0.72],
    from: { shape: 'disc', r: 0.2 * k, at: [AX + 0.3 * k, AY] },
    dir: twist * 0.6, spread: 0.85 + 0.25 * waves / 3,
    speed: [(0.9 + 0.3 * sway) * k, (1.9 + 0.55 * sway) * k],
    gravity: 1.5, drag: 1.4,
    size: [0.045 * k, 0.1 * k], sizeOver: (u) => (1 - u) ** 1.15,
    aspect: [1, 1.35],
    color: ['core', 'accent', 'secondary'],
    alphaOver: (u) => Math.min(1, u / 0.04) * (1 - u) ** 0.7, glow: 0.45,
    flight: { from3d: { shape: 'sphere', at: [AX + 0.34 * k, AY + 0.02 * k, 0], r: 0.26 * k }, tilt: 0.34, dragZ: 1.1 },
  });

  // 4. Wet glints riding the ribbon's surging pull, spread through depth as they streak along +x.
  fx.sprites({
    name: 'glints', sprite: 'spark',
    at: D * 0.05, emit: Math.max(0.16, Math.min(unroll * 0.85, D - D * 0.05 - 0.62)),
    count: Math.max(1, Math.round(glints * fx.intensity)),
    life: [0.3, 0.56],
    from: { shape: 'disc', r: 0.22 * k, at: [AX + 0.16 * k, AY] },
    dir: 0, spread: 0.34,
    speed: [(1.0 + 0.25 * sway) * k, (1.8 + 0.5 * sway) * k],
    drag: 1.6, size: [0.036 * k, 0.075 * k], sizeOver: (u) => (1 - u) ** 1.4,
    aspect: [1.8, 3.4], rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    alphaOver: (u) => Math.min(1, u / 0.04) * (1 - u) ** 0.9, glow: 0.9,
    flight: { from3d: { shape: 'sphere', at: [AX + 0.18 * k, AY + 0.04 * k, 0], r: 0.3 * k }, tilt: 0.3, dragZ: 0.7 },
  });

  fx.sound('sweep', { at: 0.03, volume: 0.36, pitch: 0.92 });
  fx.sound('drip', { at: D * 0.52, volume: 0.16, pitch: 1.25 });
}

export default defineEffect({
  id: 'nature.snail-radula-uncoil',
  title: 'Serrated snail tongue uncoiling',
  category: 'nature',
  use: 'Play at a snail-like creature\'s mouth when its toothed feeding ribbon uncoils and reaches out to the right.',
  find: {
    en: ['serrated snail tongue uncoiling', 'snail radula unrolling', 'toothed feeding ribbon reaching out', 'serrated tongue coil unwinding', 'gastropod rasping tongue'],
    zh: ['锯齿状蜗牛舌展开', '蜗牛齿舌解卷', '带齿的取食带伸展', '蜗牛舌头弹出', '齿舌卷曲展开'],
  },
  events: ['attack.melee'],
  timing: 'once',
  duration: 2.1,
  extent: 2.0,
  extentMax: 3.1,
  center: [0.8, 0.35],
  kind: 'cord',
  objects: [],
  params: {
    reach: { default: 2.55, min: 1.6, max: 3.4, about: 'Distance the uncoiled ribbon reaches out from the mouth.' },
    coils: { default: 1.9, min: 1.1, max: 2.9, about: 'Number of turns wound in the resting coil.' },
    spool: { default: 0.98, min: 0.72, max: 1.26, about: 'Outside radius of the wound coil in units.' },
    girth: { default: 0.44, min: 0.28, max: 0.62, about: 'Width of the feeding band across its teeth.' },
    teeth: { default: 12, min: 6, max: 22, about: 'Number of serrated tooth rows along the ribbon.' },
    toothDepth: { default: 0.78, min: 0.35, max: 0.88, about: 'How deeply the saw teeth cut into the band edges.' },
    waves: { default: 2.3, min: 0.8, max: 3.6, about: 'Number of loops the extended tongue winds through.' },
    sway: { default: 0.4, min: 0.12, max: 0.72, about: 'Radius of the tongue\'s three-dimensional winding.' },
    unroll: { default: 1.15, min: 0.55, max: 1.65, about: 'Seconds spent paying the ribbon out of its coil.' },
    droplets: { default: 24, min: 6, max: 44, about: 'Mucus droplets flung from the uncoiling ribbon.' },
    glints: { default: 16, min: 4, max: 30, about: 'Wet glints streaking along the teeth.' },
  },
  variants: {
    ravenous: {
      about: 'A huge, fast-feeding tongue with deep teeth and a thick spray of mucus.',
      colors: ['#ff6a3d', '#c22f4a', '#ffd166', '#fff3cf'],
      params: { reach: 3.25, coils: 2.5, spool: 1.12, girth: 0.52, teeth: 22, toothDepth: 0.8, waves: 2.7, sway: 0.6, unroll: 0.8, droplets: 42, glints: 28 },
    },
    tender: {
      about: 'A small, slow and softly toothed ribbon that barely stirs the air as it unfurls.',
      colors: ['#b391ff', '#5d3b9e', '#ff9be0', '#fff2fb'],
      params: { reach: 1.95, coils: 1.35, spool: 0.82, girth: 0.3, teeth: 10, toothDepth: 0.38, waves: 1.4, sway: 0.2, unroll: 1.5, droplets: 9, glints: 7 },
    },
    hooked: {
      about: 'A sparse, hooked saw with wide teeth circling a tight, tall helix in green tones.',
      colors: ['#7bf06b', '#1f7a52', '#fff27e', '#f4ffe0'],
      params: { reach: 2.95, coils: 2.8, spool: 1.08, girth: 0.48, teeth: 8, toothDepth: 0.8, waves: 3.3, sway: 0.68, unroll: 0.95, droplets: 14, glints: 18 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
