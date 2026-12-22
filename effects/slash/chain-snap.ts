import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { LINK_EDGE, LINK_FACE, chainLink, snapFlare } from '../../shapes/chain-snap.ts';
import { scorch } from '../../shapes/matter.ts';

type Param = 'reach' | 'links' | 'whip' | 'waves' | 'recoil' | 'sparks' | 'spray' | 'snapSize' | 'glints';

const DURATION = 0.9;
// The instant the travelling wave reaches the tip and the chain snaps taut.
const SNAP = 0.18;
// Height of the chain's handle above the floor.
const AIR = 0.55;

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { reach, links, whip, waves, recoil, sparks, spray, snapSize, glints } = fx.p;
  const n = Math.max(2, Math.round(links));
  const k = Math.sqrt(fx.intensity);
  const L = reach;
  const H = whip * (calm ? 0.42 : 1);
  const ZW = H * 0.62;
  const snapR = snapSize * k * (calm ? 0.72 : 1);
  const flat = fx.look.solid > 0;
  const starRot = fx.rand.range(-0.55, 0.55);
  const lean = fx.rand.range(-0.08, 0.08);

  // The chain unrolls to full reach by SNAP, snaps taut, then draws back as it recoils.
  const ext = (t: number): number => {
    if (t <= SNAP) return 0.28 + 0.72 * ease.outCubic(t / SNAP);
    const r = clamp01((t - SNAP - 0.03) / 0.52);
    return 1 - recoil * ease.inOut(r);
  };
  // Wave amplitude: full during the lash, collapses at the taut snap, returns damped in the recoil.
  const amp = (t: number): number => {
    if (t <= SNAP) return 1;
    const w = t - SNAP;
    if (w < 0.06) return 1 - 0.92 * ease.outCubic(w / 0.06);
    const q = clamp01((w - 0.06) / 0.56);
    return 0.08 * (1 - ease.outCubic(q)) + 0.58 * Math.sin(Math.PI * q) * (1 - 0.25 * q);
  };
  const travel = (t: number): number => {
    const base = 0.72 * waves + 0.35;
    if (t <= SNAP) return (t / SNAP) * base;
    return base - 0.5 * ease.inOut(clamp01((t - SNAP - 0.06) / 0.56));
  };
  const env = (s: number): number => Math.sin(Math.PI * Math.pow(s, 0.9)) * (0.4 + 0.6 * s);
  // Chain centre line in effect units: x right, y height, z toward the viewer.
  const pathAt = (s: number, t: number): Vec3 => {
    const e = ext(t);
    const ph = TAU * (s * waves - travel(t));
    const wv = env(s) * amp(t);
    return [s * L * e, AIR + H * wv * Math.sin(ph), ZW * wv * Math.cos(ph * 0.86 + 0.6)];
  };

  const sOf = (i: number): number => i / (n - 1);
  // Links unroll from the handle outward in the first tenth of a second.
  const appear = (i: number, t: number): number => ease.outCubic(clamp01((t - (i / n) * 0.09) / 0.06));
  // They shrink away from the handle to the tip between 0.56 s and 0.80 s.
  const vanish = (i: number, t: number): number => 1 - ease.inCubic(clamp01((t - 0.58 - 0.03 * sOf(i)) / 0.15));
  const tangent = (i: number, t: number): number => {
    const s = sOf(i);
    const ds = 0.01;
    const a = pathAt(Math.max(0, s - ds), t), b = pathAt(Math.min(1, s + ds), t);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  // Link size follows the local spacing along the chain, so the links stay interlocked at every reach and recoil.
  const linkSize = (i: number, t: number): number => {
    const s = sOf(i);
    const ds = 0.02;
    const s0 = Math.max(0, s - ds), s1 = Math.min(1, s + ds);
    const a = pathAt(s0, t), b = pathAt(s1, t);
    const pitch = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / Math.max(1e-4, s1 - s0) / (n - 1);
    return pitch * 0.62 * appear(i, t) * vanish(i, t);
  };
  const linkTilt = (i: number, t: number): number => {
    const s = sOf(i);
    const ph = TAU * (s * waves - travel(t));
    return (i % 2 === 0 ? -1 : 1) * (calm ? 0.2 : 0.42) * env(s) * amp(t) * Math.sin(ph + 0.9);
  };

  // ---- 1. The iron chain: one solid mesh per link, alternating face-on and edge-on oval rings in space.
  for (let i = 0; i < n; i++) {
    const face = i % 2 === 0;
    const s = sOf(i);
    const pos = (u: number): Vec3 => pathAt(s, u * DURATION);
    const sz = (u: number): number => linkSize(i, u * DURATION);
    const rot = (u: number): number => tangent(i, u * DURATION) + lean;
    const tilt = (u: number): number => linkTilt(i, u * DURATION);
    const shine = (u: number): number => i * 1.25 + u * 2.2;
    fx.mesh({
      name: 'chain',
      geometry: face ? LINK_FACE : LINK_EDGE,
      space: 'view',
      count: 1,
      variation: 0,
      size: sz,
      pos,
      rot,
      tilt,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.6,
      emissive: 0.14,
      fallback: {
        shape: chainLink,
        spec: {
          pos,
          size: [sz, (u: number) => sz(u) * 0.66],
          rot,
          color: 'primary',
          color2: 'secondary',
          color3: 'accent',
          alpha: 1,
          glow: 0.08,
          p: { edge: face ? 0 : 1, shine },
        },
      },
    });
  }

  // ---- 2. Fog of sparks sprayed from the snap point through space, falling under real gravity.
  if (sparks >= 1) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: SNAP - 0.005,
      count: sparks * fx.intensity, emit: 0.08,
      life: [0.22, 0.5],
      from: { shape: 'point', at: [L, AIR] },
      flight: { from3d: { shape: 'sphere', at: [L, AIR, 0], r: 0.07 }, dragZ: 2.4 },
      speed: [0.24 * spray * (calm ? 0.65 : 1), spray * (calm ? 0.65 : 1)],
      drag: 2.4, gravity: 8.5,
      size: [0.042, 0.09], aspect: [2.4, 4.8], rot: 'velocity',
      sizeOver: flat ? keys([0, 0.8], [0.2, 1], [0.72, 0.76], [1, 0]) : fall(0.35),
      alphaOver: flat ? undefined : fall(0.55),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 1,
    });
  }

  // ---- 3. Hot motes shed along the chain, drifting and settling around it in space.
  if (glints >= 1) {
    fx.sprites({
      name: 'glints', sprite: 'mote', at: SNAP - 0.03,
      count: glints * fx.intensity, emit: 0.14,
      life: [0.24, 0.44],
      from: { shape: 'line', from: [0.2 * L, AIR], to: [L, AIR] },
      flight: { from3d: { shape: 'sphere', at: [0.55 * L, AIR + 0.02, 0.06], r: 0.34 * L }, dragZ: 1.9 },
      speed: [0.35 * (calm ? 0.6 : 1), 1.5 * (calm ? 0.6 : 1)],
      drag: 1.9, gravity: 2.8,
      size: [0.032, 0.068],
      sizeOver: flat ? keys([0, 0.72], [0.22, 1], [0.75, 0.68], [1, 0]) : keys([0, 0.45], [0.2, 1], [1, 0]),
      alphaOver: flat ? undefined : fall(0.5),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.9,
    });
  }

  // ---- 4. Sharp flash at the tip where the chain snaps taut.
  fx.shape(snapFlare, {
    name: 'flash', at: SNAP - 0.01, dur: 0.2,
    pos: [L, AIR, 0],
    size: flat
      ? keys([0, snapR * 0.34], [0.22, snapR * 0.86], [0.6, snapR * 0.72], [1, 0])
      : ramp(snapR * 0.32, snapR * 0.9, ease.outExpo),
    rot: starRot,
    color: 'core', color2: 'accent', color3: 'accent',
    alpha: flat ? 1 : fall(0.3, ease.out),
    glow: flat ? 0 : 0.95,
    p: { radius: 0.84, core: ramp(0.3, 0.1), pinch: 5.2, bloom: 0.45 },
  });
  fx.light({
    name: 'flash', at: SNAP - 0.015, dur: 0.26, pos: [L, AIR, 0],
    color: 'core', intensity: keys([0, 0.4], [0.16, 1.7], [1, 0]), radius: snapR * 2.6,
  });

  // ---- 5. Contact marks on the floor beneath the snap: a brief bright ring and a cooling scorch scar.
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: SNAP - 0.005, dur: 0.36,
    pos: [L, 0, 0.02],
    size: (u: number) => snapR * (0.55 + 0.55 * ease.outCubic(u)),
    color: 'accent', color2: 'core',
    alpha: flat ? keys([0, 1], [0.5, 0.7], [0.92, 0], [1, 0]) : keys([0, 0.9], [0.25, 0.75], [1, 0]),
    glow: flat ? 0 : 0.55,
    p: { radius: ramp(0.2, 0.92, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
  });
  fx.shape(scorch, {
    name: 'scorch', space: 'ground', at: SNAP - 0.005, dur: DURATION - SNAP + 0.005,
    pos: [L, 0, 0.012],
    size: (u: number) => snapR * (0.46 + 0.26 * ease.outCubic(Math.min(1, u * 3))),
    color: 'accent', color2: 'primary', color3: 'secondary',
    alpha: keys([0, 0], [0.05, 1], [0.38, 1], [0.68, 0], [1, 0]),
    glow: flat ? 0 : 0.15,
    p: { heat: (u: number) => 1 - 0.95 * u, radius: 0.86, cracks: 13 },
  });

  // ---- 6. Weight, sound and the snap's feeling in the hand.
  fx.feel(calm ? { at: SNAP, hitstop: 22 } : { at: SNAP, shake: 0.22, hitstop: 34, zoom: 0.018 });
  fx.sound('whoosh', { volume: 0.5, pitch: 1.2 });
  fx.sound('slash', { at: SNAP, volume: 0.85, pitch: 1.55 });
  fx.sound('hit', { at: SNAP + 0.01, volume: 0.35, pitch: 1.8 });
}

export default defineEffect({
  id: 'slash.chain-snap',
  title: 'Snapping chain whip',
  category: 'slash',
  use: 'Play at the wielder on a melee chain-whip attack aimed along +x: the iron chain lashes out, snaps taut in a spray of sparks and recoils while its links stay linked.',
  find: {
    en: ['chain whips apart spraying sparks', 'chain whip', 'chain snap', 'chain lashing sparks', 'metal chain whip', 'chain recoil', 'snapping chain', 'chain links sparks'],
    zh: ['锁链抽裂', '铁链崩开', '链条抽打火星', '铁链断裂火星', '链鞭', '锁链绷紧'],
  },
  events: ['attack.melee', 'attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  center: [2.1, 0.75],
  extentMax: 4.3,
  kind: 'cord',
  objects: [],
  params: {
    reach: { default: 2.6, min: 1.6, max: 3.6, about: 'Distance from the handle to the last link along +x in units.' },
    links: { default: 7, min: 5, max: 9, about: 'Number of iron links in the chain.' },
    whip: { default: 0.55, min: 0.15, max: 1, about: 'Amplitude of the travelling whip wave along the chain, in units.' },
    waves: { default: 1.35, min: 0.6, max: 2.2, about: 'Number of S-curve ripples that travel down the chain before it snaps taut.' },
    recoil: { default: 0.45, min: 0.2, max: 0.72, about: 'Share of its reach the chain draws back as it recoils from the snap.' },
    sparks: { default: 44, min: 16, max: 90, about: 'Number of sparks in the spray at the snap.' },
    spray: { default: 6.2, min: 3.5, max: 9, about: 'Launch speed of the spark spray in units per second.' },
    snapSize: { default: 0.75, min: 0.5, max: 1.15, about: 'Radius of the snap flash and the scorch mark under it, in units.' },
    glints: { default: 12, min: 5, max: 24, about: 'Number of hot motes shed along the chain.' },
  },
  variants: {
    ironclad: {
      about: 'A heavy forged chain: short, thick, slow and broad, with a wide scorch and a few sparks.',
      colors: ['#e8b058', '#6e4c2e', '#fff0b8'],
      speed: 0.82, shake: 1.6,
      params: { reach: 2.2, whip: 0.42, waves: 1, recoil: 0.55, sparks: 30, spray: 4.8, snapSize: 0.95 },
    },
    stormlash: {
      about: 'A crackling plasma whip: fast multiple ripples and a dense shower of bright sparks.',
      colors: ['#7cf6ff', '#4634ff', '#fff36b'],
      speed: 1.15, jitter: 0.4,
      params: { waves: 1.9, whip: 0.72, sparks: 70, spray: 8.2, glints: 22 },
    },
    shortChain: {
      about: 'A stubby five-link chain flicked out fast and pulled back short.',
      colors: ['#00a8b5', '#004d61', '#ff8a3c'],
      speed: 1.25,
      params: { reach: 1.8, links: 5, whip: 0.35, recoil: 0.3, snapSize: 0.62, sparks: 22 },
    },
    molten: {
      about: 'A white-hot chain under a huge spray of embers and a wide burning mark.',
      colors: ['#ff7a1f', '#8c1c07', '#ffe36b'],
      params: { whip: 0.8, sparks: 84, spray: 8.8, snapSize: 1.1, glints: 24 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
