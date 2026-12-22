import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { skiPolePlant, snowBasketCrater } from '../../shapes/ice-ski-pole-plant-puff.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'craterDepth' | 'biteSpeed' | 'ringCount' | 'craterRadius' | 'puffCount' | 'crystals' | 'ridgeSpread' | 'glints';

const DUR = 1.15;

/** Both normal and reduced-motion versions share one builder so they stay aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.craterRadius;
  const spread = fx.p.ridgeSpread;
  const depth = fx.p.craterDepth;
  const biteSpeed = fx.p.biteSpeed;
  const ringCount = Math.round(fx.p.ringCount);
  const n = fx.intensity;
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Pole stab & recoil timing scaled by biteSpeed: faster biteSpeed stabs sooner and snaps back crisper.
  const hitAt = Math.max(0.08, Math.min(0.24, 0.14 / Math.sqrt(biteSpeed)));
  const liftStart = hitAt + Math.max(0.14, 0.24 / Math.sqrt(biteSpeed));
  const liftEnd = Math.min(0.84, liftStart + 0.22 / Math.sqrt(biteSpeed));
  const hitU = hitAt / DUR;

  // Crater opens on pole strike, holds clearly, then settles smoothly back into the snow drift by 0.94.
  const craterQuad = R * 1.24;
  const craterScale = (u: number): number => {
    if (u < hitU) return 0;
    const tIn = clamp01((u - hitU) / 0.12);
    if (u < 0.72) return craterQuad * (0.28 + 0.72 * ease.outBack(tIn));
    const s = 1 - ease.in(clamp01((u - 0.72) / 0.22));
    if (flat && s < 0.24) return 0;
    return craterQuad * s;
  };
  const craterAlpha = flat
    ? 1
    : (u: number): number => {
      if (u < hitU) return 0;
      if (u < hitU + 0.06) return ease.out((u - hitU) / 0.06);
      if (u <= 0.72) return 1;
      return 1 - ease.in(clamp01((u - 0.72) / 0.22));
    };

  const coolCrystal = fx.look.backdrop === 'light' ? 'accent' : (['core', 'accent', 'accent'] as const);
  const puffPaint = fx.look.backdrop === 'light' ? 'primary' : (['core', 'primary', 'primary'] as const);

  // ---- Packed-snow basket crater on the ground, settling slowly back into the snow drift.
  fx.shape(snowBasketCrater, {
    name: 'crater', space: 'ground', dur: DUR,
    size: craterScale,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.2 : 0.04,
    alpha: craterAlpha,
    p: {
      depth,
      settle: (u) => ease.smooth(clamp01((u - (hitU + 0.14)) / Math.max(0.1, 0.78 - hitU))),
      seed,
    },
  });

  // ---- Concentric thin snow-compression ridges ringing outward from the dent (`ringCount` rings).
  const ringSpan = Math.min(0.68, DUR - hitAt - 0.1);
  for (let i = 0; i < ringCount; i += 1) {
    const start = hitAt + i * 0.075;
    const dur = Math.max(0.28, ringSpan - i * 0.055);
    const reach = Math.max(R * 1.16, spread) * (0.8 + 0.22 * ((i + 1) / ringCount));
    if (flat) {
      fx.shape(solidRing, {
        name: 'ridges', space: 'ground', at: start, dur,
        size: reach, color: i % 2 === 0 ? 'accent' : 'primary', color2: 'primary', glow: 0,
        p: {
          radius: ramp(0.36, 0.94, ease.outCubic),
          width: ramp(0.09 * chunk * clamp01(0.65 + 0.35 * depth), 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ridges', space: 'ground', at: start, dur,
        size: reach * 1.18, color: i % 2 === 0 ? 'accent' : 'primary', color2: 'core', glow: 0.78,
        alpha: keys([0, 0], [0.14, 0.94 * clamp01(0.65 + 0.3 * depth)], [0.64, 0.56], [1, 0]),
        p: {
          radius: ramp(0.34 / 1.18, 0.92 / 1.18, ease.outCubic),
          width: ramp(0.105 / 1.18, 0.025 / 1.18, ease.out),
        },
      });
    }
  }

  // ---- Angled ski pole shaft, spoked plastic basket and steel tip stabbing cleanly into the snow.
  const poleSize = 1.05 * Math.sqrt(R) + 0.12;
  const poleDur = liftEnd;
  const polePos = (u: number): [number, number] => {
    const t = u * poleDur;
    const baseY = 0.78 * poleSize;
    if (t < hitAt) {
      const f = ease.in(clamp01(t / hitAt));
      const drop = (1 - f) * (calm ? 0.55 : 1.05) * Math.sqrt(R);
      return [0.22 * drop, baseY + drop];
    }
    if (t < liftStart) {
      const press = ease.out(clamp01((t - hitAt) / Math.max(0.04, liftStart - hitAt)));
      return [0, baseY - 0.07 * depth * press];
    }
    const up = ease.in(clamp01((t - liftStart) / Math.max(0.05, liftEnd - liftStart)));
    const lift = up * (calm ? 0.6 : 1.15) * Math.sqrt(R);
    return [0.22 * lift, baseY - 0.07 * depth * (1 - up) + lift];
  };
  const poleScale = (u: number): number => {
    const t = u * poleDur;
    if (t < hitAt * 0.45) return 0.5 + 0.5 * ease.out(t / Math.max(0.02, hitAt * 0.45));
    if (t <= liftStart) return 1;
    const s = 1 - ease.in(clamp01((t - liftStart) / Math.max(0.05, liftEnd - liftStart)));
    return flat && s < 0.25 ? 0 : s;
  };
  fx.shape(skiPolePlant, {
    name: 'pole', dur: poleDur,
    pos: polePos, size: (u) => poleSize * poleScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.26 : 0.04,
    alpha: flat ? 1 : keys([0, 0.4], [0.06, 1], [liftStart / poleDur, 1], [1, 0]),
    p: { depth, tilt: calm ? 0.18 : 0.24 },
  });

  // ---- Fresh powder snow puffs bursting outward & upward from beneath the basket, gently settling under gravity.
  if (fx.p.puffCount > 0) {
    const puffScale = Math.sqrt(R) / Math.sqrt(chunk);
    fx.sprites({
      name: 'puff', at: hitAt, sprite: 'puff', count: fx.p.puffCount * n, emit: 0.09,
      life: [0.36, 0.62], from: { shape: 'ring', r: 0.36 * R, at: [0, 0.06] },
      dir: Math.PI / 2, spread: 1.75, speed: [0.85 * spread, 1.85 * spread], gravity: 2.35, drag: 2.8,
      size: [0.19 * puffScale, 0.32 * puffScale],
      sizeOver: flat ? keys([0, 0.4], [0.22, 1], [0.74, 0.85], [1, 0]) : ramp(0.45, 1.32, ease.outCubic),
      rot: [0, TAU], spin: calm ? 0 : [-1.2, 1.2],
      color: puffPaint, alpha: flat ? 0.82 : 0.58, alphaOver: pix ? undefined : fade(0.1, 0.42),
      glow: 0.28,
    });
  }

  // ---- Crisp ice-crust crystals & snow crumbs kicked up in a lively arc under strong positive gravity.
  if (fx.p.crystals > 0) {
    fx.sprites({
      name: 'crystals', at: hitAt, sprite: 'shard', count: fx.p.crystals * n, emit: 0.06,
      life: [0.32, 0.56], from: { shape: 'ring', r: 0.32 * R, at: [0, 0.05] },
      dir: Math.PI / 2, spread: 1.5, speed: [1.5 * spread, 2.9 * spread], gravity: 9.8, drag: 1.35,
      size: [0.048, 0.082], aspect: pix ? [1, 1.3] : [1.3, 2.2], rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-10, 10],
      sizeOver: pix ? keys([0, 0.7], [0.2, 1], [0.8, 0.75], [1, 0]) : fall(0.42),
      alphaOver: pix ? undefined : fall(0.5),
      color: coolCrystal, glow: 0.85,
    });
  }

  // ---- Alpine sun-glint flares winking briefly off the fresh basket crater rim & snow dust.
  if (fx.p.glints > 0) {
    const flareScale = pix ? 0.72 : 1;
    fx.sprites({
      name: 'glints', at: hitAt + 0.02, sprite: 'flare', count: fx.p.glints * n, emit: 0.22,
      life: [0.22, 0.38], from: { shape: 'disc', r: 0.85 * R, at: [0, 0.14] },
      speed: [0.08, 0.3], drag: 2.5,
      size: [0.08 * Math.sqrt(R) * flareScale, 0.15 * Math.sqrt(R) * flareScale],
      sizeOver: pix ? keys([0, 0.5], [0.3, 1], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : bump(0.32), spin: calm ? 0 : [-1.8, 1.8],
      color: coolCrystal, glow: 1,
    });
  }

  // ---- Crisp snowy glint light at pole impact.
  fx.light({
    name: 'light', at: hitAt, dur: DUR - hitAt, pos: [0, 0.2], color: 'primary', radius: 2.5 * spread + 0.6,
    intensity: keys([0, 0.95], [0.25, 0.55], [0.85, 0]),
  });

  // ---- Crisp snow-crust stab & powder puff audio + subtle punch feel.
  fx.sound('hit', { at: hitAt, volume: 0.42, pitch: 1.25 });
  fx.sound('whoosh', { at: hitAt + 0.03, volume: 0.36, pitch: 1.35 });
  if (!calm) {
    fx.feel({ at: hitAt, shake: 0.045 * clamp01(depth * 0.8), zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'ice.ski-pole-plant-puff',
  title: 'Ski Pole Plant Puff',
  category: 'ice',
  kind: 'deform',
  objects: ['pole'],
  use: 'A ski pole tip stabs into packed snow, pressing a round basket crater that sends thin compression ridges, powder puffs and sparkling ice crystals across the drift.',
  find: {
    en: ['ski pole', 'snow puff', 'pole plant', 'snow crater', 'powder burst', 'winter ski', 'ice crust', 'snow dent', 'ski basket'],
    zh: ['雪杖点雪', '雪粉飞溅', '雪坑', '滑雪特效', '冰晶飞散', '雪圈'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  center: [0, 0.55],
  // At craterRadius 1.7, ridgeSpread 2.35 and biteSpeed 0.5, pole lift, ridges and crystal arcs fit within 3.65 units.
  extentMax: 3.65,
  elemental: true,
  source: 'ski-pole-plant-puff/pole-basket-bite-crater',
  params: {
    craterDepth: { default: 1, min: 0.35, max: 2, about: 'Depth, shadow contrast and rim height of the round snow basket crater.' },
    biteSpeed: { default: 1, min: 0.5, max: 2, about: 'How swiftly the ski pole stabs into the packed snow and lifts back clear.' },
    ringCount: { default: 2, min: 1, max: 4, about: 'Number of thin snow-compression ridges ringing out from the crater; rounded to a whole number.' },
    craterRadius: { default: 1.05, min: 0.6, max: 1.7, about: 'Radius of the pressed basket dent and surrounding snow patch in units.' },
    puffCount: { default: 14, min: 0, max: 32, about: 'Fresh powder snow puffs bursting up from beneath the basket; 0 for none.' },
    crystals: { default: 18, min: 0, max: 42, about: 'Ice-crust crystals and snow crumbs kicked up on pole plant; 0 for none.' },
    ridgeSpread: { default: 1.55, min: 0.95, max: 2.35, about: 'How far outward the thin snow-compression ridges spread across the drift, in units.' },
    glints: { default: 6, min: 0, max: 18, about: 'Alpine sun-glint flares winking along the pressed snow crater rim; 0 for none.' },
  },
  variants: {
    freshPowder: {
      about: 'A deep alpine powder plant: soft snowy blue shadows, billowing powder cloud and four wide settling ridges.',
      colors: ['#8ce8ff', '#285ca8', '#e6fbff'], speed: 0.85,
      params: { craterDepth: 1.5, ringCount: 4, puffCount: 28, ridgeSpread: 2.1, biteSpeed: 0.7 },
    },
    hardCrust: {
      about: 'A sharp wind-packed ice-crust strike: swift stab, shallow crisp crater, abundant sparkling crystals and no powder puffs.',
      colors: ['#a8d8ff', '#3a4f96', '#72fff2'],
      params: { biteSpeed: 1.85, craterDepth: 0.55, puffCount: 0, crystals: 38, glints: 16 },
    },
    slalomGate: {
      about: 'An aggressive racing slalom plant: bright crimson basket and pole stripe, rapid bite and sharp crystal spray.',
      colors: ['#ff5a45', '#6e1b2c', '#ffd64a'], speed: 1.25,
      params: { biteSpeed: 1.7, craterRadius: 0.85, ringCount: 2, crystals: 24 },
    },
    duskPiste: {
      about: 'A late-afternoon alpenglow piste plant: warm sunset-amber snow lip, deep violet bowl shadows and gentle ridges.',
      colors: ['#ffb37a', '#59337a', '#ffe399'], speed: 0.9,
      params: { craterRadius: 1.4, craterDepth: 1.35, ringCount: 3, puffCount: 16, glints: 12 },
    },
    fadingSnowRings: {
      about: 'White rings spread from a shallow dent in the snow and slowly fade into the powder.',
      colors: ['#f2f9ff', '#90abc6', '#ffffff'], speed: 0.72, glow: 0.35,
      parts: {
        pole: { off: true }, light: { off: true },
        crater: { colors: ['#c1d6eb', '#91abc4', '#e6f4ff'], speed: 1.5 },
      },
      params: { craterRadius: 0.7, craterDepth: 0.45, ringCount: 2, ridgeSpread: 1.78, biteSpeed: 2, puffCount: 7, crystals: 0, glints: 0 },
    },
    bouncePuff: {
      about: 'A quick puff of snow kicks up at the bounce point and sheds a few falling ice grains.',
      colors: ['#d4edff', '#769cc3', '#f5fbff'], speed: 1.35, glow: 0.22,
      parts: {
        pole: { off: true }, crater: { off: true }, ridges: { off: true }, light: { off: true },
        puff: { size: 2.1 }, crystals: { size: 1.65 },
      },
      params: { biteSpeed: 2, craterRadius: 0.68, ridgeSpread: 2.12, puffCount: 28, crystals: 18, glints: 0 },
    },
    snowPeckDust: {
      about: 'A small, quick puff of fine snow dust and loose crumbs kicked up off the drift by a sharp peck, with no pole, crater or rings.',
      colors: ['#8fb8d8', '#41648a', '#eaf6ff'], speed: 1.4, glow: 0.25,
      parts: {
        pole: { off: true }, crater: { off: true }, ridges: { off: true }, glints: { off: true }, light: { off: true },
        puff: { size: 0.95 }, crystals: { size: 0.68, delay: 0.02 },
      },
      params: { biteSpeed: 1.9, craterRadius: 0.6, ridgeSpread: 1.15, puffCount: 30, crystals: 16, glints: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
