import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shingledRoof, roofGlaze } from '../../shapes/pellet-glaze-roof.ts';

type Param = 'pelletCount' | 'pelletSize' | 'fallSpeed' | 'drift' | 'span' | 'rows' | 'freezeTime' | 'gloss' | 'beads' | 'chips' | 'mist';

/** Whole play in seconds: shower, freeze front, a held glossy sheet, then thaw and roof shrink. */
const DURATION = 3.1;
/** Height of the falling sheet of pellets and the depth of its box volume. */
const SKY = 2.25;
const BOX_H = 0.16;
/** Height at which a pellet has landed on the roof. */
const LAND_Y = 0.06;
/** Default seconds a pellet is in the air at fallSpeed 1. */
const LIFE = 0.72;
/** Seconds after the glaze layer starts before it begins to thaw, and how long the thaw takes. */
const MELT_AT = DURATION - 0.48;
const MELT_SPAN = 0.42;

/**
 * Ice pellets showering on a roof. Pellets fall in a 3D sheet above the tiles, skitter off the surface as small
 * chips, and a slick ice glaze creeps down the slopes from the ridge, trapping beads and catching the light.
 * `calm` is the reduced-motion cut: a slower, thinner shower and lighter skittering.
 */
function glazing(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const soft = fx.look.edge > 0.2;
  const halfW = p.span * 0.5;
  const halfH = halfW * 0.78;
  const seedShift = fx.rand.range(0, 1);

  // ---- 1. The roof itself (object): slate courses under the ice.
  fx.shape(shingledRoof, {
    name: 'roof', space: 'ground', pos: [0, 0], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: keys([0, 1], [0.94, 1], [0.975, 0]),
    p: {
      rows: Math.round(p.rows),
      reveal: keys([0, -0.04], [0.055, 1], [0.905, 1], [0.975, -0.04]),
      s: seedShift,
    },
  });

  // ---- 2. The slick glaze spreading down the slopes from the ridge.
  const glazeAt = 0.14;
  const glazeDur = DURATION - glazeAt;
  const front = (u: number): number => {
    const t = glazeAt + u * glazeDur;
    return 1.46 * ease.out(clamp01((t - glazeAt) / p.freezeTime));
  };
  const melt = (u: number): number => clamp01((glazeAt + u * glazeDur - MELT_AT) / MELT_SPAN);
  fx.shape(roofGlaze, {
    name: 'glaze', space: 'ground', at: glazeAt, dur: glazeDur, pos: [0, 0], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.1 : 0.02,
    alpha: keys([0, 1], [0.94, 1], [0.975, 0]),
    p: { rows: Math.round(p.rows), front, melt, gloss: p.gloss, beads: p.beads, s: seedShift },
  });

  // ---- 3. Falling pellets: a shower of 3D pockets spread across the roof volume, all pulled down by real gravity.
  // In the flat projection each pocket keeps its planar box; in three dimensions the pockets are spheres over the tiles.
  const fs = p.fallSpeed * (calm ? 0.66 : 1);
  const life = LIFE / fs;
  const emit = Math.max(0.6, 2.15 - life);
  const g = 2 * 2.61 / (life * life);
  const landShift = p.drift * (SKY - LAND_Y);
  const spawnX = -landShift;
  const spawnW = p.span * 0.82;
  const total = Math.max(1, Math.round(p.pelletCount * fx.intensity));
  const cols = 4;
  const rowsZ = 2;
  const emitters = cols * rowsZ;
  const ew = spawnW / (cols * 0.8);
  const ez = halfW * 0.28;
  const s3 = halfW * 0.27;
  for (let ix = 0; ix < cols; ix++) {
    for (let iz = 0; iz < rowsZ; iz++) {
      const ex = spawnX + ((ix + 0.5) / cols - 0.5) * spawnW;
      const ezz = ((iz + 0.5) / rowsZ - 0.5) * 2 * ez + fx.rand.range(-0.08, 0.08);
      const exj = ex + fx.rand.range(-0.06, 0.06);
      fx.sprites({
        name: 'pellets', sprite: 'shard',
        count: Math.max(1, Math.round(total / emitters)), emit, life,
        from: { shape: 'box', at: [exj, SKY], w: ew, h: BOX_H },
        flight: { from3d: { shape: 'sphere', at: [exj, SKY, ezz], r: s3 }, tilt: 0.1, dragZ: 0.5 },
        gravity: [g * p.drift, -g],
        size: [p.pelletSize * 0.72, p.pelletSize * 1.18],
        sizeOver: keys([0, 0.8], [0.08, 1], [0.86, 0.96], [1, 0.55]),
        aspect: [0.85, 1.25], rot: [0, TAU], spin: [-3, 3],
        color: ['core', 'primary', 'accent'],
        alpha: soft ? 0.95 : 1,
        alphaOver: keys([0, 0], [0.06, 1], [0.86, 1], [0.97, 0]),
        glow: soft ? 0.55 : 0.12,
        each(q) {
          q.alpha *= clamp01((q.y - 0.03) / 0.22);
        },
      });
    }
  }

  // ---- 4. Small ice chips kicked off the roof at impact, hopping and tumbling over the tiles.
  const chipBase = p.chips * fx.intensity * (calm ? 0.5 : 1);
  const chipSize = 0.075 * Math.sqrt(fx.intensity);
  const batches = 4;
  for (let b = 0; b < batches; b++) {
    fx.mesh({
      name: 'chips', geometry: 'shards', at: 0.14 + b * 0.5, dur: 0.4,
      count: Math.max(1, Math.round(chipBase / batches)),
      pos: [0, 0, 0.05], radius: halfW * 0.72,
      size: (u) => chipSize * (0.8 + 0.2 * ease.outCubic(clamp01(u / 0.06))) * (1 - ease.smooth(clamp01((u - 0.52) / 0.42))),
      speed: 0.3, lift: 1.25, gravity: 9.6, drag: 0.15, spin: calm ? 4 : 9,
      variation: 0.38,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.18,
      fallback: 'none',
    });
  }

  // ---- 5. Cold vapour lifting off the frozen slope in soft pockets across the roof.
  const pockets = 6;
  const mistRate = (soft ? 18 : 2.5) * p.mist * fx.intensity * (calm ? 0.5 : 1);
  for (let j = 0; j < pockets; j++) {
    const x = ((j + 0.5) / pockets - 0.5) * p.span * 0.72 + fx.rand.range(-0.07, 0.07);
    const z = fx.rand.range(-0.55, 0.55) * halfW * 0.6;
    const r = halfW * 0.16;
    fx.sprites({
      name: 'mist', sprite: 'puff', material: 'steam',
      at: 0.12 + fx.rand.range(0, 0.16), dur: 1.3, rate: mistRate / pockets,
      life: soft ? [0.7, 1.15] : [0.5, 0.85],
      from: { shape: 'disc', at: [x, 0.14], r },
      flight: { from3d: { shape: 'sphere', at: [x, 0.14, z], r }, tilt: 0.12 },
      speed: [0.05, 0.22], gravity: -0.16, drag: 1.4,
      size: soft ? [0.12, 0.22] : [0.05, 0.09],
      sizeOver: ramp(0.6, 1.5, ease.outCubic),
      alpha: soft ? 0.34 : 0.8,
      alphaOver: fade(0.06, 0.42),
      color: ['primary', 'accent'],
      glow: 0.12,
    });
  }

  fx.sound('rain', { volume: 0.34 });
  fx.sound('hiss', { at: 0.12, volume: 0.16, pitch: 1.3 });
  fx.sound('sparkle', { at: Math.min(glazeAt + p.freezeTime * 0.9, DURATION - 0.7), volume: 0.26, pitch: 1.35 });
}

export default defineEffect({
  id: 'ice.pellet-glazed-roof',
  title: 'Ice pellets glazing a rooftop',
  category: 'ice',
  use: 'Place on a rooftop when a freezing shower of ice pellets should pelt the tiles and freeze into a slick ice glaze over them.',
  find: {
    en: ['ice pellets glazing rooftop', 'freezing rain on a roof', 'sleet on roof tiles', 'ice glaze roof', 'hail glazing roof', 'roof icing over'],
    zh: ['冰粒覆盖屋顶', '冻雨落在屋顶', '屋顶结冰', '冰雹打在瓦上结冰', '屋面结冰'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: DURATION, elemental: true,
  extent: 1.75, extentMax: 2.1, center: [-0.09, 0.78],
  kind: 'drops', objects: ['roof'],
  params: {
    pelletCount: { default: 420, min: 180, max: 720, about: 'How many ice pellets are in the shower.' },
    pelletSize: { default: 0.075, min: 0.05, max: 0.105, about: 'Half-width of a typical ice pellet in units.' },
    fallSpeed: { default: 1, min: 0.72, max: 1.4, about: 'How fast the pellets fall onto the roof.' },
    drift: { default: 0.12, min: -0.22, max: 0.22, about: 'Sideways lean of the shower; negative leans the other way.' },
    span: { default: 3.1, min: 2.4, max: 3.8, about: 'Width of the roof in units.' },
    rows: { default: 6, min: 4, max: 8, about: 'Number of tile rows from ridge to eave.' },
    freezeTime: { default: 1.15, min: 0.7, max: 1.6, about: 'Seconds the glaze takes to run from ridge to eave.' },
    gloss: { default: 1, min: 0.35, max: 1.8, about: 'Strength of the glossy streaks and glints on the ice.' },
    beads: { default: 1, min: 0, max: 1.6, about: 'Frozen pellets trapped in the glaze; 0 for none.' },
    chips: { default: 24, min: 8, max: 40, about: 'How many ice chips skitter off the roof.' },
    mist: { default: 1, min: 0.3, max: 1.8, about: 'Amount of cold vapour lifting off the ice.' },
  },
  variants: {
    blackIce: {
      about: 'A cold steel-blue mirror sheet freezes quickly under a dense shower with only a breath of mist.',
      colors: ['#9dc6e4', '#060b14', '#9fe8ff', '#ffffff'], glow: 0.4,
      params: { pelletCount: 540, freezeTime: 0.78, gloss: 1.7, beads: 0.5, chips: 14, mist: 0.45 },
    },
    sleet: {
      about: 'Fine, fast sleet falls thickly and leaves a thin quick glaze.',
      params: { pelletSize: 0.05, pelletCount: 700, fallSpeed: 1.35, freezeTime: 0.75, chips: 32, beads: 1.3, mist: 0.6, gloss: 0.9 },
    },
    heavyFreeze: {
      about: 'Big pelts fall slowly on a broad roof that freezes into a deep glossy coat packed with beads.',
      params: { pelletSize: 0.095, pelletCount: 560, fallSpeed: 0.8, span: 3.6, rows: 8, freezeTime: 1.5, gloss: 0.8, beads: 1.6, chips: 16, mist: 1.5 },
    },
    violetFrost: {
      about: 'Violet freezing rain leans across a narrow roof and sets to a bright reflective sheet.',
      colors: ['#f0e6ff', '#3b2a7a', '#ff9df0', '#ffffff'], glow: 1,
      params: { drift: 0.22, span: 2.6, rows: 4, pelletCount: 480, freezeTime: 1.3, gloss: 1.5, chips: 12 },
    },
    micro: {
      about: 'A small roof patch that ices over quickly for a prop or a narrow ledge.',
      scale: 0.55,
      params: { span: 2.4, rows: 4, pelletCount: 300, chips: 10, freezeTime: 0.9, beads: 0.6 },
    },
  },
  build(fx) {
    glazing(fx, false);
  },
  reduced(fx) {
    glazing(fx, true);
  },
});
