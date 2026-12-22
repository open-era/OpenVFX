import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ghostMist, ghostVisage, paintSkin } from '../../shapes/ghost-face-paint.ts';

type Params =
  | 'radius'
  | 'wallSize'
  | 'bulge'
  | 'fray'
  | 'cracks'
  | 'drips'
  | 'flecks'
  | 'wail'
  | 'mist'
  | 'speed';

const D = 3.2;
// The face quad is larger than the head it draws, so its glow fades out inside the quad.
const FACE_QUAD = 1 / (0.9 * 0.68);
const GROW_MIN = 0.6;
const MASK_DEPTH = 0.16;
const RIM = 1.06;

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// The solid mask outline follows the same tapered skull as the ghostVisage shader, in the mesh's local units.
const FACE_STEPS = 26;
const FACE_OUTLINE: readonly (readonly [number, number])[] = Array.from({ length: FACE_STEPS }, (_, i) => {
  const t = (i / FACE_STEPS) * TAU;
  const y = 0.02 + 0.9 * Math.sin(t);
  const jaw = 1 - smooth(-0.94, 0.18, y);
  const hw = 0.6 + (0.29 - 0.6) * jaw * jaw;
  return [hw * Math.cos(t) * 0.68, y * 0.68] as const;
});
const MASK_GEOMETRY = { kind: 'extrude' as const, outline: FACE_OUTLINE, depth: MASK_DEPTH, bevel: 0.026 };

export default defineEffect({
  id: 'ambient.ghost-face-through-paint',
  title: 'Ghost face through paint',
  category: 'ambient',
  use: 'Play on a painted wall or canvas when a ghostly face pushes out through the thick paint film and then frays away into vapour.',
  find: {
    en: [
      'ghostly face emerging through paint',
      'ghost face pushing through paint',
      'spectral face in a painting',
      'pale face in wet paint',
      'haunted painting face',
      'face emerging from wall paint',
    ],
    zh: ['幽灵脸穿出油漆', '画中浮现鬼脸', '油漆里冒出的鬼脸', '墙面浮现人脸', '灵异画像'],
  },
  events: ['enemy.alert', 'spawn.enemy'],
  timing: 'once',
  duration: D,
  center: [0, 1.85],
  extent: 2.05,
  extentMax: 2.7,
  kind: 'deform',
  objects: ['paint'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.34, about: 'Half-height of the emerging ghost face in units.' },
    wallSize: { default: 1.85, min: 1.5, max: 2.25, about: 'Half-height of the painted wall panel the face breaks through.' },
    bulge: { default: 1, min: 0.45, max: 1.65, about: 'How far the face pushes out of the paint film, and how wide it looms.' },
    fray: { default: 0.5, min: 0, max: 1, about: 'Raggedness of the torn paint edge and of the ghost wisps; 0 for clean edges.' },
    cracks: { default: 8, min: 0, max: 14, about: 'Hairline cracks in the paint around the tear; 0 for none.' },
    drips: { default: 4, min: 0, max: 8, about: 'Runs of wet paint creeping down from the tear; 0 for none.' },
    flecks: { default: 26, min: 0, max: 56, about: 'Paint chips flung off as the face pushes through; 0 for none.' },
    wail: { default: 0.65, min: 0.15, max: 1.3, about: 'How wide the ghost mouth opens.' },
    mist: { default: 1, min: 0.15, max: 1.6, about: 'Density and spread of the pale vapour seeping out around the face.' },
    speed: { default: 1, min: 0.6, max: 1.8, about: 'How quickly the face pushes through the paint and settles.' },
  },
  variants: {
    screaming: {
      about: 'A fast, wide-mouthed scream that bursts out of fresh crimson paint with heavy cracking.',
      colors: ['#c9302c', '#56100e', '#ff9a5c', '#ffe3c4'],
      params: { speed: 1.75, wail: 1.25, bulge: 1.55, cracks: 13, flecks: 42, radius: 1.12 },
    },
    paleHaunt: {
      about: 'A slow, wispy blue apparition that barely parts the paint and drifts in cold mist.',
      colors: ['#7fb4d8', '#233f57', '#c9ecff', '#f4fbff'],
      params: { speed: 0.68, bulge: 0.55, wail: 0.35, fray: 0.9, cracks: 4, flecks: 10, drips: 2, mist: 1.5, radius: 0.98 },
    },
    melting: {
      about: 'A green spectre that pushes out low while heavy runs of paint slide down the wall.',
      colors: ['#3f936a', '#123822', '#b2f0c8', '#f2fff4'],
      params: { speed: 0.8, bulge: 0.7, drips: 8, flecks: 6, cracks: 6, wail: 0.5, mist: 1.2, radius: 1.08 },
    },
    tinyTear: {
      about: 'A small, quick ghost that pokes a brief hole through a compact patch of paint.',
      colors: ['#8f6cd8', '#2a1a4a', '#e0c8ff', '#fff6e0'],
      params: { radius: 0.78, wallSize: 1.5, speed: 1.5, cracks: 3, drips: 1, flecks: 8, mist: 0.6, wail: 0.4, bulge: 0.9 },
    },
  },
  build(fx) {
    const { radius, wallSize, bulge, fray, cracks, drips, flecks, wail, mist, speed } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const F = 0.92 * radius * (0.84 + 0.16 * bulge) * k;
    const S = F * FACE_QUAD;
    const W = wallSize * 0.86 * k;
    const H = wallSize * k;
    const CY = H;
    const salt = fx.rand.range(0, 20);
    const tOut = Math.min(0.62, Math.max(0.24, 0.44 / speed));
    const emergeSec = D * tOut;
    const tHold = 0.76;
    const tEnd = 0.985;
    const ruin = keys([0, 0], [tHold + 0.04, 0], [0.915, 0.7], [tEnd, 1]);

    const emerge = (u: number): number => ease.outCubic(clamp01((u * D) / emergeSec));
    const grow = (em: number): number => GROW_MIN + (1 - GROW_MIN) * em;
    const meshSize = (u: number): number => S * RIM * grow(emerge(u));
    const meshZ = (u: number): number => {
      const em = emerge(u);
      const half = 0.5 * MASK_DEPTH * meshSize(u);
      return -0.16 - half + (0.2 + 0.13 * bulge + half) * em;
    };
    const shapeZ = (u: number): number => meshZ(u) + 0.5 * MASK_DEPTH * meshSize(u) + 0.015;

    // 1. The solid ghost mask: a thick relief that pushes through the paint film from behind it and dissolves back.
    fx.mesh({
      name: 'ghost',
      geometry: MASK_GEOMETRY,
      size: meshSize,
      pos: (u): Vec3 => [0, -meshZ(u), CY],
      color: 'core',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.6,
      emissive: 0.35,
      alpha: keys([0, 0], [0.05, 1], [tHold + 0.06, 1], [tEnd, 0]),
      erode: ruin,
      fallback: 'none',
    });

    // 2. The drawn spectral face riding the mask's front, with hollow eyes, brow, nose and wailing mouth.
    fx.shape(ghostVisage, {
      name: 'ghost',
      at: 0,
      dur: D,
      size: S,
      pos: (u): Vec3 => [0, CY, shapeZ(u)],
      facing: 'upright',
      color: 'core',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.3,
      alpha: keys([0, 0], [0.06, 1], [tHold + 0.05, 1], [tEnd, 0]),
      p: {
        reveal: (u) => emerge(u),
        wail: (u) => wail * keys([0, 0.2], [tOut * 0.9, 1], [tHold, 1.1], [0.97, 0.5])(u),
        fray: (u) => clamp01(fray * keys([0, 0.5], [tOut, 0.25], [tHold * 0.92, 0.2], [0.97, 1.15])(u) + keys([0, 0], [tHold * 0.86, 0], [0.965, 0.92])(u)),
        salt,
      },
    });

    // 3. The thick painted wall swatch the face breaks through (object part: turns off cleanly with objects: false).
    fx.shape(paintSkin, {
      name: 'paint',
      at: 0,
      dur: D,
      size: [W, H],
      pos: [0, CY, 0],
      facing: 'upright',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.04,
      alpha: keys([0, 0], [0.05, 1], [0.86, 1], [tEnd, 0]),
      p: {
        face: F,
        open: (u) => ease.outCubic(clamp01((u * D) / (emergeSec * 0.92))),
        ragged: fray,
        grain: 0.85,
        sheen: 0.55,
        salt,
      },
    });

    // 4. Hairline cracks in the paint film leaking pale light as the tear widens.
    const crackCount = Math.round(cracks);
    const crackStart = 0.02 * D;
    const crackDur = 0.96 * D;
    for (let i = 0; i < crackCount; i += 1) {
      const ang = fx.rand.angle() + (i / Math.max(1, crackCount)) * TAU + fx.rand.range(-0.3, 0.3);
      const len = fx.rand.range(0.24, 0.52);
      const bend = fx.rand.range(-0.3, 0.3);
      const lag = emergeSec * fx.rand.range(0.1, 0.45);
      const baseW = (0.065 + 0.045 * fray) * F * fx.rand.range(0.75, 1.2);
      const x0 = Math.cos(ang) * 0.7 * F;
      const y0 = CY + Math.sin(ang) * 0.98 * F;
      const ex = x0 + Math.cos(ang + bend * 0.45) * len * F;
      const ey = y0 + Math.sin(ang + bend * 0.45) * len * F;
      const sideX = Math.cos(ang + 1.5708);
      const sideY = Math.sin(ang + 1.5708);
      fx.ribbon({
        name: 'cracks',
        at: crackStart,
        dur: crackDur,
        segments: 12,
        path: (s): Vec3 => {
          const kk = Math.sin(s * 4.2 + i * 1.9) * 0.07 * len * F * s;
          const x = x0 + (ex - x0) * s + sideX * kk;
          const y = y0 + (ey - y0) * s + sideY * kk;
          const z = 0.025 + 0.05 * Math.sin(Math.PI * s) + 0.02 * s;
          return [x, y, z];
        },
        head: (u) => ease.outCubic(clamp01((crackStart + u * crackDur - lag) / (emergeSec * 0.9))),
        tail: keys([0, 0], [0.86, 0], [0.96, 0.9], [1, 1]),
        width: (u) => {
          const env = (u < 0.08 ? u / 0.08 : u < 0.84 ? 1 : 1 - ease.inCubic(clamp01((u - 0.84) / 0.16))) * clamp01((crackStart + u * crackDur - lag) / 0.1);
          return baseW * env;
        },
        taper: (s) => Math.max(0.14, 1 - 0.85 * s) * (0.85 + 0.15 * Math.sin(s * Math.PI * 2.4 + i)),
        color: ['accent', 'primary', 'core'],
        alpha: 1,
        glow: 0.4,
      });
    }

    // 5. Pale vapour seeping out around the face, with its ordinary ring-of-mist fallback in flat hosts.
    fx.volume({
      name: 'mist',
      material: 'steam',
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      fallback: ghostMist,
      at: 0.04 * D,
      dur: 0.93 * D,
      size: [
        (u) => S * (0.68 + 0.22 * emerge(u)) * (0.85 + 0.15 * mist),
        (u) => S * (0.76 + 0.22 * emerge(u)) * (0.85 + 0.15 * mist),
      ],
      pos: (u): Vec3 => [0, CY + 0.05 * F * (u - 0.2), -0.14],
      thickness: 0.22,
      density: mist,
      turbulence: 0.85,
      flow: 0.55,
      alpha: keys([0, 0], [0.24, 1], [0.74, 1], [1, 0]),
      glow: 0.32,
      p: { salt },
    });

    // 6. Wet paint runs sliding down the wall from the lower lip of the tear.
    const dripCount = Math.round(drips);
    const bottomY = 0.14 * k;
    for (let i = 0; i < dripCount; i += 1) {
      const fan = dripCount > 1 ? (i / (dripCount - 1) - 0.5) * 1.05 : 0;
      const ang = -Math.PI / 2 + fan + fx.rand.range(-0.12, 0.12);
      const x0 = Math.cos(ang) * 0.68 * F;
      const y0 = CY + Math.sin(ang) * 0.96 * F;
      const want = fx.rand.range(0.35, 0.85) * F;
      const yEnd = Math.max(y0 - want, bottomY);
      const len = Math.max(0.08, y0 - yEnd);
      const at = D * tOut * 0.45 + (i / Math.max(1, dripCount)) * 0.18 * D + fx.rand.range(0, 0.05) * D;
      const dur = Math.max(0.5, D - at - 0.03 * D);
      const drift = fx.rand.range(-0.08, 0.08) * F;
      const wob = fx.rand.range(0.03, 0.07) * F;
      const baseW = (0.07 + 0.045 * radius) * F;
      fx.ribbon({
        name: 'drips',
        at,
        dur,
        segments: 14,
        path: (s, u): Vec3 => {
          const g = ease.smooth(clamp01((u * dur) / (dur * 0.62)));
          const y = y0 - len * g * s;
          const x = x0 + drift * s * s + wob * Math.sin(s * 5 + i * 2.1 + u * 2) * Math.sin(s * Math.PI);
          const z = 0.035 + g * (0.03 + 0.075 * s * s) + 0.02 * Math.sin(s * 6 + i * 1.7 + u * 2) * Math.sin(s * Math.PI);
          return [x, y, z];
        },
        head: (u) => ease.outCubic(clamp01(u / 0.6)),
        tail: keys([0, 0], [0.84, 0], [0.95, 0.9], [1, 1]),
        width: (u) => {
          const env = (u < 0.06 ? u / 0.06 : u < 0.8 ? 1 : 1 - ease.inCubic(clamp01((u - 0.8) / 0.2)));
          return baseW * clamp01(env);
        },
        taper: (s) => (0.5 + 0.85 * s * s) * (1 - 0.3 * Math.exp(-s * 12)),
        color: ['secondary', 'primary', 'accent'],
        alpha: 1,
        glow: 0,
      });
    }

    // 7. Chips of paint flung off as the face bursts through, spread through space in front of the wall.
    const fleckCount = Math.round(flecks * fx.intensity);
    if (fleckCount >= 1) {
      fx.sprites({
        name: 'flecks',
        sprite: 'shard',
        count: fleckCount,
        emit: Math.max(0.16, emergeSec * 0.82),
        life: [0.5, 1.05],
        from: { shape: 'ring', r: 0.56 * F, at: [0, CY] },
        speed: [0.8 * k, 2.3 * k],
        gravity: 3.4,
        drag: 1.8,
        size: [0.04 * k, 0.095 * k],
        sizeOver: fall(0.15),
        aspect: [1.2, 2.3],
        rot: [0, TAU],
        spin: [-8, 8],
        color: ['accent', 'primary', 'core'],
        glow: 0.3,
        depthOffset: (p) => (0.02 + p.r[3] * 0.45 * (0.3 + 0.7 * p.u)) * S,
        alphaOver: fade(0.04, 0.42),
      });
    }

    fx.feel({ at: emergeSec * 0.45, shake: 0.1 });
    fx.sound('sweep', { at: 0.03 * D, volume: 0.35, pitch: 0.55 });
    fx.sound('hum', { at: emergeSec * 0.5, volume: 0.28, pitch: 0.68 });
    if (dripCount > 0) fx.sound('drip', { at: Math.min(D - 0.4, D * 0.55), volume: 0.22, pitch: 0.6 });
  },
});
