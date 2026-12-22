import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { castShadows, cropField, moonDisc, moonlitSheen, wheatRow } from '../../shapes/moonlit-crop-shrink.ts';

type Control = 'reach' | 'shrink' | 'height' | 'plants' | 'sway' | 'sheen' | 'moonSize' | 'climb' | 'motes';

/** Ground rows, back to front: ground y is world -z, and the third axis of a ground layer is height. */
const ROW_Y = [0, -0.42, -0.84] as const;
/** World height of each row's top at height 1; every row reaches roughly the same height above the soil. */
const ROW_TOP = [1.25, 1.36, 1.47] as const;
/** Half width of every crop card. */
const ROW_W = 1.15;
/** Direction of the cast shadows on the soil, pointing away from the moon. */
const SHADOW_ANGLE = -0.34;
/** Ground quadrilateral holding the shadows (effect units at scale 1). */
const QUAD = { cx: 1.115, cy: -0.95, hw: 2.25, hh: 1.15 } as const;
/** Soil bed quadrilateral, matching the moonlight sheen quad so both shaders share the furrow pattern. */
const FIELD = { cx: 0.95, cy: -0.585, hw: 2.75, hh: 1.72 } as const;
/** Moon position in view space (z behind the field) and half-size of its quad. */
const MOON = { x: -1.05, y: 1.35, z: -1.6, half: 1.0 } as const;

function build(fx: Fx<Control>) {
  const { reach, shrink, height, plants, sway, sheen, moonSize, climb, motes } = fx.p as Record<Control, number>;
  const calm = fx.reduced === true;
  const kS = Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0.5, 9.5);
  const plantN = Math.max(1, Math.round(plants));
  const swayK = sway * (calm ? 0.35 : 1);
  const climbK = climb * (calm ? 0.6 : 1);

  // Growth and shrink envelopes keep every layer at zero at the first and last moment of the play.
  const grow = (u: number) => ease.smooth(clamp01(u / 0.085)) * ease.smooth(clamp01((0.985 - u) / 0.08));
  const fieldK = (u: number) => ease.smooth(clamp01(u / 0.1)) * ease.smooth(clamp01((0.975 - u) / 0.085));
  const sheenEnv = (u: number) => ease.smooth(clamp01((u - 0.03) / 0.14)) * ease.smooth(clamp01((0.96 - u) / 0.08));
  const sheenShow = (u: number) => sheenEnv(u) * sheen;
  const moonEnv = (u: number) => ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((0.96 - u) / 0.09));
  const moonRise = (u: number) => climbK * ease.smooth(clamp01((u - 0.02) / 0.9));
  const progress = (u: number) => ease.smooth(clamp01((u - 0.04) / 0.88));
  const shadowIn = (u: number) => ease.smooth(clamp01(u / 0.055));
  const outFade = (u: number) => ease.smooth(clamp01((0.94 - u) / 0.07));
  const shadowAlpha = (u: number) => shadowIn(u) * ease.smooth(clamp01((0.96 - u) / 0.05));
  const shadowLen = (u: number) => reach * shadowIn(u) * (1 - shrink * progress(u)) * outFade(u);

  // Soil bed and the pale moonlit sheen across its furrows, both lying on the floor.
  const fieldPos = [FIELD.cx * kS, FIELD.cy * kS, 0] as const;
  fx.shape(cropField, {
    name: 'field', space: 'ground', pos: fieldPos,
    size: [(u: number) => FIELD.hw * kS * fieldK(u), (u: number) => FIELD.hh * kS * fieldK(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: 1,
    p: { rows: 7, seed, sheen },
  });
  fx.shape(moonlitSheen, {
    name: 'moonlight', space: 'ground', pos: [FIELD.cx * kS, FIELD.cy * kS, 0.02 * kS],
    size: [FIELD.hw * kS, FIELD.hh * kS],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.25, alpha: sheenEnv,
    p: { rows: 7, seed, show: sheenShow },
  });

  // Cast shadows on the soil: each plant's stem, leaves and ear projected along the moon's ray. They pull back
  // toward the roots as the moon climbs.
  fx.shape(castShadows, {
    name: 'shadows', space: 'ground', pos: [QUAD.cx * kS, QUAD.cy * kS, 0.045 * kS],
    size: [QUAD.hw * kS, QUAD.hh * kS],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, alpha: shadowAlpha,
    p: {
      len: (u) => shadowLen(u) / QUAD.hh,
      angle: SHADOW_ANGLE, plants: plantN, tall: height,
      sway: swayK, phase: 0, seed,
      gy0: (ROW_Y[0] - QUAD.cy) / QUAD.hh,
      gy1: (ROW_Y[1] - QUAD.cy) / QUAD.hh,
      gy2: (ROW_Y[2] - QUAD.cy) / QUAD.hh,
      rowW: ROW_W / QUAD.hh, roff: -QUAD.cx / QUAD.hh,
    },
  });

  // Standing wheat rows: tall vertical cards, one per ground row, in front of the origin toward the viewer.
  for (let r = 0; r < ROW_Y.length; r += 1) {
    const gy = ROW_Y[r]!;
    // The card carries a small margin under the soil line so the stems are never cut by its edge.
    const fullBase = (ROW_TOP[r]! - gy) / 0.845;
    const rowSeed = seed + r * 5.3;
    const rowFull = (u: number) => fullBase * height * grow(u) * kS;
    fx.shape(wheatRow, {
      name: 'crops', facing: 'upright',
      pos: (u) => [0, gy * kS + 0.43 * rowFull(u), -gy * kS],
      size: [ROW_W * kS, (u: number) => 0.5 * rowFull(u)],
      color: 'primary', color2: 'accent', color3: 'secondary', glow: 0, alpha: 1,
      p: { plants: plantN, seed: rowSeed, sway: swayK, show: grow, phase: r * 0.23 },
    });
  }

  // The moon in the sky: a cool crescent that climbs as the shadows retract.
  fx.shape(moonDisc, {
    name: 'moon',
    pos: (u) => [MOON.x * kS, (MOON.y + moonRise(u)) * kS, MOON.z * kS],
    size: (u) => MOON.half * kS * moonEnv(u),
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.35, alpha: 1,
    p: { radius: moonSize, halo: Math.max(0.12, 0.92 - moonSize), seed },
  });

  // Dust motes drifting in the moonlight above the crop rows.
  fx.field({
    name: 'motes', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
    at: 0.12, life: [1.3, 2.4], emit: 1.35,
    from3d: { shape: 'box', w: 2.6 * kS, h: 1.35 * kS, d: 1.3 * kS, at: [0.15 * kS, 0.8 * kS, 0.15 * kS] },
    speed: [0.02, 0.16 * (calm ? 0.4 : 1)], spread: 6.283, gravity: -0.035, drag: 0.35,
    size: [0.028, 0.062], sizeOver: (u) => Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary'], alphaOver: (u) => Math.sin(Math.PI * clamp01(u * 1.05)), glow: 0.65,
  });

  fx.sound('wind', { volume: 0.1, pitch: 0.55 });
  fx.sound('sweep', { at: 0.1, volume: 0.09, pitch: 0.5 });
}

export default defineEffect({
  id: 'shadow.moonlit-crop-shrink',
  title: 'Moonlit crop shadows shrinking',
  category: 'shadow',
  kind: 'shadow',
  objects: ['field', 'crops', 'moon'],
  use: 'Place over a wheat field at night as the moon climbs and the crop shadows pull back to their roots across the soil.',
  find: {
    en: ['moonlit crop shadows shrinking', 'wheat shadows shrinking under moonlight', 'moonrise over a grain field', 'night crop shadows retracting', 'moonlight on wheat rows'],
    zh: ['月光下农作物影子缩短', '麦田影子在月光下收缩', '月出麦田', '夜里的庄稼影子', '月光下的麦行'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: 4.8,
  extent: 2.9,
  center: [0.825, 0.3],
  params: {
    reach: { default: 1.35, min: 0.95, max: 1.75, about: 'Length of the longest cast shadow per unit of crop height.' },
    shrink: { default: 0.9, min: 0.6, max: 0.98, about: 'Share of the shadow length that retracts as the moon climbs.' },
    height: { default: 1, min: 0.72, max: 1.18, about: 'Height of the wheat rows relative to the field.' },
    plants: { default: 6, min: 3, max: 8, about: 'Stalks drawn in each of the three rows.' },
    sway: { default: 0.12, min: 0.03, max: 0.24, about: 'Sideways sway of the grain tips in the night breeze.' },
    sheen: { default: 0.55, min: 0.2, max: 0.9, about: 'Strength of the moonlit sheen and dew glints on the soil.' },
    moonSize: { default: 0.36, min: 0.24, max: 0.46, about: 'Radius of the moon disc within its halo.' },
    climb: { default: 0.35, min: 0.1, max: 0.55, about: 'How far the moon climbs over the play.' },
    motes: { default: 16, min: 6, max: 34, about: 'Dust motes drifting in the moonlight.' },
  },
  variants: {
    midnight: {
      about: 'A cool silver crescent climbs slowly above tall wheat while long blue shadows pull back across the furrows.',
      colors: ['#9db4dc', '#2a3258', '#d8e6ff', '#f4f9ff'],
      speed: 0.82,
      params: { moonSize: 0.4, reach: 1.6, shrink: 0.94, climb: 0.48, sheen: 0.75 },
    },
    harvestMoon: {
      about: 'A large amber moon lights dry golden wheat, its shadows shrinking fast toward the roots.',
      colors: ['#eab869', '#573a4d', '#ffd98f', '#fff3d4'],
      speed: 0.86,
      params: { moonSize: 0.46, shrink: 0.97, reach: 1.68, climb: 0.55, sheen: 0.7, height: 1.1 },
    },
    breezy: {
      about: 'A gusty night with six thick stalks swaying in every row and many glowing motes in the air.',
      colors: ['#8acb93', '#2c4a44', '#c8f4a6', '#f4ffe9'],
      speed: 1.2,
      params: { sway: 0.24, motes: 32, plants: 8, height: 1.12, reach: 1.2, shrink: 0.82 },
    },
  },
  build,
  reduced: build,
});
