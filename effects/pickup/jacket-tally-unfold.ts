import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { tallyMarks } from '../../shapes/jacket-tally.ts';

type Params = 'openTime' | 'spread' | 'panelOpen' | 'groups' | 'countTime' | 'tallySize' | 'sparks';

/** Whole play in seconds. */
const DURATION = 2.6;
/** Seconds into the play when the folded jacket starts to unfold. */
const UNFOLD_AT = 0.16;
/** Seconds the jacket takes to pop into its folded shape at the start. */
const GROW_IN = 0.15;
/** Share of the unfold time reached before the tallies start to be drawn. */
const TALLY_OVERLAP = 0.5;
/** Start of the closing shrink and how long it lasts. */
const EXIT_START = DURATION - 0.52;
const EXIT_SPAN = 0.46;
/** Tally block centre on the chest, in floor-based jacket units and depth toward the viewer. */
const CHEST_Y = 0.92;
const CHEST_Z = 0.022;
const TALLY_W = 0.40;
const TALLY_H = 0.32;

// ---- Solid jacket panels in floor-based local units (right, away, up): hem at the floor, origin at the feet.
const BODY: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.60, 0.04], [0.60, 0.04], [0.635, 0.50], [0.63, 1.00], [0.61, 1.34], [0.48, 1.46],
    [0.22, 1.47], [0.0, 1.34], [-0.22, 1.47], [-0.48, 1.46], [-0.61, 1.34], [-0.63, 1.00], [-0.635, 0.50],
  ],
  depth: 0.17,
  bevel: 0.045,
};

// Right front panel: a cutaway coat front with a rising hem and a notched neckline.
const FLAP_R: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [0.02, 0.06], [0.16, 0.09], [0.34, 0.26], [0.52, 0.50], [0.62, 0.66],
    [0.665, 0.86], [0.66, 1.16], [0.62, 1.34], [0.46, 1.46], [0.23, 1.47], [0.02, 1.34],
  ],
  depth: 0.095,
  bevel: 0.028,
};
const FLAP_L: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [
    [-0.02, 0.06], [-0.16, 0.09], [-0.34, 0.26], [-0.52, 0.50], [-0.62, 0.66],
    [-0.665, 0.86], [-0.66, 1.16], [-0.62, 1.34], [-0.46, 1.46], [-0.23, 1.47], [-0.02, 1.34],
  ],
  depth: 0.095,
  bevel: 0.028,
};

// Right sleeve: a tapered arm reaching out from the shoulder, hanging a touch at the cuff.
const SLEEVE_R: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[0.58, 1.00], [1.06, 0.90], [1.74, 0.80], [1.74, 1.10], [1.06, 1.24], [0.58, 1.42]],
  depth: 0.14,
  bevel: 0.04,
};
const SLEEVE_L: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.58, 1.00], [-1.06, 0.90], [-1.74, 0.80], [-1.74, 1.10], [-1.06, 1.24], [-0.58, 1.42]],
  depth: 0.14,
  bevel: 0.04,
};

// Collar: a folded band with two wing tips around the neckline.
const COLLAR: MeshSpec['geometry'] = {
  kind: 'extrude',
  outline: [[-0.42, 1.50], [0.0, 1.28], [0.42, 1.50], [0.30, 1.66], [0.0, 1.54], [-0.30, 1.66]],
  depth: 0.11,
  bevel: 0.03,
};

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const openDur = p.openTime;
  const tallyStart = UNFOLD_AT + openDur * TALLY_OVERLAP;
  const tallyEnd = tallyStart + p.countTime;
  const groups = Math.max(1, Math.min(4, Math.round(p.groups)));
  const spread = p.spread;
  const panelOpen = p.panelOpen;
  const tallyK = p.tallySize;

  const tOf = (u: number): number => u * D;
  const openQ = (t: number): number => clamp01((t - UNFOLD_AT) / openDur);
  const spring = (q: number): number => (calm ? ease.smooth(q) : Math.min(1.05, ease.outBack(q)));
  const smoothOpen = (t: number): number => ease.outCubic(openQ(t));
  const tallyQ = (t: number): number => clamp01((t - tallyStart) / p.countTime);
  const shrinkAt = (t: number): number => 1 - ease.inCubic(clamp01((t - EXIT_START) / EXIT_SPAN));
  const growAt = (t: number): number => ease.outCubic(clamp01(t / GROW_IN));

  // ---- 1. Contact shadow on the floor under the jacket, widening as the sleeves spread.
  const shadowSize = (u: number): number => {
    const t = tOf(u);
    return (0.82 + 0.28 * smoothOpen(t)) * k * shrinkAt(t);
  };
  fx.shape(disc, {
    name: 'halo', space: 'ground', pos: [0, 0], dur: D, size: shadowSize,
    color: 'dark', color2: 'dark', alpha: flat ? 0.6 : 0.42, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.45 },
  });

  // ---- 2. Warm pool of light on the floor beneath the open jacket, brightening as the tally count runs.
  const haloR = (0.74 + 0.26 * (spread - 1)) * k;
  const haloSize = (u: number): number => {
    const t = tOf(u);
    return haloR * (0.60 + 0.40 * smoothOpen(t)) * (0.94 + 0.10 * tallyQ(t)) * shrinkAt(t);
  };
  const haloAlpha = (u: number): number => {
    const t = tOf(u);
    if (flat) return 0.42;
    return (0.30 + 0.34 * smoothOpen(t) + 0.26 * tallyQ(t)) * (0.9 + 0.1 * shrinkAt(t));
  };
  if (flat) {
    fx.shape(disc, {
      name: 'halo', space: 'ground', pos: [0, 0], dur: D, size: haloSize,
      color: 'secondary', color2: 'accent', alpha: haloAlpha, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
    });
  } else {
    fx.shape(glow, {
      name: 'halo', space: 'ground', pos: [0, 0], dur: D, size: haloSize,
      color: 'secondary', color2: 'accent', alpha: haloAlpha, glow: 0.35,
      p: { radius: 1, power: 2.1 },
    });
  }
  fx.light({
    name: 'halo', dur: D, color: 'accent', radius: (1.3 + 0.5 * spread) * k, pos: [0, 0.9 * k],
    intensity: (u: number): number => {
      const t = tOf(u);
      return (0.20 + 0.52 * smoothOpen(t) + 0.34 * tallyQ(t)) * shrinkAt(t);
    },
  });

  // ---- 3. Two floor rings: one rolls out as the jacket opens, one confirms the final tally slash.
  const ringReach = (0.95 + 0.15 * (spread - 1)) * k;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: UNFOLD_AT, dur: 0.56, pos: [0, 0],
    size: (u: number): number => ringReach * (0.40 + 0.68 * ease.outCubic(u)),
    color: 'accent', color2: 'primary', color3: 'core', glow: flat ? 0.1 : 0.7,
    alpha: fade(0.05, 0.62),
    p: {
      radius: (u: number): number => 0.24 + 0.68 * ease.outCubic(u),
      width: (u: number): number => 0.16 * (1 - 0.82 * ease.out(u)),
      bloom: 0.85,
    },
  });
  const pulseAt = Math.min(tallyEnd, D - 0.45);
  const pulseDur = 0.42;
  fx.shape(ring, {
    name: 'ring', space: 'ground', at: pulseAt, dur: pulseDur, pos: [0, 0],
    size: (u: number): number => (1.02 * k) * (0.42 + 0.66 * ease.outCubic(u)) * shrinkAt(pulseAt + u * pulseDur),
    color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0.1 : 0.75,
    alpha: fade(0.05, 0.6),
    p: {
      radius: (u: number): number => 0.22 + 0.7 * ease.outCubic(u),
      width: (u: number): number => 0.14 * (1 - 0.85 * ease.out(u)),
      bloom: 0.8,
    },
  });

  // ---- 4. The jacket itself: a torso lining, two front panels, two sleeves and a collar, all solid cloth.
  const bodySize = (u: number): number => {
    const t = tOf(u);
    return k * shrinkAt(t) * (0.55 + 0.45 * growAt(t)) * (0.985 + 0.015 * smoothOpen(t));
  };
  fx.mesh({
    name: 'body', dur: D, geometry: BODY, size: bodySize,
    pos: (u: number): [number, number, number] => [0, 0.085 * k * shrinkAt(tOf(u)), 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.62, emissive: 0.12, fallback: 'none',
  });

  // ---- 5. Tally marks on the inside of the torso, drawn stroke by stroke behind the opening panels.
  const tallyDur = Math.max(0.05, D - tallyStart);
  const tallyShrink = (u: number): number => shrinkAt(tallyStart + u * tallyDur);
  fx.shape(tallyMarks, {
    name: 'tallies', at: tallyStart, dur: tallyDur,
    pos: (u: number): [number, number, number] => [0, CHEST_Y * k * tallyShrink(u), CHEST_Z * k * tallyShrink(u)],
    facing: [0, 0, 1],
    size: [(u: number): number => TALLY_W * tallyK * k * tallyShrink(u), (u: number): number => TALLY_H * tallyK * k * tallyShrink(u)],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: 1, glow: flat ? 0.3 : 0.65,
    p: {
      groups,
      count: (u: number): number => groups * clamp01((u * tallyDur) / p.countTime),
      bloom: flat ? 0.35 : 0.85,
      hand: calm ? 0.4 : 1,
    },
  });

  // ---- 6. Front panels: closed over the chest, then parting to the sides and swinging forward like an open coat.
  const flapOpen = (u: number): number => spring(openQ(tOf(u)));
  const flapSlide = (u: number): number => panelOpen * k * shrinkAt(tOf(u)) * flapOpen(u);
  const flapYaw = (u: number): number => 2.2 * panelOpen * flapOpen(u);
  const flapSize = (u: number): number => k * shrinkAt(tOf(u)) * (0.55 + 0.45 * growAt(tOf(u)));
  const flapPosR = (u: number): [number, number, number] => [flapSlide(u), -0.095 * k * shrinkAt(tOf(u)), 0];
  const flapPosL = (u: number): [number, number, number] => [-flapSlide(u), -0.095 * k * shrinkAt(tOf(u)), 0];
  fx.mesh({
    name: 'flaps', dur: D, geometry: FLAP_R, size: flapSize, pos: flapPosR,
    rot: (u: number): number => -flapYaw(u), variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.72, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'flaps', dur: D, geometry: FLAP_L, size: flapSize, pos: flapPosL,
    rot: (u: number): number => flapYaw(u), variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.72, emissive: 0.14, fallback: 'none',
  });

  // ---- 7. Sleeves: folded small and low, then springing out to shoulder height and spreading wide.
  const sleeveQ = (u: number): number => openQ(tOf(u));
  const sleeveSize = (u: number): number => {
    const t = tOf(u);
    const g = calm ? 0.42 + 0.58 * ease.smooth(sleeveQ(u)) : 0.42 + 0.58 * Math.min(1.05, ease.outBack(sleeveQ(u)));
    return k * shrinkAt(t) * spread * g;
  };
  const sleeveTilt = (u: number): number => (calm ? 0.30 : 0.42) * (1 - ease.outCubic(sleeveQ(u)));
  const sleeveYaw = (u: number): number => 0.08 - 0.38 * ease.outCubic(sleeveQ(u));
  const sleevePos = (u: number): [number, number, number] => [0, 0.02 * k * shrinkAt(tOf(u)), 0];
  fx.mesh({
    name: 'sleeves', dur: D, geometry: SLEEVE_R, size: sleeveSize, pos: sleevePos,
    rot: sleeveYaw, tilt: sleeveTilt, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.68, emissive: 0.13, fallback: 'none',
  });
  fx.mesh({
    name: 'sleeves', dur: D, geometry: SLEEVE_L, size: sleeveSize, pos: sleevePos,
    rot: (u: number): number => -sleeveYaw(u), tilt: (u: number): number => -sleeveTilt(u), variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.68, emissive: 0.13, fallback: 'none',
  });

  // ---- 8. Collar: tucked small at the chest, then growing up around the neck and tilting forward.
  const collarSize = (u: number): number => {
    const t = tOf(u);
    return k * shrinkAt(t) * (0.55 + 0.45 * spring(openQ(t)));
  };
  fx.mesh({
    name: 'collar', dur: D, geometry: COLLAR, size: collarSize,
    pos: (u: number): [number, number, number] => [0, -0.03 * k * shrinkAt(tOf(u)), 0],
    rot: (u: number): number => -0.12 - 0.45 * (1 - ease.outCubic(openQ(tOf(u)))),
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.8, emissive: 0.2, fallback: 'none',
  });

  // ---- 9. Glowing motes lifting off the fabric in space while each group of tallies is chalked on.
  const sparkLifeMax = Math.min(0.62, Math.max(0.25, D - 0.08 - tallyEnd));
  const sparkLifeMin = Math.min(0.34, sparkLifeMax * 0.6);
  const chestH = CHEST_Y * k;
  fx.field({
    name: 'sparks', sprite: 'mote', at: tallyStart, emit: p.countTime,
    count: Math.max(3, Math.round(p.sparks * fx.intensity)),
    life: [sparkLifeMin, sparkLifeMax],
    from: { shape: 'disc', r: 0.30 * k, at: [0, chestH] },
    from3d: { shape: 'sphere', at: [0, chestH, 0.05 * k], r: 0.30 * k },
    speed: [0.28 * k, 0.95 * k],
    gravity: -0.32, drag: 1.25, dragZ: 0.95,
    size: [0.05 * k, 0.115 * k],
    sizeOver: keys([0, 0.2], [0.18, 1], [0.62, 0.86], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.1], [0.16, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.25 : 0.9,
    flow: { strength: 0.09, scale: 0.34, scroll: 0.6, z: 0.07 },
  });

  // ---- 10. Sounds, a small camera nudge and named moments for a game to listen for.
  fx.sound('whoosh', { at: UNFOLD_AT, volume: 0.42, pitch: 1.08 });
  fx.sound('pop', { at: UNFOLD_AT + openDur * 0.42, volume: 0.48, pitch: 1.1 });
  fx.sound('tick', { at: tallyStart, volume: 0.3, pitch: 1.25 });
  fx.sound('tick', { at: Math.min(EXIT_START - 0.1, tallyStart + p.countTime * 0.5), volume: 0.28, pitch: 1.05 });
  fx.sound('chime', { at: Math.min(EXIT_START - 0.05, tallyEnd), volume: 0.42, pitch: 1.12 });
  fx.signal('unfold', UNFOLD_AT);
  fx.signal('counted', Math.min(EXIT_START - 0.04, tallyEnd));
  fx.feel({ at: UNFOLD_AT + openDur * 0.45, zoom: 0.03, shake: 0.04 });
}

export default defineEffect({
  id: 'pickup.jacket-tally-unfold',
  title: 'Jacket unfolding with tally marks',
  category: 'pickup',
  use: 'Play on a folded jacket pickup or count reward: the coat unfolds its sleeves and collar, opens its front panels and chalks glowing tally marks across the lining.',
  find: {
    en: [
      'jackets unfolding with tally marks',
      'jacket unfolds and counts tallies',
      'folded coat opens revealing tally marks',
      'tally marks appearing on jacket lining',
      'coat unfolding tally count',
    ],
    zh: ['夹克展开露出记号', '外套打开数记号', '衣服展开计数字', '夹克揭开计数划线', '外套展开又出现计数'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.45,
  center: [0, 0.85],
  kind: 'peel',
  objects: ['body', 'flaps', 'sleeves', 'collar'],
  params: {
    openTime: { default: 0.78, min: 0.45, max: 1.15, about: 'Seconds the folded jacket takes to unfold.' },
    spread: { default: 1, min: 0.74, max: 1.28, about: 'How far the sleeves reach out sideways as a multiple of their resting length.' },
    panelOpen: { default: 0.42, min: 0.40, max: 0.50, about: 'How far the two front panels part sideways to open the chest.' },
    groups: { default: 2, min: 1, max: 4, about: 'How many tally groups of five strokes are chalked on the lining; rounded to a whole number.' },
    countTime: { default: 0.82, min: 0.45, max: 1.2, about: 'Seconds the tally marks take to be drawn stroke by stroke.' },
    tallySize: { default: 1, min: 0.78, max: 1.22, about: 'Size of the tally marks on the chest fabric.' },
    sparks: { default: 26, min: 8, max: 56, about: 'How many glowing motes lift off the fabric while the tallies are drawn.' },
  },
  variants: {
    counted: {
      about: 'A fast wide coat in cool blue flung open to show four large tally groups under a thick spray of motes.',
      colors: ['#58c8ff', '#173f86', '#ffe27a'],
      params: { openTime: 0.55, spread: 1.18, panelOpen: 0.48, groups: 4, countTime: 1.02, tallySize: 1.12, sparks: 46 },
    },
    mini: {
      about: 'A small quick jacket for a common pickup that opens in a flash and chalks just one tally group.',
      scale: 0.72,
      params: { openTime: 0.45, spread: 0.78, panelOpen: 0.40, groups: 1, countTime: 0.5, tallySize: 0.86, sparks: 10 },
    },
    crimsonCoat: {
      about: 'A grand crimson coat opening slowly with long sleeves, a wide collar and a big tally count in gold.',
      colors: ['#e63b3b', '#5a0f1f', '#ffd76a', '#fff6d8'],
      speed: 0.86,
      params: { openTime: 1.1, spread: 1.26, panelOpen: 0.50, groups: 3, countTime: 1.15, tallySize: 1.18, sparks: 42 },
    },
    onlyCount: {
      about: 'The tally count on its own for a counter pickup: the coat parts are hidden and only the glowing marks, motes and rings remain.',
      parts: { body: { off: true }, flaps: { off: true }, sleeves: { off: true }, collar: { off: true } },
      params: { groups: 4, countTime: 0.9, tallySize: 1.22, sparks: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
