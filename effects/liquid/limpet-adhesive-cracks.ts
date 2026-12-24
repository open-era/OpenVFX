import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { adhesiveBead } from '../../shapes/adhesive-cracks.ts';

type Controls =
  | 'shellSize' | 'beadWidth' | 'crackCount' | 'dryTime' | 'gap' | 'wander' | 'flakes' | 'peel' | 'wisps';

const DURATION = 3;
const TAU = Math.PI * 2;
const SHELL_SEG = 22;
const SHELL_H = 0.56;
const SHELL_BASE = 0.6;
const QUAD = 1.55;
const INNER_UV = SHELL_BASE / QUAD;

/** Faceted limpet shell solid: lobed irregular rim, nine ribs, off-centre apex. Coordinates [right, away, up]. */
function limpetSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const ringT = [0, 0.09, 0.22, 0.39, 0.57, 0.74, 0.89];
  const ringStart: number[] = [];
  for (const t of ringT) {
    ringStart.push(positions.length / 3);
    for (let i = 0; i < SHELL_SEG; i += 1) {
      const th = (i / SHELL_SEG) * TAU;
      const rim = SHELL_BASE * (1 + 0.085 * Math.sin(3 * th + 0.7)
        + 0.05 * Math.sin(5 * th - 1.3) + 0.032 * Math.sin(2 * th + 2.0));
      const rib = 1 + 0.045 * Math.sin(9 * th + 0.4) * (0.25 + 0.75 * t);
      const rr = rim * Math.pow(1 - t, 0.92) * rib;
      const cx = 0.055 * t * t;
      const cy = -0.04 * t * t;
      const z = SHELL_H * (0.28 * t + 0.72 * t * t) + 0.016 * t * Math.sin(2 * th + 0.3);
      positions.push(cx + rr * Math.cos(th), cy + rr * Math.sin(th), z);
    }
  }
  const apex = positions.length / 3;
  positions.push(0.055, -0.04, SHELL_H);
  for (let j = 0; j < ringT.length - 1; j += 1) {
    const a0 = ringStart[j]!;
    const b0 = ringStart[j + 1]!;
    for (let i = 0; i < SHELL_SEG; i += 1) {
      const next = (i + 1) % SHELL_SEG;
      const a = a0 + i;
      const b = a0 + next;
      const c = b0 + next;
      const d = b0 + i;
      indices.push(a, b, c, a, c, d);
    }
  }
  const last = ringStart[ringStart.length - 1]!;
  for (let i = 0; i < SHELL_SEG; i += 1) {
    indices.push(last + i, last + ((i + 1) % SHELL_SEG), apex);
  }
  const center = positions.length / 3;
  positions.push(0, 0, 0);
  const base = ringStart[0]!;
  for (let i = 0; i < SHELL_SEG; i += 1) {
    indices.push(center, base + ((i + 1) % SHELL_SEG), base + i);
  }
  return { kind: 'custom', positions, indices };
}

const SHELL_SOLID = limpetSolid();

function paint(fx: Fx<Controls>, calm: boolean): void {
  const { shellSize, beadWidth, crackCount, dryTime, gap, wander, flakes, peel, wisps } =
    fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = shellSize * k;
  const Q = QUAD * R;
  const outerWorld = Q * (INNER_UV + beadWidth);
  const smooth = (t: number): number => {
    const v = clamp01(t);
    return v * v * (3 - 2 * v);
  };

  // Drying and cracking clocks: the bead squeezes out, gloss dulls, radial cracks open, then plates crumble.
  const crackStart = Math.min(0.5, 0.16 + dryTime * 0.2);
  const spread = (u: number): number => INNER_UV + beadWidth * (0.1 + 0.9 * ease.outCubic(clamp01(u / 0.24)));
  const dry = (u: number): number => ease.inOut(clamp01((u - 0.06) / Math.max(0.2, dryTime - 0.06)));
  const grow = (u: number): number => ease.inOut(clamp01((u - crackStart) / 0.34));
  const fork = (u: number): number => ease.inOut(clamp01((u - crackStart - 0.1) / 0.3));
  const open = (u: number): number => ease.out(clamp01((u - crackStart - 0.02) / 0.4));
  const crumb = (u: number): number => ease.in(clamp01((u - 0.68) / 0.28));
  const wet = (u: number): number => 1 - dry(u);
  const beadP = {
    inner: INNER_UV, outer: spread, count: Math.round(crackCount), grow, fork,
    open, gap, wander, dry, crumb, lift: peel, lobe: 0.8, wet, mode: 0,
  };
  const beadAlpha = keys([0, 1], [0.86, 1], [0.97, 0], [1, 0]);
  const sheenAlpha = keys([0, 1], [Math.max(0.1, dryTime - 0.06), 1], [dryTime, 0], [1, 0]);

  // 1. The glue bead on the ground, spreading around the shell base and cracking into plates as it dries.
  fx.shape(adhesiveBead, {
    name: 'bead', space: 'ground', dur: DURATION, size: [Q, Q],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: beadAlpha,
    glow: soft ? 0.42 : 0.04,
    p: beadP,
  });

  // 2. Wet gloss highlights on the ridge of the bead; they thin away as the glue sets.
  fx.shape(adhesiveBead, {
    name: 'sheen', space: 'ground', dur: DURATION, size: [Q, Q],
    color: 'core', color2: 'secondary', color3: 'accent',
    alpha: sheenAlpha,
    glow: soft ? 0.6 : 0.12,
    p: { ...beadP, mode: 1 },
  });

  // 3. Solvent vapour rising off the drying bead in three-dimensional puffs around the shell.
  const wispCount = Math.round(wisps * fx.intensity);
  if (wispCount > 0) {
    const vAt = DURATION * 0.14;
    const vEmit = Math.min(1.15, Math.max(0.3, dryTime * 1.55));
    const rise = calm ? 0.55 : 1;
    fx.field({
      name: 'vapour', space: 'ground', sprite: 'mote', count: wispCount,
      at: vAt, dur: DURATION - vAt, emit: vEmit, life: [0.55, 1.2],
      from3d: { shape: 'box', w: outerWorld * 1.75, h: outerWorld * 1.75, d: 0.03, at: [0, 0, 0.04] },
      tilt: 1.36, speed: [0.45 * rise, 0.95 * rise], gravity: 0, gravityZ: 0.18, drag: 0.85,
      flow: { strength: 0.1, scale: 0.8, scroll: 0.6, z: 0.16 },
      size: [0.05 * k, 0.1 * k],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.6], [1, 0]),
      color: ['core', 'secondary', 'accent'], glow: soft ? 0.5 : 0.05,
    });
  }

  // 4. The limpet shell itself: a faceted solid standing on the floor, rocking a little as the glue lets go.
  const rock = calm ? 0 : 0.02;
  const rockCurve = (u: number): number => {
    const w = smooth((u - crackStart) / 0.06) * (1 - smooth((u - 0.82) / 0.12));
    return rock * Math.sin((u - crackStart) * 46) * w;
  };
  fx.mesh({
    name: 'shell', geometry: SHELL_SOLID,
    size: (u: number) => R * (1 - ease.in(clamp01((u - 0.9) / 0.1))),
    pos: [0, 0, 0], variation: 0, rot: 0.45, tilt: rockCurve,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.55, emissive: soft ? 0.12 : 0.03,
    erode: (u: number): number => ease.in(clamp01((u - 0.86) / 0.14)),
    fallback: 'none',
  });

  // 5. Dried glue flakes: two waves of solid shards popping off the cracked plates around the shell.
  const flakeCount = Math.max(1, Math.round(flakes * 0.5 * fx.intensity));
  const chipAt1 = DURATION * (crackStart + 0.12);
  const chipAt2 = DURATION * (crackStart + 0.24);
  const chipDur = Math.min(0.86, DURATION - chipAt2 - 0.12);
  const chipSize = 0.08 * k;
  const chipScale = keys([0, 0.2], [0.12, 1], [0.72, 1], [1, 0]);
  const chipLift = 2 * peel * (calm ? 0.3 : 1);
  const chipSpeed = 0.38 * peel * (calm ? 0.3 : 1);
  for (const [at, band, count] of [[chipAt1, 0.52, flakeCount], [chipAt2, 0.84, flakeCount]] as const) {
    fx.mesh({
      name: 'chips', geometry: 'shards', at, dur: chipDur, count,
      radius: Q * (INNER_UV + beadWidth * band),
      size: (u: number) => chipSize * chipScale(u),
      variation: 0.55, speed: chipSpeed, lift: chipLift, gravity: 4.4, drag: 1.1, spin: 7,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.6, emissive: soft ? 0.16 : 0.04, fallback: 'none',
    });
  }

  const crackT = DURATION * crackStart;
  fx.sound('click', { at: crackT + 0.08, pitch: 0.82, volume: 0.34 });
  fx.sound('tick', { at: crackT + 0.34, pitch: 0.7, volume: 0.22 });
  fx.sound('hiss', { at: 0.12, pitch: 0.9, volume: flat ? 0.1 : 0.16 });
  if (!calm) fx.feel({ at: crackT + 0.1, shake: 0.035 });
}

export default defineEffect({
  id: 'liquid.limpet-adhesive-cracks',
  title: 'Drying adhesive cracks around a limpet',
  category: 'liquid',
  use: 'Play on a rock or hull where a limpet is glued down and the bead of adhesive around its shell dries, cracks and crumbs away.',
  find: {
    en: ['drying adhesive cracks around limpet', 'glue bead cracking around shell', 'limpet glued to rock', 'adhesive setting and splitting', 'glue drying around a barnacle', 'cracked resin ring around shell'],
    zh: ['帽贝周围胶水干裂', '贝壳周围胶珠开裂', '胶水干燥裂开', '帽贝粘在石头上'],
  },
  events: ['spawn', 'break.stone'],
  timing: 'once', duration: DURATION, center: [0, 0.35], extent: 1.55, extentMax: 2.4,
  kind: 'creep', objects: ['shell'],
  params: {
    shellSize: { default: 1, min: 0.72, max: 1.32, about: 'Size of the limpet shell and the bead that hugs it.' },
    beadWidth: { default: 0.38, min: 0.2, max: 0.52, about: 'Radial breadth of the squeezed glue bead beyond the shell base.' },
    crackCount: { default: 7, min: 4, max: 11, about: 'Number of radial cracks splitting the bead into plates.' },
    dryTime: { default: 0.62, min: 0.45, max: 0.82, about: 'Fraction of the play when the gloss has dried fully.' },
    gap: { default: 1, min: 0.45, max: 1.7, about: 'How wide the open cracks become between the plates.' },
    wander: { default: 0.6, min: 0.08, max: 1.3, about: 'How much the cracks meander and fork as they run outward.' },
    flakes: { default: 12, min: 4, max: 24, about: 'Count of dried glue flakes popping off the cracked bead.' },
    peel: { default: 1, min: 0.45, max: 1.6, about: 'How high the lifted plate lips show and how far the flakes pop.' },
    wisps: { default: 30, min: 0, max: 52, about: 'Rising vapour motes given off as the bead dries; 0 for none.' },
  },
  variants: {
    thinBead: {
      about: 'A narrow squeeze of glue cracks into many fine plates with few flakes.',
      params: { beadWidth: 0.22, crackCount: 11, gap: 0.6, dryTime: 0.52, wander: 0.35, flakes: 5, peel: 0.6 },
    },
    amberResin: {
      about: 'Thick amber glue dries slowly into broad cracked plates and plenty of chips.',
      colors: ['#e6a23c', '#7a4315', '#ffe2a1'],
      params: { beadWidth: 0.45, crackCount: 5, gap: 1.5, dryTime: 0.78, wander: 0.9, flakes: 20, peel: 1.35 },
      speed: 0.85,
    },
    quickSnap: {
      about: 'A small bead snaps apart fast with wide open gaps and a shower of flakes.',
      params: { shellSize: 0.8, beadWidth: 0.3, crackCount: 8, gap: 1.65, dryTime: 0.45, flakes: 16, peel: 1.5 },
      speed: 1.35,
    },
    bigCrust: {
      about: 'A large slow crust splits into long wandering fissures around a broad shell.',
      params: { shellSize: 1.3, beadWidth: 0.46, crackCount: 6, gap: 1.25, dryTime: 0.74, wander: 1.2, flakes: 10, peel: 1.15 },
      speed: 0.8,
    },
  },
  build(fx) {
    paint(fx, fx.reduced === true);
  },
});
