import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { brassKey, slotCell } from '../../shapes/ui-inventory-slot-snap.ts';

type Param =
  | 'ghostOpacity'
  | 'liftHeight'
  | 'trailLength'
  | 'carryDrift'
  | 'slotSize'
  | 'keyScale'
  | 'glints'
  | 'motes';

const UP = Math.PI / 2;
const DURATION = 0.95;

/** Point along the lifted ghost key's smooth arc out of its drawer slot cell. */
function liftPoint(
  slotY: number,
  liftH: number,
  driftX: number,
  t: number,
): readonly [number, number, number] {
  const c = clamp01(t);
  const rise = ease.out(c);
  const glide = ease.inOut(c);
  const arc = 0.14 * liftH * Math.sin(c * Math.PI);
  return [driftX * glide, slotY + liftH * rise + arc, -0.06 + 0.58 * rise];
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function buildSlotSnap(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const ghostOp = fx.p.ghostOpacity;
  const liftH = (calm ? fx.p.liftHeight * 0.45 : fx.p.liftHeight) * k;
  const trailLen = fx.p.trailLength;
  const driftX = (calm ? fx.p.carryDrift * 0.3 : fx.p.carryDrift) * k;
  const slotR = fx.p.slotSize * k;
  const keyS = fx.p.keyScale * k;
  const jitterAngle = pix ? 0 : fx.rand.range(-0.08, 0.08);

  // Place the drawer cell in the lower half so the lifted key ghost and its warm trail frame cleanly with headroom.
  const slotY = -0.48 * k;

  // ---- 1. Inventory slot cell frame: crisp snap pop, corner highlight and clean cutoff.
  const slotDur = 0.80;
  const slotScale = (u: number): number => {
    const snap = 0.74 + 0.26 * ease.outBack(clamp01(u / 0.20));
    const close = flat ? keys([0, 1], [0.74, 1], [0.82, 0.9], [0.84, 0])(u) : 1;
    return slotR * 1.24 * snap * close;
  };
  const slotWidth = (u: number): number => {
    const base = pix ? 0.165 : flat ? 0.135 : 0.11;
    const env = flat
      ? keys([0, 0.58], [0.16, 1.08], [0.74, 0.96], [0.78, 0.85], [0.80, 0])(u)
      : keys([0, 0.48], [0.16, 1.08], [0.72, 0.88], [0.98, 0])(u);
    return base * env;
  };

  if (soft) {
    fx.shape(glow, {
      name: 'slotFrame',
      at: 0,
      dur: slotDur,
      pos: [0, slotY, -0.22 * k],
      facing: 'upright',
      size: slotR * 1.28,
      color: 'secondary',
      color2: 'primary',
      glow: 0.65,
      alpha: keys([0, 0.14], [0.18, 0.42], [0.62, 0.28], [0.96, 0]),
      p: { radius: 0.86, power: 1.9 },
    });
  }

  fx.shape(slotCell, {
    name: 'slotFrame',
    at: 0,
    dur: slotDur,
    pos: [0, slotY, -0.14 * k],
    facing: 'upright',
    size: slotScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.72 : 0,
    alpha: flat ? 1 : keys([0, 0.38], [0.12, 0.96], [0.72, 0.88], [0.98, 0]),
    p: {
      size: 0.72,
      width: slotWidth,
      corner: 0.16,
      sheen: ramp(0, 1, ease.outCubic),
      fillAmt: flat ? 0 : 0.24,
    },
  });

  // ---- 2. Snap confirm pulse: crisp expanding outline that locks the moment the key lifts out of the grid.
  fx.shape(slotCell, {
    name: 'snapPulse',
    at: 0.02,
    dur: 0.34,
    pos: [0, slotY, -0.04 * k],
    facing: 'upright',
    size: ramp(slotR * 1.12, slotR * 1.60, ease.outCubic),
    color: 'accent',
    color2: 'accent',
    color3: 'accent',
    glow: soft ? 0.9 : 0,
    alpha: flat ? 1 : fall(0.22, ease.out),
    p: {
      size: 0.74,
      width: flat
        ? keys([0, 0.12], [0.22, 0.11], [0.70, 0.06], [0.76, 0])
        : ramp(0.11, 0.025, ease.out),
      corner: 0.18,
      sheen: 0.5,
      fillAmt: 0,
    },
  });

  // ---- 3. Warm light lift trail: luminous ribbons streaming out of the cell behind the moving brass key.
  const trailDur = 0.78;
  const trailW = (0.17 + 0.08 * keyS) * (flat ? Math.min(1.16, Math.sqrt(fx.look.chunk)) : 1);
  const lag = 0.24 + 0.56 * trailLen;
  const offsets: readonly (readonly [number, number, boolean])[] = [
    [-0.14 * keyS, -0.06 * keyS, true],
    [0.14 * keyS, 0.06 * keyS, false],
  ];
  for (const [ox, oy, isMain] of offsets) {
    fx.ribbon({
      name: 'liftTrail',
      at: 0.03,
      dur: trailDur,
      segments: 16,
      path: (s) => {
        const [px, py, pz] = liftPoint(slotY, liftH, driftX, s);
        return [px + ox * (0.35 + 0.65 * s), py + oy * (0.35 + 0.65 * s), pz];
      },
      head: ramp(0.08, 1, ease.out),
      tail: (u) => {
        const h = ease.out(u);
        const targetTail = Math.max(0, h - lag * (1 - 0.35 * ease.in(u)));
        return clamp01(Math.min(1, targetTail + ease.inCubic(clamp01((u - 0.72) / 0.28)) * (1 - targetTail)));
      },
      width: keys([0, trailW * 0.5], [0.22, trailW * (isMain ? 1 : 0.75)], [0.74, trailW * 0.55], [1, 0]),
      taper: (s) => 0.25 + 0.75 * s,
      color: isMain ? ['secondary', 'primary', 'accent'] : ['accent', 'accent', 'core'],
      alpha: flat ? 1 : keys([0, 0.3], [0.16, 0.88 * ghostOp], [0.78, 0.62 * ghostOp], [1, 0]),
      glow: soft ? 0.88 : 0,
    });
  }

  // ---- 4. Lifted ghost key: rises off the grid cell, swells slightly larger than original, then dims cleanly.
  const keyAt = 0.02;
  const keyDur = 0.84;
  const keyBaseSize = 0.86 * keyS * (flat ? Math.min(1.12, Math.sqrt(fx.look.chunk)) : 1);
  const keySizeCurve = (u: number): number => {
    const liftGrow = 0.84 + 0.32 * ease.outBack(clamp01(u / 0.36));
    const close = flat
      ? keys([0, 1], [0.74, 0.96], [0.84, 0.62], [0.87, 0])(u)
      : keys([0, 1], [0.74, 0.98], [0.96, 0.42], [1, 0])(u);
    return keyBaseSize * liftGrow * close;
  };
  const keyRot = (u: number): number => {
    if (pix) return 0;
    const baseTilt = -0.32 + jitterAngle;
    const sway = calm ? 0 : 0.14 * ease.outCubic(clamp01(u / 0.5)) * (driftX >= 0 ? -1 : 1);
    return baseTilt + sway;
  };

  fx.shape(brassKey, {
    name: 'keyGhost',
    at: keyAt,
    dur: keyDur,
    pos: (u) => liftPoint(slotY, liftH, driftX, u),
    facing: 'upright',
    size: keySizeCurve,
    rot: keyRot,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.8 * ghostOp : 0,
    alpha: flat ? 1 : (u) => ghostOp * keys([0, 0.4], [0.12, 1], [0.72, 0.94], [0.98, 0])(u),
    p: {
      scale: 0.78,
      sheen: ramp(0, 1, ease.out),
      ghost: ghostOp,
    },
  });

  // ---- 5. Corner snap glints: crisp sparks popping off the slot frame corners with gentle gravity.
  const glintTotal = fx.p.glints * n;
  if (glintTotal >= 0.5) {
    const glintSizeOver = flat ? keys([0, 0.5], [0.18, 1], [0.68, 0.54], [0.72, 0]) : bump(0.24);
    const glintAlphaOver = flat ? fade(0, 0) : fade(0.05, 0.4);

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      at: 0.03,
      emit: 0.08,
      count: glintTotal,
      life: [0.28, 0.44],
      from: { shape: 'ring', r: slotR * 0.92, at: [0, slotY] },
      speed: calm ? [0.7 * k, 1.4 * k] : [1.4 * k, 2.8 * k],
      drag: 3.4,
      gravity: 2.2 * k,
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.85 * (0.25 + 0.75 * pt.u),
      size: [0.095 * k, 0.165 * k],
      rot: pix ? 0 : [0, 1.5],
      spin: pix ? 0 : [-2.4, 2.4],
      sizeOver: glintSizeOver,
      alphaOver: glintAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 0.92,
    });
  }

  // ---- 6. Warm rising light motes: buoyant specks drifting up behind the lifted key.
  const moteTotal = fx.p.motes * n;
  if (moteTotal >= 0.5) {
    const moteSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.68, 0.75], [0.8, 0.48], [0.82, 0])
      : bump(0.25);
    const moteAlphaOver = flat ? fade(0, 0) : fade(0.08, 0.4);

    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.06,
      emit: 0.28,
      count: moteTotal,
      life: [0.36, 0.52],
      from: { shape: 'box', w: slotR * 1.15, h: slotR * 0.55, at: [driftX * 0.25, slotY + 0.12 * liftH] },
      dir: UP,
      spread: 0.85,
      speed: [0.45 * k, 1.15 * k],
      gravity: -2.2 * k,
      drag: 1.5,
      depthOffset: (pt) => 0.14 * k + (pt.r[3] - 0.5) * 0.95 * (0.25 + 0.75 * pt.u),
      wobble: { amp: calm ? 0.04 : 0.12, freq: 2.5 },
      size: [0.068 * k, 0.115 * k],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: ['accent', 'accent', 'primary'],
      glow: 0.9,
    });
  }

  // ---- 7. Warm UI light pulse, subtle feel and tactile click/chime sounds.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.86,
    pos: [driftX * 0.4, slotY + 0.45 * liftH],
    color: 'primary',
    radius: (2.2 + slotR) * k,
    intensity: keys([0, 0.4], [0.16, 1.2 * ghostOp], [0.6, 0.7 * ghostOp], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.06, zoom: 0.02 });
  }

  fx.sound('pop', { at: 0.02, volume: 0.55, pitch: 1.35 });
  fx.sound('whoosh', { at: 0.07, volume: 0.3, pitch: 1.48 });
  fx.sound('sparkle', { at: 0.16, volume: 0.48, pitch: 1.22 });
}

export default defineEffect({
  id: 'ui.inventory-slot-snap',
  title: 'Inventory Slot Snap',
  category: 'ui',
  use: 'An inventory item snaps out of its grid slot as an enlarged translucent key ghost with a thinning trail of warm light and crisp corner glints.',
  find: {
    en: ['inventory slot', 'slot snap', 'item lift', 'key ghost', 'drag item', 'ui pickup', 'drawer slot', 'grid snap', 'item ghost'],
    zh: ['背包格吸附', '物品拖起', '格子高亮', '钥匙残影', '界面拾取', '道具拖拽'],
  },
  events: ['ui.select', 'ui.confirm', 'pickup.key'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 3.4,
  kind: 'echo',
  objects: ['keyGhost'],
  elemental: true,
  source: 'inventory-slot-snap/walnut-drawer-key-ghost',
  params: {
    ghostOpacity: { default: 0.82, min: 0.4, max: 1, about: 'Visibility and specular sheen strength of the lifted ghost key copy.' },
    liftHeight: { default: 1.0, min: 0.45, max: 1.65, about: 'How high in units the ghost key floats up off its inventory slot cell.' },
    trailLength: { default: 0.65, min: 0.2, max: 1, about: 'How long the warm light trail lingers behind the moving key before thinning out.' },
    carryDrift: { default: 0.55, min: -1.0, max: 1.0, about: 'Sideways distance in units the key glides across the drawer front; negative drifts left.' },
    slotSize: { default: 0.9, min: 0.55, max: 1.4, about: 'Half-size of the inventory grid slot frame in units.' },
    keyScale: { default: 1, min: 0.6, max: 1.45, about: 'Size of the lifted ghost key silhouette relative to the slot.' },
    glints: { default: 8, min: 0, max: 20, about: 'Crisp corner glints snapping off the slot frame on pickup; 0 for none.' },
    motes: { default: 10, min: 0, max: 24, about: 'Warm rising light motes trailing out of the drawer slot; 0 for none.' },
  },
  variants: {
    brassRelic: {
      about: 'A warm antique brass key lifting high from a walnut slot with a long golden light trail and rich glints.',
      colors: ['#f5b83d', '#8c4e1a', '#fff0a8'],
      params: { liftHeight: 1.35, trailLength: 0.92, keyScale: 1.25, glints: 14 },
    },
    quickSnap: {
      about: 'A brisk, compact inventory grid confirmation with a short lift, fast playback and no drifting motes.',
      colors: ['#4fd8ff', '#2b5ce0', '#d6f8ff'],
      speed: 1.45,
      params: { liftHeight: 0.6, carryDrift: 0.15, trailLength: 0.35, motes: 0 },
    },
    arcaneVault: {
      about: 'A violet-and-cyan spectral key drifting left across a wide vault slot with shimmering diamond motes.',
      colors: ['#b56bff', '#4a1fd0', '#6ef5ff'],
      shapes: { mote: 'diamond', flare: 'star' },
      params: { carryDrift: -0.85, liftHeight: 1.25, slotSize: 1.15, motes: 18 },
    },
    lockConfirm: {
      about: 'A crisp emerald slot confirmation rising straight up with bright corner glints and a gentle chime.',
      colors: ['#4be884', '#167a48', '#d8ffe2'],
      params: { carryDrift: 0, liftHeight: 0.9, ghostOpacity: 0.6, glints: 16, slotSize: 1.12 },
      sounds: { pop: 'coin', sparkle: 'heal' },
    },
  },
  build(fx) {
    buildSlotSnap(fx, false);
  },
  reduced(fx) {
    buildSlotSnap(fx, true);
  },
});
