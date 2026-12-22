import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { keyBlade } from '../../shapes/keyring-key.ts';

type Controls = 'radius' | 'keyLength' | 'keys' | 'turns' | 'brake' | 'glintSize' | 'sparkle' | 'wobble' | 'trail';
type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Hoop wire centre and tube radius in hoop radii. */
const WIRE = 0.92;
const TUBE = 0.08;
/** Key slab thickness in hoop radii. */
const SLAB = 0.07;
const BOW_OUT = 0.32;
const BOW_IN = 0.16;
const ROOT = WIRE + 0.16;
const BLADE = 0.105;
const TIP_OFF = 0.14;
const NOTCH_DIST = 0.17;
const NOTCH_STEP = 0.21;
const NOTCH_HALF = 0.05;
const NOTCH_FLOOR = 0.34;

/** A flat slab cut from a simple polygon in its own x-y plane, thickness along z. */
function pushFlatPoly(out: { positions: number[]; indices: number[] }, raw: readonly Vec2[], z0: number, z1: number): void {
  let area = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i]!;
    const b = raw[(i + 1) % raw.length]!;
    area += a[0] * b[1] - a[1] * b[0];
  }
  const poly = area < 0 ? raw.slice().reverse() : raw.slice();
  const n = poly.length;
  const base = out.positions.length / 3;
  for (const q of poly) out.positions.push(q[0], q[1], z1);
  for (const q of poly) out.positions.push(q[0], q[1], z0);
  const top = (i: number) => base + i;
  const bot = (i: number) => base + n + i;
  const cross = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (q: Vec2, a: Vec2, b: Vec2, c: Vec2) =>
    cross(a, b, q) >= -1e-12 && cross(b, c, q) >= -1e-12 && cross(c, a, q) >= -1e-12;
  const rest = poly.map((_, i) => i);
  let guard = n * n + 8;
  while (rest.length > 2 && guard > 0) {
    guard -= 1;
    let ear = -1;
    for (let k = 0; k < rest.length; k++) {
      const ia = rest[(k + rest.length - 1) % rest.length]!;
      const ib = rest[k]!;
      const ic = rest[(k + 1) % rest.length]!;
      const a = poly[ia]!;
      const b = poly[ib]!;
      const c = poly[ic]!;
      const clear = rest.every((j) => j === ia || j === ib || j === ic || !inside(poly[j]!, a, b, c));
      const ok = cross(a, b, c) > 1e-12 && clear;
      if (ok && ear < 0) ear = k;
    }
    if (ear < 0) {
      guard = 0;
    } else {
      const ia = rest[(ear + rest.length - 1) % rest.length]!;
      const ib = rest[ear]!;
      const ic = rest[(ear + 1) % rest.length]!;
      out.indices.push(top(ia), top(ib), top(ic), bot(ia), bot(ic), bot(ib));
      rest.splice(ear, 1);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = i;
    const b = (i + 1) % n;
    out.indices.push(bot(a), bot(b), top(b), bot(a), top(b), top(a));
  }
}

/** A flat washer prism centred at (cx, cy), the bow loop of a key. */
function pushAnnulus(out: { positions: number[]; indices: number[] }, cx: number, cy: number, rIn: number, rOut: number, z0: number, z1: number, seg: number): void {
  const base = out.positions.length / 3;
  for (let i = 0; i < seg; i++) {
    const t = TAU * i / seg;
    const c = Math.cos(t);
    const s = Math.sin(t);
    out.positions.push(cx + rOut * c, cy + rOut * s, z1);
    out.positions.push(cx + rIn * c, cy + rIn * s, z1);
    out.positions.push(cx + rOut * c, cy + rOut * s, z0);
    out.positions.push(cx + rIn * c, cy + rIn * s, z0);
  }
  const OT = (i: number) => base + 4 * (i % seg);
  const IT = (i: number) => base + 4 * (i % seg) + 1;
  const OB = (i: number) => base + 4 * (i % seg) + 2;
  const IB = (i: number) => base + 4 * (i % seg) + 3;
  for (let i = 0; i < seg; i++) {
    const j = i + 1;
    out.indices.push(OT(i), OT(j), IT(j), OT(i), IT(j), IT(i));
    out.indices.push(OB(i), IB(j), OB(j), OB(i), IB(i), IB(j));
    out.indices.push(OB(i), OB(j), OT(j), OB(i), OT(j), OT(i));
    out.indices.push(IB(i), IT(j), IB(j), IB(i), IT(i), IT(j));
  }
}

/** A key blade turned from a flat outline, its root overlapping the bow ring. */
function keyOutline(length: number): Vec2[] {
  const x0 = ROOT;
  const tip = WIRE + TIP_OFF + length;
  const w = BLADE;
  const pts: Vec2[] = [[x0, w], [tip - 0.07, w], [tip, w * 0.52], [tip, -w * 0.52], [tip - 0.07, -w]];
  for (let k = 0; k < 3; k++) {
    const c = tip - NOTCH_DIST - NOTCH_STEP * k;
    pts.push([c + NOTCH_HALF, -w], [c + NOTCH_HALF, -w * NOTCH_FLOOR], [c - NOTCH_HALF, -w * NOTCH_FLOOR], [c - NOTCH_HALF, -w]);
  }
  pts.push([x0, -w]);
  return pts;
}

/** One flat key solid in hoop radii, centred on the z = 0 plane: bow loop at the hoop plus a toothed blade. */
function keySolid(length: number): Solid {
  const out = { positions: [] as number[], indices: [] as number[] };
  pushAnnulus(out, WIRE, 0, BOW_IN, BOW_OUT, -SLAB / 2, SLAB / 2, 10);
  pushFlatPoly(out, keyOutline(length), -SLAB / 2, SLAB / 2);
  return { kind: 'custom', positions: out.positions, indices: out.indices };
}

export default defineEffect({
  id: 'ambient.spinning-keyring-stop',
  title: 'Spinning keyring glints then stops',
  category: 'ambient',
  use: 'Place below a keyring set spinning like a pinwheel so its keys whirl, flash and settle hanging still above a soft floor shadow.',
  find: {
    en: ['spinning keyring glints then stops', 'keyring spins down to a stop', 'spinning keychain slows and glints', 'keys slow to a glinting stop', 'key ring wobbles to rest'],
    zh: ['旋转钥匙圈闪光后停下', '钥匙串旋转减速发光', '钥匙圈打转停稳'],
  },
  events: ['pickup.key', 'ui.select'],
  timing: 'once',
  duration: 3,
  center: [0, 1.75],
  extent: 2.15,
  extentMax: 4.3,
  kind: 'orbit',
  objects: ['keyring', 'keys'],
  elemental: true,
  params: {
    radius: { default: 0.62, min: 0.46, max: 0.84, about: 'Outside radius of the keyring hoop in units.' },
    keyLength: { default: 1.45, min: 0.95, max: 1.9, about: 'Length of the key blades in hoop radii.' },
    keys: { default: 3, min: 2, max: 4, about: 'Number of keys threaded on the ring.' },
    turns: { default: 3.4, min: 1.2, max: 6, about: 'Revolutions the keyring spins before it stops.' },
    brake: { default: 0.66, min: 0.46, max: 0.78, about: 'Fraction of the play spent slowing to a stop.' },
    glintSize: { default: 0.36, min: 0.2, max: 0.52, about: 'Reach of each glint star in units.' },
    sparkle: { default: 20, min: 6, max: 40, about: 'Number of metal sparkles thrown off the spin.' },
    wobble: { default: 0.55, min: 0.15, max: 1, about: 'How far the keys and hoop flap and rock out of plane while whirling.' },
    trail: { default: 1.1, min: 0.45, max: 1.8, about: 'Angular length of each key spin trail, in radians.' },
  },
  variants: {
    brass: {
      about: 'A heavy brass ring with two short keys and slow, warm glints.',
      colors: ['#e0a53c', '#7a4a1c', '#fff2b0'],
      params: { keys: 2, keyLength: 1, turns: 2, wobble: 0.4, brake: 0.62 },
      speed: 0.85,
    },
    flashy: {
      about: 'A bright chrome ring flings a dense spray of sparkles with big white glints.',
      colors: ['#bcd8ff', '#4a68a8', '#ffffff'],
      params: { keys: 3, glintSize: 0.5, sparkle: 36, turns: 5.2, trail: 1.6 },
      speed: 1.12,
    },
    snap: {
      about: 'A small two-key ring spins fast and stops short with one crisp glint.',
      params: { radius: 0.5, keys: 2, keyLength: 1, turns: 4.6, brake: 0.5, glintSize: 0.26, sparkle: 10, wobble: 0.3, trail: 0.6 },
      speed: 1.3,
    },
    lazy: {
      about: 'A big ring with four long keys turns lazily and settles with a soft glint.',
      params: { radius: 0.8, keyLength: 1.6, keys: 4, turns: 1.6, brake: 0.74, wobble: 0.9, glintSize: 0.4, sparkle: 14, trail: 1.5 },
      speed: 0.8,
    },
  },
  build(fx) {
    const { radius, keyLength, keys: keyCount, turns, brake, glintSize, sparkle, wobble, trail } = fx.p as Record<Controls, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const n = Math.max(1, Math.round(keyCount));
    const start = fx.rand.angle();
    const lightAt = fx.rand.angle();
    const dir = fx.rand.sign();
    const lens: number[] = [];
    const offs: number[] = [];
    const phases: number[] = [];
    for (let i = 0; i < n; i++) {
      lens.push(keyLength * fx.rand.range(0.86, 1.06));
      offs.push(TAU * i / n + (i ? fx.rand.range(-0.2, 0.2) : 0));
      phases.push(fx.rand.range(0, TAU));
    }
    const maxLen = Math.max(...lens);
    const reach = R * (WIRE + TIP_OFF + maxLen);
    // Lift the hub so the longest key clears the floor and the keys flare around the wheel.
    const H = reach + 0.18 + 0.3 * glintSize;
    const close = keys([0, 1], [0.84, 1], [0.9, 0.86], [0.965, 0], [1, 0]);
    const open = (u: number) => ease.outCubic(Math.min(1, u / 0.07));
    const shut = (u: number) => open(u) * close(u);
    const stopU = brake;
    const turn = TAU * turns * (calm ? 0.07 : 1) * dir;
    const tau = (u: number) => Math.max(0, 1 - u / stopU);
    // Angular velocity falls to zero at brake and nothing turns again during the final hold.
    const angle = (u: number) => start + turn * (1 - tau(u) ** 2);
    const speed = (u: number) => tau(u) ** 2;
    const flare = (calm ? 0.3 : 1) * wobble;
    const tiltOf = (i: number) => (u: number) =>
      flare * 0.34 * speed(u) * Math.sin(phases[i]! + u * 8.5);
    const swayOf = (i: number) => (u: number) =>
      0.14 * flare * speed(u) * Math.sin(phases[i]! * 0.7 + u * 6.1);
    const rotOf = (i: number) => (u: number) => angle(u) + offs[i]! + swayOf(i)(u);
    const ringTilt = (u: number) => flare * 0.12 * speed(u) * Math.sin(start * 0.7 + u * 5.2);

    // Soft contact shadow on the floor below the spinning wheel.
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, 0, 0.002],
      size: [(u: number) => R * shut(u) * 1.15, (u: number) => R * shut(u) * 0.62],
      color: 'dark', color2: 'dark', alpha: fx.look.solid > 0 ? 0.72 : 0.4, glow: 0,
      p: { radius: 0.94, hole: -0.2, bloom: 0 },
    });

    // Spin trails fan out behind each key tip in the wheel plane.
    for (let i = 0; i < n; i++) {
      const off = offs[i]!;
      const tipR = WIRE + TIP_OFF + lens[i]! * 0.86;
      fx.ribbon({
        name: 'keys', segments: 14, dur: stopU * fx.duration,
        path: (s: number, u: number): [number, number, number] => {
          const a = angle(u) + off - dir * (1 - s) * trail * (calm ? 0.3 : 1) * speed(u);
          const rr = tipR * R * shut(u);
          return [rr * Math.cos(a), H + rr * Math.sin(a), -0.03 * R * shut(u)];
        },
        width: (u: number) => 0.125 * R * shut(u) * Math.sqrt(speed(u)) * (calm ? 0.6 : 1),
        taper: (s: number) => s ** 0.62,
        color: ['secondary', 'secondary', 'primary'],
        alpha: 0.95,
        glow: 0.4,
      });
    }

    // The steel hoop itself, a solid torus standing upright in the scene and facing the viewer.
    fx.mesh({
      name: 'keyring', space: 'view', geometry: 'ring3', count: 1, variation: 0,
      pos: [0, H, 0],
      size: (u: number) => R * shut(u),
      rot: (u: number) => angle(u),
      tilt: ringTilt,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.72, emissive: 0.2, alpha: 1, fallback: 'none',
    });

    // Each key is a flat solid slab that swings around the hoop and flaps out of plane as it whirls.
    for (let i = 0; i < n; i++) {
      const off = offs[i]!;
      const len = lens[i]!;
      const half = 0.5 * (BOW_OUT + TIP_OFF + len);
      const xc = WIRE - BOW_OUT + half;
      const rot = rotOf(i);
      fx.mesh({
        name: 'keys', space: 'view', geometry: keySolid(len), count: 1, variation: 0,
        pos: [0, H, 0],
        size: (u: number) => R * shut(u),
        rot,
        tilt: tiltOf(i),
        color: 'accent', color2: 'accent', color3: 'core',
        rim: 0.62, emissive: 0.24, alpha: 1,
        fallback: {
          shape: keyBlade,
          spec: {
            name: 'keys',
            pos: (u: number): Vec2 => {
              const a = rot(u);
              const rr = xc * R * shut(u);
              return [rr * Math.cos(a), H + rr * Math.sin(a)];
            },
            size: (u: number) => R * shut(u) * half,
            rot,
            color: 'accent', color2: 'secondary', color3: 'core',
            glow: 0.12,
            p: {
              bowX: (WIRE - xc) / half, bowOuter: BOW_OUT / half, bowInner: BOW_IN / half,
              root: (ROOT - xc) / half, tip: 1, width: BLADE / half,
              tooth: NOTCH_DIST / half, toothGap: NOTCH_STEP / half, toothHalf: NOTCH_HALF / half,
            },
          },
        },
      });
    }

    // Glints catch the light as the metal turns, then one last flash as it comes to rest.
    const settle = (u: number) => Math.exp(-(((u - stopU - 0.055) / 0.045) ** 2));
    const flash = (u: number, off: number, idx: number) => {
      if (calm) return Math.min(1, 0.32 + 0.36 * Math.cos(TAU * 1.25 * u + idx * 2.1) ** 2 + 0.34 * settle(u));
      const rotPulse = Math.pow(Math.max(0, Math.cos((angle(u) + off) * 2 - lightAt)), 4);
      return Math.min(1, 0.2 + 0.74 * rotPulse + 0.82 * settle(u));
    };
    const g0 = fx.rand.angle();
    const g1 = fx.rand.angle();
    const tipR = WIRE + TIP_OFF + lens[0]! * 0.94;
    const glints = [
      { r: WIRE, off: g0, tip: -1, idx: 0 },
      { r: WIRE, off: g1, tip: -1, idx: 1 },
      { r: tipR, off: 0, tip: 0, idx: 2 },
    ];
    for (const g of glints) {
      const angOf = g.tip >= 0 ? (u: number) => rotOf(g.tip)(u) + 0.04 : (u: number) => angle(u) + g.off;
      const zOf = g.tip >= 0 ? (u: number) => -R * shut(u) * g.r * Math.sin(tiltOf(g.tip)(u)) : () => 0;
      fx.shape(burst, {
        name: 'glints',
        pos: (u: number): [number, number, number] => {
          const a = angOf(u);
          const rr = g.r * R * shut(u);
          return [rr * Math.cos(a), H + rr * Math.sin(a), zOf(u)];
        },
        size: (u: number) => glintSize * k * shut(u) * flash(u, g.off, g.idx),
        rot: (u: number) => angle(u) * 0.5 + g.idx * 1.1,
        color: 'accent', color2: 'core', color3: 'primary',
        p: { radius: 1, spikes: 4, sharp: 2, inner: 0.16, jitter: 0.3 },
        glow: 0.9,
      });
    }

    // Metal glitter flicked outward from the whirling keys, drifting toward the viewer and falling.
    const emit = stopU * fx.duration * 0.86;
    fx.field({
      name: 'sparkle', sprite: 'spark',
      count: Math.max(1, Math.round(sparkle * fx.intensity)),
      emit,
      life: [0.32, 0.8],
      size: [0.065, 0.135],
      from: { shape: 'ring', r: R * 1.05, at: [0, H] },
      from3d: { shape: 'box', at: [0, H, 0], w: 2.1 * R, h: 2.1 * R, d: 0.24 * R },
      tilt: 0.24,
      speed: [0.5 * R, 2.2 * R],
      gravity: 1.4,
      drag: 2,
      color: ['core', 'secondary', 'accent'],
      aspect: [1.3, 2.2],
      spin: [-4, 4],
      sizeOver: (u: number) => 1 - u * u,
      alphaOver: fall(0.25, ease.out),
      glow: 0.9,
    });

    fx.light({
      name: 'glints', color: 'core', pos: [0, H, 0], radius: R * 3.4,
      intensity: (u: number) => 0.28 * shut(u) * (0.5 + 0.5 * flash(u, g0, 0)),
    });

    fx.sound('chime', { at: 0.04 * fx.duration, volume: 0.42, pitch: 1.32 });
    fx.sound('chime', { at: 0.28 * fx.duration, volume: 0.24, pitch: 1.64 });
    fx.sound('tick', { at: stopU * fx.duration, volume: 0.26, pitch: 1.15 });
    fx.signal('stopped', stopU * fx.duration);
  },
});
