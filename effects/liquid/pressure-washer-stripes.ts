import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { washerGrime, washerWand } from '../../shapes/pressure-washer-stripes.ts';

type Params = 'stripes' | 'reach' | 'depth' | 'band' | 'count' | 'power' | 'gloss' | 'mottle';

const D = 2.4;
const LEAD = 0.1;
const HOLD = 0.62;
const TURN = 0.09;
// The rigid wand pose: its lance axis leans over the floor and points toward the contact point.
const TILT = 2.55;
const YAW = -0.2;
const LANCE = 0.88;
const TIP_X = -0.58;
const TIP_Y = -0.12;
const TIP_Z = 0.36;
const UP_X = Math.sin(TILT) * Math.cos(YAW);
const UP_Y = Math.sin(TILT) * Math.sin(YAW);
const UP_Z = Math.cos(TILT);

// Pressure washer trigger gun body and pistol grip, cut from its side outline and extruded across its width.
const GUN_SOLID = {
  kind: 'extrude' as const,
  depth: 0.15,
  bevel: 0.022,
  outline: [
    [-0.07, 0.02], [0.07, 0.02], [0.07, 0.05], [0.35, 0.09],
    [0.35, 0.23], [0.07, 0.27], [0.07, 0.42], [-0.07, 0.42],
  ] as [number, number][],
};
// Turned lance tube with a collar and a flared bell nozzle, along its local up axis from grip to tip.
const LANCE_SOLID = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, 0.28], [0.055, 0.3], [0.058, 0.42], [0.032, 0.45], [0.032, 0.7],
    [0.048, 0.73], [0.062, 0.79], [0.045, 0.84], [0.024, 0.87], [0, 0.88],
  ] as [number, number][],
};

/** Builds the pressure washer pass: grime and wet stripes on the floor, a directed jet, flung drops and a leaning wand. */
function make(fx: Fx<Params>): void {
  const { stripes, reach, depth, band, count, power, gloss, mottle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calmK = fx.reduced ? 0.5 : 1;
  const n = Math.max(2, Math.round(stripes));
  const Xp = reach * 0.94;
  const Yp = depth * 0.84;
  const pitch = (2 * Yp) / n;
  const rowY = (r: number): number => Yp - (r + 0.5) * pitch;
  const rowDir = (r: number): number => (r % 2 === 0 ? 1 : -1);
  const startX = (r: number): number => -rowDir(r) * Xp;
  const endX = (r: number): number => rowDir(r) * Xp;
  const cutStart = LEAD;
  const cutEnd = D - HOLD;
  const sweep = Math.max(0.06, (cutEnd - cutStart - (n - 1) * TURN) / n);

  type State = { cx: number; cy: number; row: number; front: number; hit: number };
  // The serpentine path of the spray contact: each row swept across in alternation, turning along the far edge.
  const stateAt = (t: number): State => {
    if (t <= cutStart) return { cx: startX(0), cy: rowY(0), row: 0, front: startX(0), hit: 0 };
    if (t >= cutEnd) {
      const last = n - 1;
      return { cx: endX(last), cy: rowY(last), row: last, front: endX(last), hit: 0 };
    }
    let r = 0;
    while (r < n - 1 && t >= cutStart + r * (sweep + TURN) + sweep + TURN) r += 1;
    const t0 = cutStart + r * (sweep + TURN);
    if (t <= t0 + sweep) {
      const p = clamp01((t - t0) / sweep);
      const x = lerp(startX(r), endX(r), p);
      return { cx: x, cy: rowY(r), row: r, front: x, hit: 1 };
    }
    const q = ease.smooth(clamp01((t - t0 - sweep) / TURN));
    const xEnd = endX(r);
    if (r >= n - 1) return { cx: xEnd, cy: rowY(r), row: r, front: xEnd, hit: 0 };
    return { cx: xEnd, cy: lerp(rowY(r), rowY(r + 1), q), row: r + 1, front: xEnd, hit: 0.45 };
  };

  const playSeed = fx.rand.range(1, 17);

  // 1. The grimy patch on the floor: dirt is cut into clean wet stripes row by row, with foam at the contact.
  fx.shape(washerGrime, {
    name: 'grime', space: 'ground', dur: D,
    size: [reach * k, depth * k],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.028, 1], [0.8, 1], [0.94, 0], [1, 0]), glow: 0.12,
    p: {
      lanes: n,
      row: (u: number) => stateAt(u * D).row,
      front: (u: number) => stateAt(u * D).front * k,
      cx: (u: number) => stateAt(u * D).cx * k,
      cy: (u: number) => stateAt(u * D).cy * k,
      hit: (u: number) => stateAt(u * D).hit,
      band, gloss, mottle, seed: playSeed,
    },
  });

  // 2. Wet sparkles glinting across the freshly cleaned stripes during the hold, then drying out.
  const glintSize = (0.032 + 0.028 * gloss) * k;
  fx.field({
    name: 'glints', space: 'ground', sprite: 'flare', at: cutEnd,
    count: Math.max(2, Math.round(14 * k * calmK)), emit: 0.08, life: [0.3, 0.45],
    from3d: { shape: 'box', w: 2 * Xp * k, h: 2 * Yp * k, d: 0.03 * k, at: [0, 0, 0.06 * k] },
    tilt: 0.8, speed: [0.06 * k, 0.36 * k], gravityZ: -1.1, drag: 1.4,
    size: [glintSize * 0.8, glintSize * 1.35], rot: [0, 6.2831853],
    sizeOver: keys([0, 0.2], [0.28, 1], [0.7, 0.78], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 0.9 + 0.1 * gloss], [0.68, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // 3. The directed jet in space: a widening fan from the raised nozzle tip down to the contact point on the floor.
  const baseW = (0.15 + 0.19 * power) * k;
  const jetOn = (u: number): number => {
    const t = u * D;
    if (t <= cutStart || t >= cutEnd) return 0;
    const st = stateAt(t);
    const rampIn = clamp01((t - cutStart) / 0.05);
    const rampOut = clamp01((cutEnd - t) / 0.07);
    return rampIn * rampOut * (st.hit > 0.5 ? 1 : 0.5);
  };
  const jetLive = (u: number): number => {
    const t = u * D;
    return t > cutStart && t < cutEnd ? 1 : 0;
  };
  fx.ribbon({
    name: 'jet', space: 'ground', dur: D, alpha: jetLive,
    path: (s: number, u: number): [number, number, number] => {
      const st = stateAt(u * D);
      const cx = st.cx * k;
      const cy = st.cy * k;
      const tx = (st.cx + TIP_X) * k;
      const ty = (st.cy + TIP_Y) * k;
      const tz = TIP_Z * k;
      return [
        lerp(tx, cx, s),
        lerp(ty, cy, s),
        lerp(tz, 0.02 * k, s) + 0.035 * k * Math.sin(Math.PI * s),
      ];
    },
    width: (u: number) => baseW * jetOn(u),
    taper: (s: number) => 0.14 + 0.86 * Math.pow(s, 1.45),
    color: ['primary', 'core', 'accent'], glow: 0.65, segments: 14,
  });

  // 4. Water droplets flung off every pass, arching up from the contact line and splashing back down.
  const nDrop = Math.max(1, Math.round(count * k * calmK));
  const laneW = Math.max(0.06, Math.min(pitch * band, pitch * 0.8)) * k;
  const dropSpeed = k * (0.6 + 0.5 * power);
  for (let r = 0; r < n; r++) {
    const t0 = cutStart + r * (sweep + TURN);
    const azimuth = rowDir(r) > 0 ? 0.22 : Math.PI - 0.22;
    fx.field({
      name: 'drops', space: 'ground', sprite: 'mote', at: t0, count: nDrop, emit: sweep,
      life: [0.24, 0.46],
      from3d: { shape: 'box', w: 2 * Xp * k, h: laneW, d: 0.03 * k, at: [0, rowY(r) * k, 0.05 * k] },
      dir: azimuth, spread: 2.6, tilt: 1.15,
      speed: [0.8 * dropSpeed, 2.4 * dropSpeed],
      gravityZ: -7.5, drag: 0.8,
      size: [0.042 * k, 0.085 * k], aspect: [1, 1.5], rot: [0, 6.2831853],
      sizeOver: keys([0, 0.14], [0.15, 1], [0.68, 0.88], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.65,
    });
  }

  // 5. The pressure washer wand in space: a rigid solid gun and lance leaning down over the floor beside the jet.
  const tipBase = (u: number): [number, number, number] => {
    const st = stateAt(u * D);
    return [st.cx + TIP_X, st.cy + TIP_Y, TIP_Z];
  };
  const gripPos = (u: number): [number, number, number] => {
    const tp = tipBase(u);
    return [(tp[0] - LANCE * UP_X) * k, (tp[1] - LANCE * UP_Y) * k, (tp[2] - LANCE * UP_Z) * k];
  };
  const wandAlpha = keys([0, 0], [0.022, 1], [0.78, 1], [0.92, 0], [1, 0]);
  const wandFallback = {
    shape: washerWand,
    spec: {
      name: 'wand', space: 'ground' as const,
      pos: (u: number): [number, number] => {
        const tp = tipBase(u);
        return [(tp[0] - 0.5 * LANCE * UP_X) * k, (tp[1] - 0.5 * LANCE * UP_Y) * k];
      },
      rot: YAW, size: [0.42 * k, 0.16 * k] as [number, number],
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      alpha: wandAlpha, p: { seed: playSeed },
    },
  };
  fx.mesh({
    name: 'wand', geometry: GUN_SOLID, size: k, pos: gripPos, rot: YAW, tilt: TILT, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.16,
    alpha: wandAlpha, fallback: wandFallback,
  });
  fx.mesh({
    name: 'wand', geometry: LANCE_SOLID, size: k, pos: gripPos, rot: YAW, tilt: TILT, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.65, emissive: 0.22,
    alpha: wandAlpha, fallback: wandFallback,
  });

  fx.sound('water', { at: cutStart, volume: 0.52, pitch: 1.06 });
  fx.sound('hiss', { at: cutStart + 0.02, volume: 0.3, pitch: 1.1 });
}

export default defineEffect({
  id: 'liquid.pressure-washer-stripes',
  title: 'Pressure washer stripes',
  category: 'liquid',
  use: 'Place on a grimy floor tile or deck when a directed pressure washer jet sweeps successive clean wet stripes through the dirt.',
  find: {
    en: ['pressure washer clearing wet stripes', 'pressure washer cutting clean stripes in grime', 'jet wash wet stripes', 'high pressure spray washing dirty floor', 'power washer stripes'],
    zh: ['高压水枪冲出干净湿条纹', '高压清洗机冲洗污渍条纹', '水枪冲洗脏地面', '高压水柱清除污垢'],
  },
  events: ['water.splash', 'hit.light'],
  timing: 'once', duration: D,
  center: [-0.4, 0.05], extent: 2.35, extentMax: 2.65,
  kind: 'spray', objects: ['wand'], elemental: true,
  params: {
    stripes: { default: 4, min: 2, max: 6, about: 'Number of clean wet stripes cut into the grime.' },
    reach: { default: 1.45, min: 1.05, max: 1.85, about: 'Half-length of the washed patch and its stripes.' },
    depth: { default: 0.95, min: 0.65, max: 1.25, about: 'Half-height of the washed patch on the floor.' },
    band: { default: 0.66, min: 0.42, max: 0.86, about: 'Share of each stripe lane that the jet cleans clean.' },
    count: { default: 14, min: 4, max: 28, about: 'Water droplets flung off the jet on each pass.' },
    power: { default: 1, min: 0.6, max: 1.5, about: 'Force of the jet: width of the spray fan and speed of the flung drops.' },
    gloss: { default: 0.75, min: 0.25, max: 1, about: 'Wetness of the clean stripes: sheen, foam and sparkle.' },
    mottle: { default: 0.7, min: 0.15, max: 1.1, about: 'How heavily mottled and dirty the grime looks.' },
  },
  variants: {
    gentle: {
      about: 'A soft low-pressure pass cuts two broad, slow wet stripes with a light spray.',
      speed: 0.85,
      params: { stripes: 2, band: 0.82, power: 0.68, count: 6, gloss: 0.55, mottle: 0.5 },
    },
    heavy: {
      about: 'A hard industrial blast cuts five narrow stripes with a thick flying spray.',
      speed: 1.12,
      params: { stripes: 5, band: 0.52, power: 1.45, count: 24, mottle: 1, gloss: 0.85 },
    },
    compact: {
      about: 'A small quick nozzle cuts three short stripes on a tidy little patch.',
      scale: 0.72,
      params: { stripes: 3, reach: 1.1, depth: 0.74, band: 0.7, count: 10, power: 0.9 },
    },
    spotless: {
      about: 'Bright glossy stripes wash nearly all the grime away with plenty of sparkle.',
      params: { stripes: 4, band: 0.86, gloss: 1, mottle: 0.15, count: 16 },
    },
  },
  build(fx) { make(fx); },
});
