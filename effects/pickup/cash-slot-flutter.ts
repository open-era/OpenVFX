import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

/** Whole play, seconds. The bill is swallowed before the machine dismisses itself. */
const DURATION = 1.95;
/** Height of the slot mouth above the floor, in effect units. */
const SLOT_Z = 1.15;
/** Where the bill starts its flutter, to the upper left of the slot. */
const START_X = -0.85;
/** Depth (away from the viewer) of the cash box's centre plane. */
const PANEL_AWAY = 0.43;
/** Depth of the dark mouth plate, just in front of the panel face. */
const MOUTH_AWAY = 0.17;

type Knob = 'billSize' | 'drop' | 'flutter' | 'glide' | 'slide' | 'slotWidth' | 'sparkle' | 'dust';

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** A rectangle outline with nicely cut corners, in bill-local [right, up] units. */
function chamferRect(hw: number, hh: number, cut: number): Vec2[] {
  const c = Math.max(0.004, Math.min(cut, hw * 0.42, hh * 0.42));
  return [
    [-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c],
    [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c],
  ];
}

/** An oval outline in [right, up] units. */
function oval(cx: number, cy: number, rx: number, ry: number, n: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

function make(fx: Fx<Knob>, calm: boolean): void {
  const { billSize, drop, flutter, glide, slide, slotWidth, sparkle, dust } = fx.p as Record<Knob, number>;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const fl = flutter * (calm ? 0.22 : 1);
  const W = billSize;
  const H = W * 0.42;
  const tEntry = Math.min(glide, D - slide - 0.50);
  const shrinkStart = D - 0.04 - 0.32;
  const shrinkDur = 0.32;
  const flat = fx.look.solid > 0;
  /** The machine collapses cleanly to the floor spot before the effect ends. */
  const worldScale = (u: number): number => 1 - ease.inOut(clamp01((u * D - shrinkStart) / shrinkDur));
  const out = (u: number): number => 1 - smooth((u * D - shrinkStart) / shrinkDur);
  /** The slot light swells as the bill slides in. */
  const flare = (u: number): number => {
    const t = u * D;
    return Math.exp(-Math.pow((t - (tEntry + 0.09)) / 0.15, 2));
  };

  // Seed: which side leads the sway and the phases of the paper flutter.
  const side = fx.rand.sign();
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const ph3 = fx.rand.range(0, TAU);
  const ph4 = fx.rand.range(0, TAU);
  const seedTilt = fx.rand.range(-0.32, 0.32) * (calm ? 0.3 : 1);
  const seedYaw = fx.rand.range(-0.38, 0.38) * (calm ? 0.3 : 1);
  const bob = 1 + fx.rand.range(-0.12, 0.12);

  // ---- The bill's flight in space, in ground axes [right, away, height]: an S-curve leaf flutter that
  // rocks and yaws in 3D, then straightens, slides away into the slot and erodes away.
  const state = (u: number): { pos: Vec3; tilt: number; rot: number; size: number; erode: number } => {
    const t = u * D;
    if (t <= tEntry) {
      const s = clamp01(t / tEntry);
      const e = Math.sin(Math.PI * s);
      const eLow = Math.pow(Math.max(0, e), 0.7);
      const fall = 1 - Math.pow(s, 1.2);
      const x = START_X * (1 - ease.inOut(s))
        + side * (0.20 * fl * Math.sin(TAU * 1.45 * s + ph1) + 0.06 * fl * Math.sin(TAU * 2.4 * s + ph3)) * e;
      const away = 0.10 + 0.05 * (1 - s) + 0.10 * fl * Math.sin(TAU * 1.15 * s + ph4) * e;
      const height = SLOT_Z + drop * fall + 0.08 * fl * bob * Math.sin(TAU * 1.85 * s + ph2) * e;
      const tilt = seedTilt * (1 - s) * (1 - s)
        + fl * (0.56 * Math.sin(TAU * 1.3 * s + ph1) + 0.22 * Math.sin(TAU * 2.3 * s + ph3)) * eLow;
      const rot = seedYaw * (1 - s) * (1 - s)
        + fl * (0.85 * Math.sin(TAU * 1.0 * s + ph2) + 0.30 * Math.sin(TAU * 1.8 * s + ph4)) * eLow;
      const grow = ease.outCubic(clamp01(t / 0.11));
      return { pos: [x, away, height], tilt, rot, size: grow, erode: 0 };
    }
    const q = clamp01((t - tEntry) / slide);
    const away = 0.10 + 0.05 * q * q;
    const shiver = (1 - q) * (1 - q);
    const tilt = fl * 0.12 * Math.sin(TAU * 1.5 * q) * shiver;
    const rot = fl * 0.10 * Math.sin(TAU * 1.2 * q) * shiver;
    const shrink = 1 - ease.inOut(clamp01((q - 0.74) / 0.26));
    const size = (1 - 0.30 * ease.inOut(q)) * shrink;
    const erode = clamp01((q - 0.26) / 0.58);
    return { pos: [0, away, SLOT_Z], tilt, rot, size, erode };
  };
  const billPos = (u: number): Vec3 => state(u).pos;
  const billRot = (u: number): number => state(u).rot;
  const billTilt = (u: number): number => state(u).tilt;
  const billScale = (u: number): number => state(u).size;
  const billErode = (u: number): number => state(u).erode;

  // Every solid sits in ground space (right, away, height) and shrinks about the floor spot under the slot.
  const machineAt = (away: number, height: number) => (u: number): Vec3 => {
    const m = worldScale(u);
    return [0, away * m, height * m];
  };
  const machineSize = (u: number): number => worldScale(u);

  // ---- Contact shadow on the floor and the pool of slot light spilling onto it.
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: [0, 0.30],
    size: [(u: number) => 1.12 * worldScale(u), (u: number) => 0.42 * worldScale(u)],
    color: 'dark', color2: 'dark', alpha: 0.36, glow: 0,
    p: { radius: 0.86, hole: -0.12, bloom: 0.4 },
  });
  const poolSize = [
    (u: number) => (0.72 + 0.5 * flare(u) + 0.06 * k) * worldScale(u),
    (u: number) => (0.34 + 0.24 * flare(u)) * worldScale(u),
  ] as const;
  if (flat) {
    // Flat styles have no soft see-through paint: a hard-edged pool reads as a clean disc instead of dither.
    fx.shape(disc, {
      name: 'slotGlow', space: 'ground', dur: D, pos: [0, -0.06], size: poolSize,
      color: 'accent', color2: 'core', alpha: 0.45, glow: 0,
      p: { radius: 0.86, hole: -0.1, bloom: 0.2 },
    });
  } else {
    fx.shape(glow, {
      name: 'slotGlow', space: 'ground', dur: D, pos: [0, -0.06], size: poolSize,
      color: 'accent', color2: 'core', alpha: 0.45, glow: 0.5,
      p: { radius: 1, power: 1.6 },
    });
  }

  // ---- The cash box: a floor-standing validator with a protruding bezel and a glowing slot throat.
  const panelGeo = { kind: 'extrude' as const, outline: chamferRect(1.0, 0.78, 0.10), depth: 0.50, bevel: 0.04 };
  const standGeo = { kind: 'extrude' as const, outline: chamferRect(0.70, 0.20, 0.06), depth: 0.40, bevel: 0.03 };
  const barGeo = { kind: 'extrude' as const, outline: chamferRect(slotWidth + 0.16, 0.072, 0.03), depth: 0.22, bevel: 0.012 };
  const mouthGeo = { kind: 'extrude' as const, outline: chamferRect(slotWidth, 0.278, 0.05), depth: 0.04, bevel: 0.008 };
  const stripGeo = { kind: 'extrude' as const, outline: chamferRect(slotWidth * 0.86, 0.042, 0.017), depth: 0.06 };

  fx.mesh({
    name: 'slot', geometry: standGeo, dur: D, pos: machineAt(0.46, 0.20), size: machineSize, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.40, emissive: 0.05, fallback: 'none',
  });
  fx.mesh({
    name: 'slot', geometry: panelGeo, dur: D, pos: machineAt(PANEL_AWAY, 1.17), size: machineSize, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'slot', geometry: mouthGeo, dur: D, pos: machineAt(MOUTH_AWAY, SLOT_Z), size: machineSize, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.02, fallback: 'none',
  });
  fx.mesh({
    name: 'slotGlow', geometry: stripGeo, dur: D, pos: machineAt(0.125, SLOT_Z), size: (u: number) => worldScale(u) * (1 + 0.32 * flare(u)), variation: 0,
    color: 'core', color2: 'accent', color3: 'core', rim: 0.9, emissive: 0.85, fallback: 'none',
  });
  fx.mesh({
    name: 'slot', geometry: barGeo, dur: D, pos: machineAt(0.09, SLOT_Z + 0.352), size: machineSize, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'slot', geometry: barGeo, dur: D, pos: machineAt(0.09, SLOT_Z - 0.352), size: machineSize, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.14, fallback: 'none',
  });

  // ---- The solid banknote: a bevelled paper slab with raised border, an engraved oval seal, a security
  // stripe and a portrait bust. All five parts share the same flight and transform as one solid prop.
  const borderGeo = { kind: 'extrude' as const, outline: chamferRect(W + 0.048, H + 0.048, 0.07), depth: 0.05, bevel: 0.012 };
  const paperGeo = { kind: 'extrude' as const, outline: chamferRect(W, H, 0.055), depth: 0.07, bevel: 0.012 };
  const stripeGeo = {
    kind: 'extrude' as const, depth: 0.078, bevel: 0.006,
    outline: [[0.26 * W, -0.84 * H], [0.38 * W, -0.84 * H], [0.52 * W, 0.84 * H], [0.40 * W, 0.84 * H]] as Vec2[],
  };
  const medalGeo = { kind: 'extrude' as const, outline: oval(-0.30 * W, 0, 0.24 * W, 0.64 * H, 16), depth: 0.086, bevel: 0.008 };
  const bustGeo = { kind: 'extrude' as const, outline: oval(-0.30 * W, 0.02 * H, 0.105 * W, 0.30 * H, 12), depth: 0.096 };
  const bill = { name: 'bill', dur: D, pos: billPos, rot: billRot, tilt: billTilt, size: billScale, erode: billErode, variation: 0, fallback: 'none' as const };
  fx.mesh({ ...bill, geometry: borderGeo, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.50, emissive: 0.10 });
  fx.mesh({ ...bill, geometry: paperGeo, color: 'core', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.04 });
  fx.mesh({ ...bill, geometry: stripeGeo, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.26 });
  fx.mesh({ ...bill, geometry: medalGeo, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.10 });
  fx.mesh({ ...bill, geometry: bustGeo, color: 'core', color2: 'accent', color3: 'accent', rim: 0.50, emissive: 0.20 });

  // ---- Glints: a burst of sparkles flung out of the slot mouth as the bill is swallowed.
  const gCount = Math.max(2, Math.round(sparkle * fx.intensity));
  fx.field({
    name: 'glints', at: tEntry + 0.06, dur: 0.60, sprite: 'flare', count: gCount, emit: 0.12, life: [0.22, 0.44],
    from: { shape: 'box', at: [0, SLOT_Z - 0.02], w: 2 * slotWidth * 0.86, h: 0.22 },
    from3d: { shape: 'box', at: [0, SLOT_Z - 0.02, -0.11], w: 2 * slotWidth * 0.86, h: 0.22, d: 0.18 },
    dir: Math.PI / 2, spread: 2.3, speed: [0.45 * k, 1.75 * k], gravity: 2.4, drag: 2.4,
    size: [0.055 * k, 0.115 * k], sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.03)), 0.8),
    alphaOver: keys([0, 0.06], [0.12, 1], [0.72, 0.9], [1, 0]),
    spin: [-2.5, 2.5], color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- Motes: paper dust shaken loose by the fluttering bill, drifting through the air along its descent.
  const dCount = Math.max(2, Math.round(dust * fx.intensity));
  const midX = START_X * 0.52;
  const midZ = SLOT_Z + drop * 0.48;
  const emitMotes = Math.max(0.12, tEntry * 0.7);
  fx.field({
    name: 'motes', at: 0.02, dur: Math.max(0.5, emitMotes + 0.9), sprite: 'mote', count: dCount,
    emit: emitMotes, life: [0.5, 0.84],
    from: { shape: 'box', at: [midX, midZ], w: 1.15, h: drop * 0.72 },
    from3d: { shape: 'box', at: [midX, midZ, 0], w: 1.15, h: drop * 0.72, d: 0.5 },
    speed: [0.04, 0.36], drag: 1.5, gravity: 0.5,
    size: [0.034 * k, 0.072 * k], sizeOver: keys([0, 0.3], [0.2, 1], [0.72, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.75], [1, 0]),
    color: ['primary', 'core', 'accent'], glow: 0.35,
    flow: { strength: 0.25 * k, scale: 0.8, scroll: 0.7, z: 0.14 },
  });

  // ---- Light thrown by the slot as the bill enters.
  fx.light({
    name: 'slotGlow', at: 0, dur: D, color: 'accent', pos: [0, SLOT_Z, -0.10],
    radius: 2.3 + 0.5 * k,
    intensity: (u: number) => (0.28 + 1.6 * flare(u)) * out(u),
  });

  fx.sound('whoosh', { at: 0.03, pitch: 1.45, volume: 0.22 });
  fx.sound('click', { at: tEntry, pitch: 1.6, volume: 0.20 });
  fx.sound('coin', { at: tEntry + 0.05, pitch: 1.2, volume: 0.44 });
  fx.sound('sparkle', { at: tEntry + 0.09, volume: 0.30 });
}

export default defineEffect({
  id: 'pickup.cash-slot-flutter',
  title: 'Bill fluttering into a cash slot',
  category: 'pickup',
  use: 'Play on a cash register, vending machine or payment kiosk where a banknote flutters down and gets paid into the cash slot.',
  find: {
    en: ['bill fluttering into cash slot', 'banknote flutters into a slot', 'paper money slides into acceptor', 'bill drops into vending slot', 'note flutters into till'],
    zh: ['钞票飘入钱槽', '纸币飘落进收款口', '现金飞入投币口', '钞票滑入验钞机'],
  },
  events: ['pickup.coin', 'score.gain'],
  timing: 'once',
  duration: DURATION,
  center: [-0.08, 1.08],
  extent: 1.78,
  extentMax: 2.0,
  kind: 'peel',
  objects: ['slot'],
  params: {
    billSize: { default: 0.5, min: 0.36, max: 0.60, about: 'Half-width of the tumbling banknote in units.' },
    drop: { default: 1.25, min: 0.85, max: 1.6, about: 'Height above the slot from which the bill starts to flutter.' },
    flutter: { default: 0.55, min: 0.15, max: 0.95, about: 'Strength of the bill rocking, yawing and swaying in the air.' },
    glide: { default: 0.95, min: 0.58, max: 1.15, about: 'Seconds the bill spends fluttering down before the slot.' },
    slide: { default: 0.36, min: 0.22, max: 0.50, about: 'Seconds the bill takes to slide into the slot.' },
    slotWidth: { default: 0.66, min: 0.62, max: 0.84, about: 'Half-width of the machine slot mouth.' },
    sparkle: { default: 14, min: 5, max: 28, about: 'Sparkles flung from the slot as the bill is swallowed.' },
    dust: { default: 10, min: 3, max: 20, about: 'Dust motes shaken loose by the fluttering bill.' },
  },
  variants: {
    express: {
      about: 'A small crisp bill drops in a quick flick and snaps into a wide slot with a burst of sparkles.',
      speed: 1.25, scale: 0.9,
      params: { billSize: 0.43, drop: 0.95, flutter: 0.28, glide: 0.68, slide: 0.26, slotWidth: 0.74, sparkle: 24, dust: 6 },
    },
    jackpot: {
      about: 'A large gold-trimmed note tumbles through a high lazy flutter before a wide slot swallows it in a shower of light.',
      colors: ['#ffc24a', '#5b2a14', '#fff0b0', '#fffbe8'],
      params: { billSize: 0.59, drop: 1.55, flutter: 0.92, glide: 1.12, slide: 0.46, slotWidth: 0.8, sparkle: 28, dust: 18 },
    },
    mint: {
      about: 'A cool mint-green note drifts slowly down a gentle flutter into a narrow slot with only a few quiet glints.',
      colors: ['#63e0b2', '#154d52', '#c8ffe8', '#f2fff8'],
      speed: 0.85,
      params: { billSize: 0.52, drop: 1.15, flutter: 0.22, glide: 1.1, slide: 0.46, slotWidth: 0.63, sparkle: 6, dust: 16 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
