import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { compressionTileSlab, hydraulicPlaten } from '../../shapes/tech-data-compression-squeeze.ts';

type Params =
  | 'pressForce'
  | 'tileSize'
  | 'foldCount'
  | 'slabWidth'
  | 'dropHeight'
  | 'stripeContrast'
  | 'knockReach'
  | 'ventCount';

const DURATION = 1.45;
// Press bed Y coordinate seated low enough that the full overhead hydraulic platen reads cleanly inside the frame from t = 0.
const BED_Y = -1.16;

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const force = fx.p.pressForce;
  const tileR = fx.p.tileSize;
  const folds = Math.max(2, Math.min(6, Math.round(fx.p.foldCount)));
  const slabHW = Math.max(tileR + 0.35, fx.p.slabWidth);
  const dropH = fx.p.dropHeight;
  const contrast = fx.p.stripeContrast;
  const knockR = fx.p.knockReach;
  const vents = fx.p.ventCount;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const coarse = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // Impact & compression timeline (seconds inside DURATION = 1.45 s):
  const dropAt = 0.29 - 0.05 * clamp01((force - 0.4) / 1.5); // 0.24..0.29 s
  const pressEnd = dropAt + (calm ? 0.36 : 0.30); // ~0.56..0.62 s
  const knockAt = pressEnd + 0.04; // short, dull settling knock ~0.62 s

  // Normalised time helpers over the slab's own lifespan (dur = 1.32 s, clean zero exit well before 1.45 s).
  const SLAB_DUR = 1.32;
  const squeezeAt = (u: number): number => {
    const t = u * SLAB_DUR;
    if (t <= dropAt) return 0;
    if (t >= pressEnd) return 1;
    return ease.outCubic((t - dropAt) / Math.max(0.05, pressEnd - dropAt));
  };

  // Initial bulky slab half-height vs final dense square tile half-height (tileR).
  const initHalfH = Math.min(tileR * 1.22 + 0.14, 1.28);
  const finalHalfH = tileR;
  const finalHalfW = tileR;

  // Generous quad framing for the slab + anvil bed so nothing ever approaches the quad border.
  const slabQuadW = slabHW / 0.70;
  const slabQuadH = Math.max(initHalfH, finalHalfH) / 0.44 + 0.28;
  // Position quad so shader baseY (-0.56) lands directly on BED_Y!
  const slabCenterY = BED_Y + 0.56 * slabQuadH;

  const currentHalfW = (u: number): number => {
    const sq = squeezeAt(u);
    return (slabHW + (finalHalfW - slabHW) * sq) / slabQuadW;
  };
  const currentHalfH = (u: number): number => {
    const sq = squeezeAt(u);
    const t = u * SLAB_DUR;
    // Short tactile settling squash-and-recover knock right after the platen lifts.
    const settle = !calm && t > pressEnd && t < pressEnd + 0.22
      ? Math.sin(((t - pressEnd) / 0.22) * Math.PI) * 0.06 * Math.min(force, 1.5)
      : 0;
    return (initHalfH + (finalHalfH - initHalfH) * sq - settle) / slabQuadH;
  };
  const slabOpen = (u: number): number => {
    const t = u * SLAB_DUR;
    if (t < 0.10) return ease.outCubic(t / 0.10);
    if (t > 1.12) return 1 - ease.inCubic(clamp01((t - 1.12) / (SLAB_DUR - 1.12)));
    return 1;
  };
  const slabKnock = (u: number): number => {
    const t = u * SLAB_DUR;
    const hit1 = t >= dropAt && t <= dropAt + 0.26 ? bump(0.25)((t - dropAt) / 0.26) : 0;
    const hit2 = t >= knockAt && t <= knockAt + 0.24 ? bump(0.3)((t - knockAt) / 0.24) * 0.85 : 0;
    return Math.max(hit1, hit2);
  };

  // ---- 1. Wide striped data slab morphing into a dense square tile on a press anvil bed (dataSlab)
  fx.shape(compressionTileSlab, {
    name: 'dataSlab',
    at: 0,
    dur: SLAB_DUR,
    pos: [0, slabCenterY],
    size: [slabQuadW, slabQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.1], [0.06, 1], [0.84, 1], [0.98, 0]),
    glow: soft ? 0.38 : 0,
    p: {
      halfW: currentHalfW,
      halfH: currentHalfH,
      squeeze: squeezeAt,
      folds,
      contrast,
      knock: slabKnock,
      open: slabOpen,
      solid: flat ? 1 : 0,
    },
  });

  // Subtle ambient press glow shared under dataSlab.
  fx.light({
    name: 'dataSlab',
    at: 0,
    dur: SLAB_DUR,
    pos: [0, BED_Y + finalHalfH],
    color: 'accent',
    intensity: (u) => (0.35 + 0.55 * slabKnock(u)) * (0.7 + 0.3 * force) * slabOpen(u),
    radius: Math.max(slabHW, knockR) * 1.15,
  });

  // ---- 2. Heavy flat compression platen dropping & pressing down, then retracting cleanly (pressPlaten)
  const PLATEN_DUR = 0.94;
  const platenQuadW = (slabHW * 1.06) / 0.66;
  const platenQuadH = 0.88 + 0.12 * Math.min(force, 1.6);
  const slabTopY = (t: number): number => {
    const sq = t <= dropAt ? 0 : t >= pressEnd ? 1 : ease.outCubic((t - dropAt) / Math.max(0.05, pressEnd - dropAt));
    return BED_Y + 2 * (initHalfH + (finalHalfH - initHalfH) * sq);
  };
  const platenPos = (u: number): Vec2 => {
    const t = u * PLATEN_DUR;
    const topStart = BED_Y + 2 * initHalfH + dropH;
    const topTouch = slabTopY(dropAt);
    const topPressed = slabTopY(pressEnd);
    let contactY = topPressed;
    if (t < dropAt) {
      const p = clamp01(t / Math.max(0.08, dropAt));
      contactY = topStart + (topTouch - topStart) * (calm ? ease.smooth(p) : ease.inCubic(p));
    } else if (t <= pressEnd) {
      contactY = slabTopY(t);
    } else {
      const p = clamp01((t - pressEnd) / Math.max(0.12, PLATEN_DUR - pressEnd));
      contactY = topPressed + dropH * 0.68 * ease.outCubic(p);
    }
    return [0, contactY + 0.33 * platenQuadH];
  };
  const platenOpen = (u: number): number => {
    const t = u * PLATEN_DUR;
    if (t < 0.08) return ease.outCubic(t / 0.08);
    if (t > pressEnd + 0.08) return 1 - ease.inCubic(clamp01((t - (pressEnd + 0.08)) / (PLATEN_DUR - (pressEnd + 0.08))));
    return 1;
  };
  const platenHeat = (u: number): number => {
    const t = u * PLATEN_DUR;
    if (t < dropAt - 0.04 || t > pressEnd + 0.12) return 0;
    return bump(0.32)(clamp01((t - (dropAt - 0.04)) / (pressEnd - dropAt + 0.16)));
  };
  const platenHot = fx.recoloured('pressPlaten', true) ? 'accent' : 'core';

  fx.shape(hydraulicPlaten, {
    name: 'pressPlaten',
    at: 0,
    dur: PLATEN_DUR,
    pos: platenPos,
    size: [platenQuadW, platenQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: platenHot,
    alpha: flat ? 1 : keys([0, 0.1], [0.07, 1], [0.74, 1], [0.96, 0]),
    glow: soft ? 0.45 : 0,
    p: {
      halfW: 0.66,
      heat: platenHeat,
      open: platenOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Bold inward-folding compression edge brackets (foldLines):
  // Left & right paired ribbons sweep inward from the bulky slab flanks into the compact square tile's corners.
  const FOLD_START = Math.max(0.06, dropAt - 0.06);
  const FOLD_DUR = pressEnd - FOLD_START + 0.24;
  const foldRibbonW = (flat ? 0.16 : 0.18) * (0.72 + 0.30 * contrast) * (coarse ? 1.15 : 1);

  for (const side of [-1, 1] as const) {
    for (const vert of [0.18, 0.84] as const) {
      fx.ribbon({
        name: 'foldLines',
        at: FOLD_START,
        dur: FOLD_DUR,
        path: (s, u): Vec2 => {
          const prog = ease.outCubic(clamp01(u / 0.72));
          const outerX = side * (slabHW * (1 - 0.24 * prog));
          const innerX = side * (finalHalfW + (slabHW - finalHalfW) * (1 - prog));
          const x = outerX + (innerX - outerX) * s;
          const hNow = 2 * (initHalfH + (finalHalfH - initHalfH) * prog);
          // Clean geometric inward-folding bracket crease pulling from the wide flank into the tile corner.
          const arch = Math.sin(s * Math.PI) * 0.11 * (vert > 0.5 ? 1 : -1) * (1 - prog * 0.55);
          const y = BED_Y + hNow * vert + arch;
          return [x, y];
        },
        head: ramp(0.15, 1, ease.outCubic),
        tail: keys([0, 0], [0.42, 0], [0.90, 0.98], [1, 1]),
        width: keys([0, foldRibbonW * 0.45], [0.22, foldRibbonW], [0.74, foldRibbonW * 0.60], [0.92, 0], [1, 0]),
        taper: (s) => 0.30 + 0.70 * Math.sin(s * Math.PI),
        color: ['accent', 'core', 'primary'],
        alpha: flat ? keys([0, 1], [0.90, 1], [0.95, 0]) : keys([0, 0.25], [0.18, 0.95], [0.74, 0.78], [0.94, 0]),
        glow: soft ? 0.82 : 0,
        segments: 14,
      });
    }
  }

  // ---- 4. Impact & settling-knock ground rings centred cleanly on the pressed tile footprint (knockRing):
  const ringQuad = knockR * 1.28;
  const ringPos: Vec2 = [0, BED_Y + finalHalfH * 0.55];
  const emitRing = (atSec: number, durSec: number, rStart: number, rEnd: number, widthPeak: number): void => {
    if (flat) {
      fx.shape(solidRing, {
        name: 'knockRing',
        space: 'ground',
        at: atSec,
        dur: durSec,
        pos: ringPos,
        size: ringQuad,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(rStart / ringQuad, rEnd / ringQuad, ease.outCubic),
          width: keys([0, widthPeak], [0.25, widthPeak * 0.85], [0.88, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'knockRing',
        space: 'ground',
        at: atSec,
        dur: durSec,
        pos: ringPos,
        size: ringQuad,
        color: 'accent',
        color2: 'core',
        alpha: keys([0, 0.92], [0.35, 0.78], [0.92, 0], [1, 0]),
        glow: 0.82,
        p: {
          radius: ramp(rStart / ringQuad, rEnd / ringQuad, ease.outCubic),
          width: ramp(widthPeak, widthPeak * 0.18, ease.outCubic),
        },
      });
    }
  };
  emitRing(dropAt, 0.38, tileR * 0.75, knockR, 0.13 * (0.7 + 0.3 * force));
  emitRing(knockAt, 0.34, tileR * 0.55, knockR * 0.78, 0.095);

  // ---- 5. Seam sparks & hydraulic pressure puffs (ventSparks):
  // Real downward gravity (4.6) on metallic data sparks and upward buoyant gravity (-1.9) on seam puffs
  // so Styling.gravity, Styling.wind, and Styling.floor genuinely reach them. All end cleanly well before DURATION.
  if (vents > 0) {
    const seamY = BED_Y + initHalfH * 1.45;
    const sparkN = Math.max(2, Math.round((calm ? 0.5 : 1) * vents * 0.55 * (0.65 + 0.35 * force) * k));
    const puffN = Math.max(2, Math.round((calm ? 0.5 : 1) * vents * 0.35 * k));
    const knockN = Math.max(1, Math.round((calm ? 0.5 : 1) * vents * 0.25 * k));

    for (const side of [-1, 1] as const) {
      const dirSide = side > 0 ? 0.22 : Math.PI - 0.22;
      fx.sprites({
        name: 'ventSparks',
        at: dropAt,
        emit: 0.08,
        sprite: 'spark',
        count: Math.max(1, Math.round(sparkN * 0.5)),
        life: [0.24, 0.48],
        from: { shape: 'line', from: [side * tileR * 0.85, seamY - 0.12], to: [side * slabHW * 0.85, seamY + 0.10] },
        dir: dirSide,
        spread: 0.65,
        speed: [1.1 * (0.7 + 0.3 * force), 2.4 * (0.7 + 0.3 * force)],
        drag: 2.2,
        gravity: 4.6,
        size: coarse ? [0.06, 0.095] : [0.055, 0.092],
        aspect: coarse ? [1, 1.4] : [1.5, 2.6],
        sizeOver: fall(0.35, ease.out),
        color: ['core', 'accent', 'primary'],
        alpha: flat ? 0.95 : 0.90,
        alphaOver: fall(0.45),
        glow: soft ? 0.9 : 0,
      });

      fx.sprites({
        name: 'ventSparks',
        at: dropAt + 0.03,
        emit: 0.14,
        sprite: 'puff',
        count: Math.max(1, Math.round(puffN * 0.5)),
        life: [0.34, 0.56],
        from: { shape: 'disc', r: 0.10, at: [side * (tileR + 0.18), BED_Y + finalHalfH * 1.4] },
        dir: side > 0 ? 0.38 : Math.PI - 0.38,
        spread: 0.52,
        speed: [0.65, 1.35],
        drag: 2.1,
        gravity: -1.9,
        size: coarse ? [0.13, 0.20] : [0.15, 0.24],
        sizeOver: ramp(0.45, 1.55, ease.out),
        rot: [0, TAU],
        spin: calm ? 0 : [-1.8, 1.8],
        color: ['primary', 'secondary'],
        alpha: flat ? 0.92 : 0.62,
        alphaOver: fade(0.14, 0.55),
        glow: soft ? 0.3 : 0,
      });
    }

    fx.sprites({
      name: 'ventSparks',
      at: knockAt,
      emit: 0.06,
      sprite: 'mote',
      count: knockN,
      life: [0.22, 0.42],
      from: { shape: 'line', from: [-finalHalfW * 0.95, BED_Y + 0.06], to: [finalHalfW * 0.95, BED_Y + 0.06] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.55, 1.35],
      drag: 1.8,
      gravity: 3.4,
      size: coarse ? [0.06, 0.09] : [0.055, 0.09],
      sizeOver: fall(0.32),
      color: ['accent', 'core', 'primary'],
      alpha: flat ? 0.95 : 0.84,
      alphaOver: fall(0.42),
      glow: soft ? 0.78 : 0,
    });
  }

  // ---- Audio & tactile camera feel: weighty hydraulic drop, press squeeze, and short dull settle knock.
  fx.sound('whoosh', { at: 0.04, volume: 0.45, pitch: 0.78 });
  fx.sound('heavy', { at: dropAt, volume: Math.min(1, 0.55 + 0.35 * force), pitch: 0.76 });
  fx.sound('hit', { at: knockAt, volume: 0.52, pitch: 0.64 });
  if (!calm) {
    fx.feel({ at: dropAt, shake: Math.min(0.45, 0.14 * force), hitstop: Math.round(24 * Math.min(force, 1.5)), zoom: 0.025 });
    fx.feel({ at: knockAt, shake: 0.06 });
  }
}

export default defineEffect({
  id: 'tech.data-compression-squeeze',
  title: 'Data compression squeeze',
  category: 'tech',
  kind: 'deform',
  objects: ['dataSlab', 'pressPlaten'],
  source: 'data-compression-squeeze/platen-drop-on-the-squash-tile',
  use: 'Play when data, inventory, or a bulky packet is compressed or archived: a heavy flat platen drops onto a wide striped slab, folds it inward into a dense square tile, and settles with a short dull knock.',
  find: {
    en: [
      'data compression',
      'compress block',
      'platen press',
      'squash tile',
      'zip archive',
      'pack data',
      'hydraulic press',
      'fold blocks',
    ],
    zh: ['数据压缩', '压块', '压板压缩', '打包压缩', '折叠压缩', '液压机', '科技特效'],
  },
  events: ['ui.confirm', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.85,
  extentMax: 4.1,
  elemental: true,
  params: {
    pressForce: {
      default: 1,
      min: 0.4,
      max: 1.9,
      about: 'Weight and force of the dropping platen: scales slam speed, impact shock, seam sparks, and camera thud.',
    },
    tileSize: {
      default: 0.72,
      min: 0.42,
      max: 1.15,
      about: 'Final half-size of the dense compressed square tile, in units.',
    },
    foldCount: {
      default: 4,
      min: 2,
      max: 6,
      about: 'Number of striped data folds compressed inward across the slab face; rounded to a whole number.',
    },
    slabWidth: {
      default: 2.05,
      min: 1.25,
      max: 2.85,
      about: 'Initial half-width of the wide uncompressed striped slab before the platen drops, in units.',
    },
    dropHeight: {
      default: 1.25,
      min: 0.7,
      max: 1.85,
      about: 'Height above the slab from which the heavy compression platen drops, in units.',
    },
    stripeContrast: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'Boldness and brightness of the alternating data stripes and glowing inward fold seams.',
    },
    knockReach: {
      default: 1.35,
      min: 0.7,
      max: 2.2,
      about: 'Radius of the ground-plane shock rings radiating from the press impact and tile settle knock, in units.',
    },
    ventCount: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Seam sparks, hydraulic vapour puffs, and settle motes ejected during compression; 0 for none.',
    },
  },
  variants: {
    hydraulicSteel: {
      about: 'An industrial steel compression press: crisp cyan-slate data stripes slammed hard with brisk seam vents.',
      colors: ['#45d6ff', '#4b5c73', '#d9f8ff'],
      params: { pressForce: 1.4, stripeContrast: 1.3, ventCount: 28 },
    },
    archiveAmber: {
      about: 'A warm archival packer folding a wide golden-amber ledger slab through six dense pleats into a heavy square tile.',
      colors: ['#ffae38', '#784628', '#fff0b3'],
      params: { foldCount: 6, slabWidth: 2.55, tileSize: 0.85, pressForce: 1.15 },
    },
    microZip: {
      about: 'A brisk compact utility squeeze folding a narrow emerald slab into a tiny tile with gentle knock and minimal sparks.',
      colors: ['#48e898', '#2a6b54', '#ccffdf'],
      params: { tileSize: 0.48, slabWidth: 1.4, dropHeight: 0.85, pressForce: 0.55, ventCount: 8 },
      volume: 0.65,
      shake: 0.4,
    },
    overloadCrusher: {
      about: 'A heavy magenta hydraulic slam crushing a massive slab into a gleaming core with wide shock rings and strong thud.',
      colors: ['#ff3b9a', '#59236b', '#ffe066'],
      params: { pressForce: 1.85, slabWidth: 2.7, tileSize: 1.0, knockReach: 2.0, ventCount: 40 },
      volume: 1.3,
      shake: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
