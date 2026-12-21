import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Param = 'cardCount' | 'cardSize' | 'fanSpread' | 'slotGap' | 'insertReach' | 'insertTime' | 'sparkles' | 'glowSize' | 'cup';

/** Seconds the whole play lasts. */
const DUR = 1.95;
/** Seconds the hand of cards scales in. */
const POP = 0.16;
/** Seconds the fan opens out from a tight stack. */
const FAN = 0.44;
/** Seconds the two middle neighbours begin to part, and how long they take. */
const PART_START = 0.44;
const PART_DUR = 0.24;
/** Seconds the new card begins its slide into the slot. */
const INSERT_START = 0.68;
/** How long after the new card seats the fan hugs it, and how long that takes. */
const SNUG_DELAY = 0.08;
const SNUG_DUR = 0.2;
/** Seconds the fan folds away at the end of the play. */
const FOLD_DUR = 0.22;

/** Card proportions in local card units (card half-height is 1, card bottom is at 0). */
const CARD_HW = 0.68;
const CARD_PIVOT = 0.55;
const CARD_CORNER = 0.15;

/** A rounded rectangle outline centred on (cx, cy), counterclockwise, with seg steps per corner. */
function roundedRect(cx: number, cy: number, hw: number, hh: number, r: number, seg: number): Vec2[] {
  const pts: Vec2[] = [];
  const corners: readonly [number, number, number][] = [
    [cx + hw - r, cy + hh - r, 0], [cx - hw + r, cy + hh - r, Math.PI / 2],
    [cx - hw + r, cy - hh + r, Math.PI], [cx + hw - r, cy - hh + r, 1.5 * Math.PI],
  ];
  for (const [ox, oy, a0] of corners) for (let k = 0; k <= seg; k += 1) {
    const a = a0 + (k / seg) * (Math.PI / 2);
    pts.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]);
  }
  return pts;
}

// Immutable solid descriptors, shared by every card and cached once by the engine.
// The card's local origin sits at its bottom edge, so a tilt rolls it about the hand's pivot.
type Solid = { kind: 'extrude'; outline: readonly Vec2[]; depth: number; bevel?: number };
const CARD_GEO: Solid = {
  kind: 'extrude', outline: roundedRect(0, 1, CARD_HW, 1, CARD_CORNER, 3), depth: 0.09, bevel: 0.02,
};
const PANEL_GEO: Solid = {
  kind: 'extrude', outline: roundedRect(0, 1, 0.56, 0.8, 0.11, 3), depth: 0.016, bevel: 0.004,
};
const PIP_GEO: Solid = {
  kind: 'extrude', outline: [[0, 1.34], [-0.2, 1], [0, 0.66], [0.2, 1]], depth: 0.016, bevel: 0.004,
};

function make(fx: Fx<Param>): void {
  const calm = fx.reduced;
  const p = fx.p;
  const h = p.cardSize;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const n = Math.max(2, Math.round(p.cardCount));
  const left = Math.floor(n / 2);
  const right = n - left;
  const step = p.fanSpread;
  const openHalf = p.slotGap * 0.5;
  const restHalf = Math.min(openHalf * 0.55, step * 0.52);
  const fitHalf = lerp(restHalf, openHalf, 0.58);
  const scaleH = h / 0.62;
  const pivotY = CARD_PIVOT * h;
  const slotH = pivotY + h;

  const insertDur = p.insertTime;
  const land = INSERT_START + insertDur;
  const snugStart = land + SNUG_DELAY;
  const snugEnd = snugStart + SNUG_DUR;
  const foldStart = Math.max(1.58, snugEnd + 0.04);
  const cardSpan = DUR - INSERT_START;

  const sc = (t: number): number => ease.outCubic(clamp01(t / POP));
  const fold = (t: number): number => 1 - ease.in(clamp01((t - foldStart) / FOLD_DUR));
  const pop = (t: number): number => sc(t) * fold(t);
  const partAmt = (t: number): number => {
    const q = clamp01((t - PART_START) / PART_DUR);
    return calm ? ease.smooth(q) : ease.outCubic(q);
  };
  const snug = (t: number): number => ease.inOut(clamp01((t - snugStart) / SNUG_DUR));
  const openAmt = (t: number): number => {
    const q = clamp01(t / FAN);
    return calm ? ease.smooth(q) : ease.outBack(q);
  };
  const slotHalf = (t: number): number => lerp(lerp(restHalf, openHalf, partAmt(t)), fitHalf, snug(t) * partAmt(t));
  const fanStep = (t: number): number => step * (1 + 0.1 * partAmt(t));
  const maxStep = Math.max(left, right) - 1;
  const maxAngle = (t: number): number => openAmt(t) * (slotHalf(t) + fanStep(t) * maxStep);

  // The new card arcs in from the front right, turning to face the slot as it seats.
  const reach = p.insertReach * scaleH;
  const theta0 = -0.72;
  const startTilt = calm ? 0.16 : 0.34;
  const fly = (q: number): number => (calm ? ease.smooth(clamp01(q)) : ease.inOut(clamp01(q)));
  const qOf = (t: number): number => clamp01((t - INSERT_START) / insertDur);
  const rock = (t: number): number => {
    if (calm) return 0;
    const d = t - land;
    return d <= 0 ? 0 : -0.12 * Math.exp(-d / 0.12) * Math.sin(d / 0.075);
  };
  const cardTilt = (t: number): number => startTilt * (1 - fly(qOf(t))) + rock(t);

  // ---- Ground: a soft pool under the hand and a glint ring where the card seats.
  const poolSize: [(u: number) => number, (u: number) => number] = [
    (u) => 1.5 * scaleH * (1 + 0.1 * partAmt(u * DUR)) * pop(u * DUR),
    (u) => 0.5 * scaleH * (1 + 0.08 * partAmt(u * DUR)) * pop(u * DUR),
  ];
  if (flat) {
    fx.shape(ring, {
      name: 'shadow', space: 'ground', dur: DUR, pos: [0, 0, 0], size: poolSize,
      color: 'secondary', color2: 'secondary', glow: 0, alpha: 1, p: { radius: 0.78, width: 0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'shadow', space: 'ground', dur: DUR, pos: [0, 0, 0], size: poolSize,
      color: 'secondary', color2: 'secondary', alpha: 0.55, glow: 0, p: { radius: 0.95, power: 2.2 },
    });
  }
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: land, dur: 0.5, loop: false, pos: [0, 0, 0],
    size: (u) => (0.32 + 0.65 * ease.outCubic(u)) * scaleH,
    color: 'accent', color2: 'primary', alpha: (u) => 1 - ease.in(clamp01(u)),
    glow: 0.65, p: { radius: 0.64, width: (u) => 0.12 * (1 - 0.55 * u), bloom: 0.7 },
  });

  // ---- Slot glow: soft light that grows through the gap the neighbours open and flashes as the card seats.
  const flash = (t: number): number => (t < land ? 0 : Math.exp(-(t - land) / 0.2));
  if (flat) {
    fx.shape(burst, {
      name: 'slotGlow', dur: DUR, pos: [0, slotH, 0],
      size: (u) => {
        const t = u * DUR;
        return 0.7 * p.glowSize * scaleH * partAmt(t) * fold(t) * (0.5 + 0.6 * flash(t));
      },
      color: 'accent', color2: 'core', glow: 0, alpha: 1,
      p: { radius: 0.92, spikes: 8, sharp: 1.6, inner: 0.3, jitter: 0.25 },
    });
  } else {
    fx.shape(glow, {
      name: 'slotGlow', dur: DUR, pos: [0, slotH, 0],
      size: (u) => {
        const t = u * DUR;
        return 0.62 * p.glowSize * scaleH * (0.3 + 0.7 * partAmt(t)) * (1 + 0.45 * flash(t)) * fold(t);
      },
      color: 'accent', color2: 'core',
      alpha: (u) => {
        const t = u * DUR;
        return partAmt(t) * (0.55 + 0.45 * flash(t));
      },
      glow: 0.85, p: { radius: 1, power: 2 },
    });
  }

  // Flight path of the new card's top edge: right, height, depth toward the viewer.
  const flightPoint = (s: number): [number, number, number] => {
    const qe = fly(clamp01(s));
    const r = reach * (1 - qe);
    const th = theta0 * (1 - qe);
    const b = startTilt * (1 - qe);
    return [r * Math.cos(th) + 2 * h * Math.sin(b), pivotY + 2 * h * Math.cos(b), -r * Math.sin(th)];
  };
  // ---- The fan: every card is a real extruded card in space, rolling about the hand's pivot.
  for (let i = 0; i < n; i += 1) {
    const side = i < left ? -1 : 1;
    const d = i < left ? left - 1 - i : i - left;
    const base: Role = i % 2 === 0 ? 'primary' : 'secondary';
    const other: Role = i % 2 === 0 ? 'secondary' : 'primary';
    const openStatic = openHalf + step * maxStep;
    const ns = openStatic > 1e-3 ? clamp01((openHalf + step * d) / openStatic) : 0;
    const ws = 1 / (1 + 0.45 * d);
    const away = p.cup * 0.42 * scaleH * ns * ns + (-side) * 0.16 * scaleH * ws + (i % 2 === 0 ? 0.008 : -0.008) * scaleH * d;
    const px = side * 0.04 * scaleH * d;
    const weight = (t: number): number => ws * partAmt(t) * (1 - 0.32 * snug(t) * partAmt(t));
    const angle = (t: number): number => side * openAmt(t) * (slotHalf(t) + fanStep(t) * d);
    const norm = (t: number): number => clamp01(Math.abs(angle(t)) / Math.max(0.2, maxAngle(t)));
    const yaw = (t: number): number => -p.cup * 0.75 * Math.sign(angle(t)) * norm(t) + side * 0.44 * weight(t);
    fx.mesh({
      name: 'cards', geometry: CARD_GEO, size: (u) => h * pop(u * DUR),
      pos: [px, away, pivotY],
      rot: (u) => yaw(u * DUR), tilt: (u) => angle(u * DUR),
      variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
      color: base, color2: other, color3: 'accent',
      rim: 0.55, emissive: 0.1, alpha: 1, fallback: 'none',
    });
  }

  // ---- The new card: an accent card body, a pale face panel and a diamond pip, all riding the same flight.
  const radiusCurve = (u: number): number => {
    const qe = fly(qOf(INSERT_START + u * cardSpan));
    return reach * (1 - qe);
  };
  const yawCurve = (u: number): number => theta0 * (1 - fly(qOf(INSERT_START + u * cardSpan)));
  const tiltCurve = (u: number): number => cardTilt(INSERT_START + u * cardSpan);
  const sizeCurve = (u: number): number => h * pop(INSERT_START + u * cardSpan);
  fx.mesh({
    name: 'newCard', geometry: CARD_GEO, at: INSERT_START, dur: cardSpan, loop: false, size: sizeCurve,
    pos: [0, 0, pivotY], radius: radiusCurve, rot: yawCurve, tilt: tiltCurve,
    variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.7, emissive: 0.18, alpha: 1, fallback: 'none',
  });
  fx.mesh({
    name: 'newCard', geometry: PANEL_GEO, at: INSERT_START, dur: cardSpan, loop: false, size: sizeCurve,
    pos: [0, -0.06 * h, pivotY], radius: radiusCurve, rot: yawCurve, tilt: tiltCurve,
    variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.35, emissive: 0.06, alpha: 1, fallback: 'none',
  });
  fx.mesh({
    name: 'newCard', geometry: PIP_GEO, at: INSERT_START, dur: cardSpan, loop: false, size: sizeCurve,
    pos: [0, -0.078 * h, pivotY], radius: radiusCurve, rot: yawCurve, tilt: tiltCurve,
    variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.5, emissive: 0.1, alpha: 1, fallback: 'none',
  });

  // ---- Trail: the light arc left by the new card as it sweeps into the slot.
  fx.ribbon({
    name: 'trail', at: INSERT_START, dur: insertDur, loop: false, segments: 20,
    path: (s) => flightPoint(s),
    head: (u) => clamp01(u / 0.86), tail: (u) => clamp01((u - 0.62) / 0.38),
    width: (u) => 0.14 * scaleH * k * (1 - 0.3 * u),
    color: ['core', 'primary', 'accent'], alpha: 1, glow: 0.85,
  });

  // ---- Sparkles: glints that burst in depth around the slot as the new card seats.
  const sparks = Math.max(4, Math.round(p.sparkles * fx.intensity));
  fx.field({
    name: 'sparkles', at: land, sprite: 'flare', count: sparks, emit: 0.06,
    life: [0.26, 0.46],
    from3d: { shape: 'box', at: [0, slotH, 0.02], w: 2 * CARD_HW * h * 0.85, h: 2 * h * 0.82, d: 0.24 },
    speed: [0.5 * k, 1.7 * k], drag: 2.2, gravity: 1.5,
    size: [0.06 * k, 0.14 * k], sizeOver: (u) => 1 - u * u,
    alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent', 'secondary'], glow: 0.85,
  });

  fx.sound('whoosh', { at: 0.02, volume: 0.26, pitch: 1.18 });
  fx.sound('sweep', { at: INSERT_START - 0.02, volume: 0.24, pitch: 1.3 });
  fx.sound('chime', { at: land, volume: 0.32, pitch: 1.42 });
  fx.sound('sparkle', { at: land + 0.03, volume: 0.24, pitch: 1.15 });
  if (!calm) fx.feel({ at: land, shake: 0.05, zoom: 0.03 });
  fx.signal('seated', land);
}

export default defineEffect({
  id: 'ui.card-fan-slot',
  title: 'Card fan opening a slot',
  category: 'ui',
  use: 'Play on a card hand when a new card is dealt into the middle of a fan: neighbouring cards part to open a slot and the new card slides in.',
  find: {
    en: ['fanned cards parting', 'card fan opening a slot', 'deal a card into a fanned hand', 'insert a card between fanned cards', 'hand of cards parting for a new card'],
    zh: ['扇开卡牌让出空位', '卡扇分开插入新牌', '手牌分开让位', '发牌插入牌扇', '扑克牌扇形分开'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 1.5,
  extentMax: 2.35,
  center: [0, 0.75],
  kind: 'orbit',
  objects: [],
  params: {
    cardCount: { default: 6, min: 2, max: 8, about: 'Number of cards already fanned out, rounded to a whole number.' },
    cardSize: { default: 0.62, min: 0.46, max: 0.82, about: 'Half-height of each card in effect units.' },
    fanSpread: { default: 0.17, min: 0.09, max: 0.24, about: 'Angle in radians between neighbouring cards of the fan.' },
    slotGap: { default: 0.62, min: 0.36, max: 0.88, about: 'Angle in radians between the two middle cards when they part.' },
    insertReach: { default: 0.85, min: 0.35, max: 1.2, about: 'How far from the slot the new card begins its slide in.' },
    insertTime: { default: 0.44, min: 0.28, max: 0.62, about: 'Seconds the new card takes to slide into the slot.' },
    sparkles: { default: 16, min: 4, max: 30, about: 'Number of gleam sparks that burst from the slot when the new card seats.' },
    glowSize: { default: 1, min: 0.45, max: 1.5, about: 'Size of the glow that shines through the opening slot.' },
    cup: { default: 0.55, min: 0.1, max: 1, about: 'How far the fan curves in depth: outer cards sit further back and twist slightly.' },
  },
  variants: {
    quickDeal: {
      about: 'A brisk small deal: four compact cards snap apart and a smaller new card slips straight in.',
      speed: 1.25,
      params: { cardCount: 4, cardSize: 0.54, fanSpread: 0.14, slotGap: 0.5, insertReach: 0.5, insertTime: 0.3, sparkles: 8, glowSize: 0.65, cup: 0.3 },
    },
    grandHand: {
      about: 'A slow, wide fan of eight large cards that parts far and throws a big shower of gleams.',
      speed: 0.86,
      params: { cardCount: 8, cardSize: 0.8, fanSpread: 0.21, slotGap: 0.84, insertReach: 1.15, insertTime: 0.6, sparkles: 28, glowSize: 1.35, cup: 0.95 },
    },
    gilded: {
      about: 'A gilded plum fan with a broad warm glow and a richer sparkle burst.',
      colors: ['#f2c14e', '#6b2d5c', '#fff0b8'],
      params: { sparkles: 24, glowSize: 1.2, cup: 0.75, insertTime: 0.5 },
    },
    quiet: {
      about: 'The same parting in muted slate tones with no trail or sparkle burst, for a restrained interface.',
      colors: ['#9fb4c8', '#43525f', '#eef5fc'],
      parts: { trail: { off: true }, sparkles: { off: true } },
      params: { glowSize: 0.6, insertTime: 0.5, sparkles: 4 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
