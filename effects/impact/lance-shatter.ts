import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { joustLance } from '../../shapes/lance-shatter.ts';

type Params =
  | 'lanceLength'
  | 'guardSize'
  | 'splinterCount'
  | 'splinterSpeed'
  | 'spread'
  | 'impactSize'
  | 'dust'
  | 'recoil'
  | 'stubShare';

const DURATION = 0.8;
// Moment the point of the lance meets the target and the shaft bursts apart.
const CONTACT = 0.115;
// How long the broken rear stub tumbles after the hit.
const STUB_DUR = 0.42;
// Shape-space constants shared with shapes/lance-shatter.ts (uv.x of butt, content span and butt cap inset).
const SHAPE_X0 = -0.8;
const SHAPE_SPAN = 1.64;
const SHAPE_CAP = 0.15;
const QUAD_H = 0.56;

/** Shared builder for the full and reduced-motion versions so both stay in step. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const L = fx.p.lanceLength;
  const guardSize = fx.p.guardSize;
  const n = fx.p.splinterCount;
  const v = fx.p.splinterSpeed * (calm ? 0.55 : 1);
  const spread = fx.p.spread * (calm ? 0.7 : 1);
  const impact = fx.p.impactSize * k;
  const dust = fx.p.dust;
  const recoil = fx.p.recoil * (calm ? 0.5 : 1);
  const keep = fx.p.stubShare;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // Quad half-length so the drawn lance (butt cap to point) measures L units.
  const tipUv = SHAPE_X0 + SHAPE_SPAN;
  const buttUv = SHAPE_X0 - SHAPE_CAP;
  const halfL = L / (tipUv - buttUv);
  const contactX = -tipUv * halfL;
  // Approach travel of the thrust before contact.
  const D = (0.2 + 0.08 * L) * (calm ? 0.35 : 1);

  // Shape parameters shared by the intact lance and its broken stub.
  const shapeP = {
    guardAt: 0.21,
    guardR: guardSize / (2 * QUAD_H),
    guardW: 0.105 / halfL,
    grain: 0.6,
  };

  // Endings that leave nothing half-transparent in the flat themes.
  const shardSizeOver = pix ? keys([0, 0.72], [0.22, 1], [0.78, 0.55], [0.94, 0]) : fall(0.42);
  const shardAlphaOver = pix ? undefined : fall(0.5);

  // ---- 1. Incoming thrust streak dragging in behind the lance and snapping off at the hit.
  if (!calm) {
    const trail = 0.42;
    const buttAt = (u: number): number => -L - D * (1 - ease.in(u));
    fx.ribbon({
      name: 'thrust',
      at: 0,
      dur: CONTACT,
      path: (s, u) => [buttAt(u) - trail * (1 - s), 0],
      head: 1,
      tail: 0,
      width: keys([0, 0.1], [0.35, 0.22], [0.75, 0.16], [1, 0]),
      taper: (s) => 0.25 + 0.75 * s,
      color: ['secondary', 'primary'],
      alpha: flat ? 1 : keys([0, 0.55], [0.6, 0.85], [1, 0]),
      glow: 0.6,
      segments: 8,
    });
  }

  // ---- 2. The intact jousting lance driving in along +x until its steel point strikes the target at (0, 0).
  fx.shape(joustLance, {
    name: 'lance',
    at: 0,
    dur: CONTACT,
    pos: (u) => [contactX - D * (1 - ease.in(u)), 0],
    size: [halfL, QUAD_H],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.16,
    p: { ...shapeP, span: 1, jag: 0 },
  });

  // ---- 3. The broken steel-guarded butt is kicked back and tumbles down as the shaft snaps.
  const centreUv = 0.5 * (buttUv + (SHAPE_X0 + SHAPE_SPAN * keep));
  const off = centreUv * halfL;
  const rotAt = (u: number): number => -1.85 * ease.outCubic(u) * (calm ? 0.45 : 1);
  const stubPos = (u: number): readonly [number, number] => {
    const r = rotAt(u);
    const cx = contactX + off - recoil * ease.outCubic(u);
    const cy = (0.24 * u - 0.52 * u * u) * (calm ? 0.5 : 1);
    return [cx - off * Math.cos(r), cy - off * Math.sin(r)];
  };
  fx.shape(joustLance, {
    name: 'lance',
    at: CONTACT,
    dur: STUB_DUR,
    pos: stubPos,
    rot: rotAt,
    size: [halfL, QUAD_H],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.16,
    alpha: keys([0, 1], [0.5, 1], [0.9, 0]),
    p: { ...shapeP, span: keep, jag: 1 },
  });

  // ---- 4. Impact flash: a sharp burst star, a soft hot glow on soft themes, and a point light.
  const hitAt = CONTACT - 0.008;
  fx.shape(burst, {
    name: 'flash',
    at: hitAt,
    dur: 0.17,
    pos: [0.02, 0],
    size: ramp(0.5 * impact, 1.3 * impact, ease.outExpo),
    color: 'primary',
    color2: 'core',
    glow: 0.95,
    alpha: flat ? keys([0, 1], [0.5, 1], [0.9, 0]) : fall(0.22, ease.out),
    p: { radius: ramp(0.45, 0.97, ease.outExpo), spikes: 10, sharp: 1.45, inner: 0.16, jitter: 0.55 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: hitAt,
      dur: 0.22,
      pos: [0.02, 0],
      size: ramp(0.7 * impact, 1.9 * impact, ease.out),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: ramp(0.72, 0, ease.out),
      p: { power: 1.8 },
    });
  }
  fx.light({
    name: 'flash',
    at: CONTACT,
    dur: 0.26,
    color: 'primary',
    intensity: fall(0.08, ease.out),
    radius: 2.8 * impact + 0.6,
  });

  // ---- 5. Shock ring thrown off the steel guard at the contact point.
  fx.shape(ring, {
    name: 'ring',
    at: CONTACT - 0.004,
    dur: 0.21,
    size: [1.35 * impact, 0.82 * impact],
    color: 'accent',
    color2: 'core',
    glow: 0.8,
    alpha: flat ? 1 : fall(0.35, ease.out),
    p: { radius: ramp(0.22, 0.94, ease.outCubic), width: keys([0, 0.22], [0.4, 0.08], [1, 0]), bloom: 1 },
  });

  // ---- 6. Wooden splinters: the long front shaft bursts into a wide fan of shards first backward along the shaft.
  fx.sprites({
    name: 'splinters',
    at: CONTACT,
    sprite: 'shard',
    count: Math.max(1, Math.round(n * 0.6)) * fx.intensity,
    life: [0.3, 0.54],
    from: { shape: 'box', w: Math.max(0.12, keep * L * 0.8), h: 0.18, at: [-keep * L * 0.4, 0] },
    dir: Math.PI,
    spread,
    speed: [v * 0.42, v],
    drag: 2.2,
    gravity: 9.8,
    size: [0.075 * k, 0.125 * k],
    aspect: [2.8, 5.2],
    rot: [0, TAU],
    spin: [-15, 15],
    sizeOver: shardSizeOver,
    alphaOver: shardAlphaOver,
    color: ['primary', 'secondary'],
    glow: 0.72,
  });

  // ---- 6b. ... and a matching shower driven forward through the target.
  fx.sprites({
    name: 'splinters',
    at: CONTACT,
    sprite: 'shard',
    count: Math.max(1, Math.round(n * 0.36)) * fx.intensity,
    life: [0.26, 0.48],
    from: { shape: 'box', w: 0.14, h: 0.16, at: [0.02, 0] },
    dir: 0,
    spread: spread * 0.8,
    speed: [v * 0.35, v * 0.78],
    drag: 2.4,
    gravity: 10.0,
    size: [0.065 * k, 0.115 * k],
    aspect: [2.6, 4.6],
    rot: [0, TAU],
    spin: [-14, 14],
    sizeOver: shardSizeOver,
    alphaOver: shardAlphaOver,
    color: ['primary', 'secondary'],
    glow: 0.68,
  });

  // ---- 6c. A few heavy chunks of the thick rear shaft tumbling out more slowly.
  fx.sprites({
    name: 'splinters',
    at: CONTACT,
    sprite: 'shard',
    count: Math.max(2, Math.round(n * 0.14)) * fx.intensity,
    life: [0.32, 0.5],
    from: { shape: 'box', w: Math.max(0.1, keep * L * 0.5), h: 0.2, at: [-keep * L * 0.25, 0] },
    dir: Math.PI,
    spread: spread * 0.95,
    speed: [v * 0.28, v * 0.62],
    drag: 2.0,
    gravity: 11.0,
    size: [0.12 * k, 0.18 * k],
    aspect: [1.8, 2.8],
    rot: [0, TAU],
    spin: [-11, 11],
    sizeOver: flat ? keys([0, 0.72], [0.2, 1], [0.76, 0.58], [0.94, 0]) : fall(0.5),
    alphaOver: flat ? undefined : fall(0.55),
    color: ['primary', 'secondary'],
    glow: 0.55,
  });

  // ---- 7. Sawdust shaken out of the break: fine motes and soft wood-dust puffs.
  fx.sprites({
    name: 'sawdust',
    at: CONTACT + 0.01,
    sprite: 'mote',
    count: Math.max(1, Math.round(dust * 0.8)) * fx.intensity,
    life: [0.26, 0.5],
    from: { shape: 'disc', r: 0.16, at: [-0.02, 0] },
    speed: [v * 0.18, v * 0.52],
    drag: 3.4,
    gravity: 4.4,
    size: [0.045 * k, 0.08 * k],
    sizeOver: flat ? keys([0, 0.62], [0.22, 1], [0.8, 0.5], [0.95, 0]) : bump(0.18),
    alphaOver: flat ? undefined : fall(0.42),
    color: ['primary', 'secondary'],
    glow: 0.6,
  });
  fx.sprites({
    name: 'sawdust',
    at: CONTACT + 0.02,
    sprite: 'puff',
    count: Math.max(1, Math.round(dust * 0.26)) * fx.intensity,
    life: [0.32, 0.54],
    from: { shape: 'box', w: 0.26, h: 0.2, at: [-0.02, 0] },
    speed: [0.7, 2.2],
    drag: 3.8,
    gravity: 1.4,
    size: [0.14, 0.24],
    rot: [0, TAU],
    spin: [-1.6, 1.6],
    sizeOver: flat ? keys([0, 0.45], [0.24, 1], [0.78, 0.55], [0.94, 0]) : keys([0, 0.45], [0.26, 1], [1, 0.25]),
    alpha: flat ? 1 : 0.5,
    alphaOver: flat ? undefined : fade(0.06, 0.5),
    color: ['secondary', 'primary'],
    glow: 0.08,
  });

  // ---- 8. Signals, camera feel and sounds: a rush of air, a heavy crash and a dry wooden crack.
  fx.signal('impact', CONTACT);
  fx.feel(calm ? { at: CONTACT, hitstop: 25 } : { at: CONTACT, shake: 0.3, hitstop: 50, zoom: 0.05 });
  fx.sound('whoosh', { at: 0, volume: calm ? 0.28 : 0.45, pitch: 1.35 });
  fx.sound('heavy', { at: CONTACT, volume: 0.95 });
  fx.sound('pop', { at: CONTACT + 0.025, volume: 0.55, pitch: 1.5 });
}

export default defineEffect({
  id: 'impact.lance-shatter',
  title: 'Lance shatter',
  category: 'impact',
  kind: 'debris',
  objects: ['lance'],
  use: 'A jousting lance drives in and shatters on contact: the tapered wooden shaft bursts into flying splinters and the broken steel-guarded butt kicks back. Place it at the point of impact, facing along the thrust (+x).',
  find: {
    en: ['jousting lance', 'lance shatter', 'lance splinters', 'lance breaks', 'joust impact', 'spear shatter', 'wooden splinter burst', 'lance shattering on impact'],
    zh: ['骑枪碎裂', '长枪断裂', '木屑飞溅', '长矛碎裂', '竞技长枪', '枪尖崩碎'],
  },
  events: ['break.wood', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  center: [-0.5, -0.65],
  // At lanceLength 3 (incoming butt at -3.65), splinterSpeed 7.4 and impactSize 1.5 the burst and ring reach about 3.2.
  extentMax: 3.4,
  elemental: true,
  params: {
    lanceLength: {
      default: 2.2, min: 1.5, max: 3.0,
      about: 'Length of the jousting lance from butt to steel point in units.',
    },
    guardSize: {
      default: 0.62, min: 0.35, max: 0.88,
      about: 'Height of the flared steel hand guard (vamplate) on the lance in units.',
    },
    splinterCount: {
      default: 28, min: 8, max: 48,
      about: 'Number of wooden splinters flung from the shattered lance.',
    },
    splinterSpeed: {
      default: 5.4, min: 2.8, max: 7.4,
      about: 'Top launch speed of the flying splinters in units per second.',
    },
    spread: {
      default: 1.9, min: 0.7, max: 2.8,
      about: 'Width of the splinter cone in radians: 0.7 is a tight jet, 2.8 a wide scatter.',
    },
    impactSize: {
      default: 1.0, min: 0.6, max: 1.5,
      about: 'Size of the impact flash and shock ring at the point of contact.',
    },
    dust: {
      default: 14, min: 4, max: 28,
      about: 'Finely broken sawdust motes and puffs shaken loose from the break.',
    },
    recoil: {
      default: 0.75, min: 0.25, max: 1.3,
      about: 'How far the broken butt of the lance is kicked back from the impact in units.',
    },
    stubShare: {
      default: 0.5, min: 0.35, max: 0.75,
      about: 'Share of the lance left as the broken butt stub; the rest of the shaft shatters into splinters.',
    },
  },
  variants: {
    heavyTourney: {
      about: 'A heavy tournament lance: a long thick-guarded shaft, a big flash and a dense wide shower of splinters kicked far back.',
      colors: ['#e7c37a', '#5f4a2a', '#b9c6d8', '#fff6dd'],
      speed: 0.92,
      shake: 1.25,
      params: { lanceLength: 2.7, guardSize: 0.78, splinterCount: 42, splinterSpeed: 6.6, spread: 2.3, impactSize: 1.3, recoil: 1.05 },
    },
    quickThrust: {
      about: 'A light, quick couched-lance hit: a short slim lance with a small flash and fewer, faster splinters.',
      colors: ['#ffd166', '#7a4a12', '#fff3c4'],
      speed: 1.15,
      params: { lanceLength: 1.7, guardSize: 0.45, splinterCount: 16, splinterSpeed: 4.6, spread: 1.3, impactSize: 0.8, recoil: 0.45, dust: 8 },
    },
    splinterStorm: {
      about: 'A dry wooden lance bursting into a thick whirl of fine splinters: no bright flash, a wide scatter and heavy sawdust.',
      colors: ['#d9b47a', '#6b4a25', '#f3e2b8'],
      glow: 0.5,
      params: { splinterCount: 48, splinterSpeed: 6.8, spread: 2.75, impactSize: 0.7, dust: 28, recoil: 0.6 },
      parts: { flash: { off: true } },
    },
    gilded: {
      about: 'A gilded parade lance shattering in warm gold and ivory: a broad pale flash, long guard and a high wide burst.',
      colors: ['#ffcf5a', '#7a3f12', '#fff1c2', '#fffdf0'],
      params: { guardSize: 0.86, impactSize: 1.4, splinterSpeed: 5.8, spread: 2.2, recoil: 1.0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
