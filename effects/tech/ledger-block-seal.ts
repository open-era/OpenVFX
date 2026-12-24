import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { ledgerDarkPlinth, ledgerSlabColumn } from '../../shapes/tech-ledger-block-seal.ts';

type Params =
  | 'slabHeight'
  | 'glowTint'
  | 'riseSpeed'
  | 'stackCount'
  | 'columnScale'
  | 'railWidth'
  | 'sealSparks'
  | 'riseMotes';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const sH = fx.p.slabHeight;
  const gTint = fx.p.glowTint;
  const rSpd = fx.p.riseSpeed;
  const nOlder = Math.round(fx.p.stackCount);
  const sc = fx.p.columnScale;
  const railW = fx.p.railWidth;
  const sparksN = Math.round(fx.p.sealSparks);
  const motesN = Math.round(fx.p.riseMotes);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Exact match to ledgerSlabColumn shader geometry so plinth, rails, ring and sparks align to the pixel!
  const colQuad = 1.48 * sc;
  const colCenterY = 0.10 * sc;
  const baseY = colCenterY - 0.58 * colQuad;
  const thick = sH * (0.86 - 0.10 * (nOlder - 2)) * colQuad;
  const stepY = thick * 1.10;
  const seatY = baseY + nOlder * stepY;
  const topEdgeY = seatY + thick;
  const halfW = 0.46 * colQuad;

  // Match exact seating timestamp from ledgerSlabColumn shader (`dur: 0.98 s`).
  const colDur = 0.98;
  const liftEnd = Math.max(0.20, Math.min(0.50, 0.36 / rSpd));
  const seatU = Math.max(0.32, Math.min(0.64, liftEnd + 0.16 / rSpd));
  const seatAt = seatU * colDur;

  const plinthW = 1.38 * sc;
  const plinthH = 0.84 * sc;
  const plinthY = baseY - 0.10 * sc;

  // 1. Dark beveled isometric archive plinth supporting the rising glass slab column.
  fx.shape(ledgerDarkPlinth, {
    name: 'darkPlinth',
    at: 0,
    dur: colDur,
    pos: [0, plinthY],
    size: [
      (u) => plinthW * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
      (u) => plinthH * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0,
    alpha: flat ? 1 : keys([0, 0.28], [0.09, 1], [0.80, 1], [0.94, 0]),
    p: {
      open: keys([0, 0.28], [0.09, 1], [0.78, 1], [0.87, 0]),
      glow: keys([0, 0.3], [seatU, 1.15], [0.78, 0.55], [0.90, 0]),
    },
  });

  // 2. Isometric column of older pale-glass slabs + new slab lifting, sliding into place and lighting its edges.
  fx.shape(ledgerSlabColumn, {
    name: 'slabColumn',
    at: 0,
    dur: colDur,
    pos: [0, colCenterY],
    size: (u) => colQuad * (u < 0.85 ? 1 : Math.max(0, 1 - (u - 0.85) / 0.10)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: flat ? 1 : keys([0, 0.28], [0.09, 1], [0.80, 1], [0.94, 0]),
    p: {
      open: keys([0, 0.28], [0.09, 1], [0.78, 1], [0.87, 0]),
      progress: ramp(0, 1),
      slabH: sH,
      count: nOlder,
      glowTint: gTint,
      riseSpeed: calm ? Math.max(0.65, rSpd * 0.85) : rSpd,
    },
  });

  fx.light({
    name: 'slabColumn',
    at: 0.04,
    dur: 0.88,
    pos: [0, seatY + 0.12 * sc],
    color: own('slabColumn') ? 'primary' : gTint > 0.45 ? 'accent' : 'primary',
    intensity: keys([0, 0.2], [seatU, 1.45 * k], [0.78, 0.6 * k], [1, 0]),
    radius: 2.35 * sc,
  });

  // 3. Foreshortened horizontal lock-in seal ring expanding cleanly from the newly seated slab seam.
  fx.shape(ring, {
    name: 'sealRing',
    at: seatAt,
    dur: calm ? 0.26 : 0.30,
    pos: [0, seatY],
    size: [1.55 * sc, 0.52 * sc],
    color: gTint > 0.5 ? 'accent' : 'primary',
    color2: gTint > 0.5 ? 'primary' : 'accent',
    glow: soft ? 0.60 : 0,
    alpha: flat ? 1 : keys([0, 0.45], [0.18, 0.95], [0.68, 0.45], [0.92, 0]),
    p: {
      radius: ramp(0.20, 0.60, ease.outCubic),
      width: flat
        ? keys([0, 0.16], [0.22, 0.20], [0.56, 0.15], [0.64, 0])
        : keys([0, 0.12], [0.20, 0.16], [0.68, 0.08], [0.90, 0]),
      bloom: soft ? 0.68 : 0,
    },
  });

  // 4. Twin luminous edge-light rails climbing vertically up the left and right bevels of the glass column on lock-in!
  const railDur = Math.max(0.24, Math.min(0.36, 0.32 / Math.sqrt(rSpd)));
  const railHead = ramp(0, 1, ease.outCubic);
  const railTail = keys([0, 0], [0.24, 0], [0.92, 1]);
  for (const side of [-1, 1] as const) {
    const railPath = (s: number, _u: number): [number, number] => {
      const x = side * (halfW + 0.03 * sc) + (calm ? 0 : side * Math.sin(s * Math.PI) * 0.04 * sc);
      const y = baseY - 0.04 + s * (topEdgeY - baseY + 0.16 * sc);
      return [x, y];
    };
    fx.ribbon({
      name: 'edgeClimbers',
      at: Math.max(0.18, seatAt - 0.03),
      dur: railDur,
      path: railPath,
      head: railHead,
      tail: railTail,
      width: keys([0, railW * 0.95], [0.36, railW * 1.3], [0.86, 0]),
      color: side < 0
        ? (soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'])
        : (soft ? ['accent', 'primary', hot('edgeClimbers')] : ['secondary', 'accent']),
      alpha: flat ? 1 : keys([0, 0.3], [0.2, 0.95], [0.80, 0.58], [0.95, 0]),
      glow: soft ? 0.72 : 0,
      segments: 20,
    });
  }

  // 5. Crystalline seam glints flicking outward from the lock-in joint when the new slab seats (real downward gravity!).
  const sCount = Math.round(sparksN * k * (calm ? 0.45 : 1));
  if (sCount > 0) {
    fx.sprites({
      name: 'sealSparks',
      at: seatAt,
      emit: 0.09,
      sprite: 'spark',
      count: sCount,
      life: [0.18, 0.28],
      from: { shape: 'line', from: [-halfW, seatY], to: [halfW, seatY] },
      dir: Math.PI / 2,
      spread: 2.5,
      speed: calm ? [0.6, 1.15] : [1.15 * rSpd, 2.25 * rSpd],
      drag: 2.2,
      gravity: 1.95,
      rot: 'velocity',
      size: pixel
        ? [0.048 * Math.sqrt(sc), 0.068 * Math.sqrt(sc)]
        : [0.052 * Math.sqrt(sc), 0.084 * Math.sqrt(sc)],
      aspect: flat ? [1.5, 2.2] : [2.2, 3.6],
      sizeOver: keys([0, 0.75], [0.25, 1], [0.76, 0.35], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
      color: [hot('sealSparks'), 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
    });
  }

  // 6. Buoyant archive light motes lifting softly off the plinth and climbing along the glass edges (negative real gravity!).
  const mCount = Math.round(motesN * k * (calm ? 0.5 : 1));
  if (mCount > 0) {
    fx.sprites({
      name: 'archiveMotes',
      at: 0.12,
      emit: 0.34,
      sprite: 'mote',
      count: mCount,
      life: [0.22, 0.34],
      from: { shape: 'box', w: halfW * 2.2, h: Math.max(0.3, topEdgeY - baseY), at: [0, 0.5 * (baseY + topEdgeY)] },
      dir: Math.PI / 2,
      spread: 0.7,
      speed: [0.25, 0.65],
      drag: 1.9,
      gravity: -1.45,
      size: flat
        ? [0.052 * Math.sqrt(sc), 0.082 * Math.sqrt(sc)]
        : [0.062 * Math.sqrt(sc), 0.105 * Math.sqrt(sc)],
      sizeOver: keys([0, 0.35], [0.28, 1], [0.76, 0.6], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.65 : 0,
    });
  }

  // Tactile glass-slide, lock-in resonance chime and soft archive seal cues.
  if (!calm) {
    fx.feel({ at: seatAt, shake: 0.06, zoom: 0.015 });
  }
  fx.sound('rise', { at: 0.04, pitch: 0.92 + 0.14 * rSpd, volume: 0.62 });
  fx.sound('shield', { at: seatAt, pitch: 1.08, volume: 0.70 });
  fx.sound('sparkle', { at: seatAt + 0.05, pitch: 1.16, volume: 0.54 });
}

export default defineEffect({
  id: 'tech.ledger-block-seal',
  title: 'Ledger Block Seal',
  category: 'tech',
  kind: 'rim',
  objects: ['darkPlinth', 'slabColumn'],
  source: 'ledger-block-seal/plinth-slab-rising-column',
  use: 'Play on an archive terminal, vault pillar or record checkpoint: a slab of pale glass lifts from a dark plinth, slides into place atop a column of older slabs, and settles as internal edge light climbs its bevels.',
  find: {
    en: ['ledger', 'block seal', 'glass slab', 'plinth', 'column', 'archive', 'vault', 'stack', 'record', 'checkpoint'],
    zh: ['账本区块封印', '玻璃石板', '档案石柱', '底座升起', '边缘流光', '数据封存'],
  },
  events: ['checkpoint', 'achievement', 'ui.confirm'],
  timing: 'once',
  duration: 1.08,
  extent: 2.2,
  extentMax: 3.4,
  elemental: true,
  params: {
    slabHeight: {
      default: 0.22,
      min: 0.14,
      max: 0.3,
      about: 'Vertical thickness of each beveled pale-glass ledger slab stacked in the column, in shape units.',
    },
    glowTint: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Internal edge-light warmth across the glass slabs: 0 favours cool primary glass, 1 saturates the accent seal glow.',
    },
    riseSpeed: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How briskly the new glass slab lifts off the dark plinth, slides into alignment and locks onto the column.',
    },
    stackCount: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Number of older glass ledger slabs already resting on the plinth beneath the newly rising slab; rounded to a whole number.',
    },
    columnScale: {
      default: 1.25,
      min: 0.78,
      max: 1.62,
      about: 'Overall scale of the dark archive plinth, stacked glass column and lock-in seal ring, in units.',
    },
    railWidth: {
      default: 0.08,
      min: 0.03,
      max: 0.15,
      about: 'Thickness of the twin luminous light ribbons climbing the bevelled column edges on lock-in, in units.',
    },
    sealSparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of crystalline glints flicking off the horizontal lock-in seam when the new slab seats; 0 for none.',
    },
    riseMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of buoyant archive light motes lifting alongside the rising glass slab column; 0 for none.',
    },
  },
  variants: {
    azureArchive: {
      about: 'Cool crystalline vault record: tall four-slab sapphire glass column with crisp frost-cyan climbing edges and brisk seam sparks.',
      colors: ['#74d8ff', '#27436e', '#d6f8ff'],
      params: { stackCount: 4, glowTint: 0.25, riseSpeed: 1.35, sealSparks: 24 },
    },
    gildedCharter: {
      about: 'Monumental amber-gold ledger block: thick slabs rising slowly from a dark bronze plinth with warm golden edge glow and rising motes.',
      colors: ['#f2bd4e', '#593d2b', '#fff0a8'],
      speed: 0.82,
      params: { slabHeight: 0.28, glowTint: 0.92, riseSpeed: 0.65, columnScale: 1.48, riseMotes: 26, railWidth: 0.13 },
    },
    jadeVault: {
      about: 'Vivid emerald crystal ledger: briskly locking mid-height slabs with bold climbing light rails and bright seam glints.',
      colors: ['#4be39b', '#1c4d42', '#ccffe6'],
      speed: 1.2,
      params: { riseSpeed: 1.6, railWidth: 0.14, sealSparks: 26, glowTint: 0.72 },
    },
    quietEntry: {
      about: 'Minimal frosted record seal: compact two-slab slate-glass stack settling gently with no loose sparks, motes or seal ring.',
      colors: ['#b5c9de', '#3e4d5e', '#ebf4fc'],
      params: { stackCount: 2, columnScale: 0.88, slabHeight: 0.16, sealSparks: 0, riseMotes: 0 },
      parts: { sealRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
