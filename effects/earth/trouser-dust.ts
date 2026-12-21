import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { dustCarrier } from '../../shapes/dust-carrier.ts';

// The trousers hang upright in space, turned about a third of the way toward the viewer's right and leaning
// back a touch. The two legs are separate upright cards folded along the crotch seam: the left hem swings
// forward and the right hem back, so the hems sit on separate depth lanes. Each cuff sheds its powder from
// its own place in space and the grains fan forward and back through depth as they fall.
const CARD_YAW = 0.58;
const CARD_PITCH = 0.1;
const FOLD = 0.3;
const CARD_Z = 0.04;

/** Upright card normal for a yaw and lean, in effect axes: right, up, toward the viewer. */
function normal(yaw: number, pitch = CARD_PITCH): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

/** Where point (x, y) of an upright card centred on the seam (0, 0, cz) sits in space. */
function onCard(yaw: number, cz: number, x: number, y: number, pitch = CARD_PITCH): Vec3 {
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  return [x * cy - y * sp * sy, y * cp, cz - x * sy - y * sp * cy];
}

export default defineEffect({
  id: 'earth.trouser-dust',
  title: 'Pale dust falling from trousers',
  category: 'earth',
  use: 'Place at the centre of a pair of trousers as a quick shake spills powder from both cuffs.',
  find: {
    en: ['pale dust falling from trouser', 'powder shaken from pants', 'dusty trouser cuffs', 'chalk sifting out of pant legs'],
    zh: ['裤脚落下浅色灰尘', '抖落裤腿上的粉尘', '裤边掉粉'],
  },
  events: ['land', 'footstep'],
  timing: 'once',
  duration: 1.5,
  center: [0, -0.67],
  extent: 1.64,
  extentMax: 2.25,
  kind: 'grains',
  objects: ['source'],
  params: {
    count: { default: 62, min: 28, max: 100, about: 'Number of pale grains loosened in the shake.' },
    grain: { default: 0.053, min: 0.035, max: 0.082, about: 'Radius of a typical dust grain.' },
    scatter: { default: 0.73, min: 0.28, max: 1.24, about: 'Sideways speed of the loosest powder.' },
    weight: { default: 4.2, min: 2.6, max: 5.2, about: 'Acceleration of the falling grit.' },
    release: { default: 0.43, min: 0.2, max: 0.59, about: 'Seconds for the hems to shake free of dust.' },
    cloud: { default: 0.14, min: 0.085, max: 0.22, about: 'Width of the crumbling puffs under the hems.' },
    width: { default: 0.81, min: 0.62, max: 1.02, about: 'Size of the source and spacing of the streams.' },
    claws: { default: 0, min: 0, max: 1, about: 'Choose turned-up cuffs at 0 or hooked claws at 1.' },
  },
  variants: {
    claws: { about: 'Three curled talons shed fine pale dust after a dig.', params: { claws: 1, scatter: 0.46, count: 78 }, colors: ['#977c65', '#463849', '#ddc097', '#fff4db'] },
    desert: { about: 'Wide cuffs scatter a heavy shower of ochre sand.', colors: ['#bc6b35', '#643945', '#e9a64d', '#ffe5b6'], params: { width: 1, weight: 5, scatter: 1.2, grain: 0.076, release: 0.26 } },
    flour: { about: 'A slow floury spill hangs in soft clumps below a baker’s trousers.', colors: ['#7e98b5', '#41425a', '#c4dbde', '#fffdec'], speed: 0.78, params: { cloud: 0.21, weight: 2.7, count: 38, release: 0.58 } },
    tins: { about: 'Three rims shake loose pale grey dust in a slow fall, with no trouser legs drawn.', colors: ['#a9a596', '#57534c', '#e2dcc8', '#fffbee'], params: { claws: 1, width: 0.86, count: 90, grain: 0.05, scatter: 0.66, weight: 3.2, cloud: 0.15, release: 0.5 }, parts: { source: { off: true }, crumbs: { off: true } } },
  },
  build(fx) {
    const { width, count, grain, scatter, weight, cloud, release, claws } = fx.p;
    const toes = claws >= 0.5;
    const outlets = toes ? [-0.55, -0.08, 0.4] : [-0.42, 0.42];
    const flat = fx.look.solid > 0;
    const amount = fx.intensity / outlets.length;
    const shake = keys([0, 0], [0.15, 0.096], [0.37, -0.09], [0.64, 0.053], [1, 0]);
    const hold = release + 0.48;
    const kick = (u: number) => shake(Math.min(1, u * hold / release));
    // Pair of legs (trousers) or one paw: each leg card splits the drawing along the crotch seam.
    const legs = toes
      ? [{ yaw: CARD_YAW, half: 0 }]
      : [{ yaw: CARD_YAW + FOLD, half: -1 }, { yaw: CARD_YAW - FOLD, half: 1 }];
    for (const leg of legs) {
      fx.shape(dustCarrier, {
        name: 'source', dur: hold, size: width, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        alpha: keys([0, 0.78], [0.08, 1], [release / hold, 1], [1, 0]),
        pos: u => [0, 0, CARD_Z + 0.6 * kick(u)],
        facing: normal(leg.yaw),
        p: { claws, flick: kick, half: leg.half },
      });
    }
    for (const outlet of outlets) {
      const x = outlet * width;
      const y = width * (toes ? (Math.abs(outlet) < 0.1 ? -0.76 : -0.64) : -0.84);
      const span = width * (toes ? 0.06 : 0.19);
      const from = { shape: 'line' as const, from: [x - span, y] as [number, number], to: [x + span, y] as [number, number] };
      // The cuff's own place on its leg's card: the two hems then fall on separate depth lanes.
      const yaw = toes ? CARD_YAW : x < 0 ? CARD_YAW + FOLD : CARD_YAW - FOLD;
      const cuff = onCard(yaw, CARD_Z, x, y);
      fx.sprites({
        name: 'powder', sprite: 'puff', from, count: 15 * amount, emit: release, life: [0.38, 0.71],
        speed: [0.12 * scatter, scatter], gravity: weight * 0.68, size: [cloud * 0.5, cloud],
        sizeOver: keys([0, 0.23], [0.35, 1], [0.65, 1.24], [1, 0]), alpha: flat ? 0.5 : 0.66,
        color: ['core', 'accent', 'accent'], glow: 0,
        flight: { from3d: { shape: 'sphere', at: cuff, r: span * 1.3 }, dragZ: 1.25, flowZ: 0.22 * scatter },
        depthOffset: p => (p.r[0] - 0.5) * 0.5 * p.u,
      });
      fx.sprites({
        name: 'grains', sprite: 'mote', from, count: count * amount, emit: release, life: [0.53, 0.86],
        speed: [0.08, scatter], gravity: weight, size: [grain * 0.65, grain * (flat ? 1.28 : 1.72)],
        sizeOver: keys([0, 0.5], [0.16, 1], [0.61, 0.9], [1, 0]), color: ['core', 'core', 'accent'], glow: 0,
        flight: { from3d: { shape: 'sphere', at: cuff, r: span * 1.35 }, dragZ: 0.35, flowZ: 0.14 * scatter },
        depthOffset: p => (p.r[0] - 0.5) * 0.42 * p.u,
      });
      fx.sprites({
        name: 'crumbs', sprite: 'shard', from, count: 12 * amount, emit: release * 0.72, life: [0.48, 0.75],
        speed: [0.22, scatter * 1.12], gravity: weight * 1.24, size: [grain, grain * 1.55],
        sizeOver: keys([0, 0.83], [0.37, 1], [1, 0]), color: ['accent', 'core', 'primary'], glow: 0,
        flight: { from3d: { shape: 'sphere', at: cuff, r: span * 1.0 }, dragZ: 0.7, flowZ: 0.14 * scatter },
        depthOffset: p => (p.r[0] - 0.5) * 0.44 * p.u,
      });
    }
    fx.sound('whoosh', { volume: 0.2 });
  },
});
