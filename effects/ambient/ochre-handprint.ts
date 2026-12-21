import { defineEffect, ease, keys } from '../../core/index.ts';
import { ochrePrint } from '../../shapes/ochre-print.ts';

export default defineEffect({
  id: 'ambient.ochre-handprint',
  title: 'Ochre handprint on cloth',
  category: 'ambient',
  use: 'Place at the centre of a fabric clue as a palm leaves a broken mineral pigment print on the weave.',
  find: {
    en: ['textured ochre handprint on cloth', 'painted palm print', 'hand stamp on linen', 'pigment stain on fabric'],
    zh: ['布上的赭石手印', '掌印显现', '亚麻布手掌印', '织物颜料印记'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2, extent: 1.85, extentMax: 2.35,
  kind: 'trace', objects: ['cloth', 'selvedge'],
  params: {
    radius: { default: 1.65, min: 1.15, max: 2.1, about: 'Half size of the cloth and its print.' },
    reach: { default: 0.98, min: 0.68, max: 1.06, about: 'Size of the hand relative to the fabric.' },
    spread: { default: 1, min: 0.52, max: 1.35, about: 'Fan of the thumb and fingers.' },
    pressure: { default: 0.6, min: 0.12, max: 1, about: 'How fully the pigment fills the weave.' },
    grain: { default: 36, min: 18, max: 54, about: 'Thread count across half the swatch.' },
    transfer: { default: 0.27, min: 0.12, max: 0.65, about: 'Seconds from heel contact to the last fingertip.' },
    count: { default: 32, min: 10, max: 76, about: 'Number of loose pigment grains kicked up at contact.' },
  },
  variants: {
    dryBrush: { about: 'A smaller broken print on coarse cloth with a spray of dry powder.', params: { grain: 19, pressure: 0.15, count: 65, reach: 0.78 } },
    indigo: { about: 'A slow, saturated blue dye impression with the fingers close together.', colors: ['#314c90', '#162d56', '#8cade1', '#ffedd7'], params: { spread: 0.53, pressure: 1, transfer: 0.56 } },
    bareStamp: { about: 'Press a wide hand directly onto the surface already in the scene.', objects: false, params: { spread: 1.32, transfer: 0.15 } },
  },
  build(fx) {
    const { radius, reach, spread, pressure, grain, transfer, count } = fx.p as Record<'radius' | 'reach' | 'spread' | 'pressure' | 'grain' | 'transfer' | 'count', number>;
    const phase = fx.rand.angle();
    const rot = fx.rand.range(-0.097, 0.097);
    const r = radius * Math.sqrt(fx.intensity);
    const contact = 0.17;
    const press = (u: number) => Math.min(1, Math.max(0, (u * fx.duration - contact) / transfer));
    const size = (u: number) => r * ease.outCubic(Math.min(1, u / 0.095)) * ease.outCubic(Math.min(1, Math.max(0, (0.96 - u) / 0.26)));
    const p = { phase, grain, spread, reach, pressure, press, ripple: (u: number) => Math.sin(Math.PI * press(u)) };
    const linen = fx.recoloured('cloth');
    fx.shape(ochrePrint, {
      name: 'cloth', space: 'ground', size, rot,
      color: fx.recoloured('cloth', true) ? 'primary' : linen ? 'secondary' : 'core',
      color2: linen ? 'core' : 'secondary', color3: 'accent', glow: 0, p: { ...p, cloth: 1, natural: linen ? 0 : 1 },
    });
    fx.shape(ochrePrint, {
      name: 'selvedge', space: 'ground', size, rot, color: fx.recoloured('selvedge', true) ? 'primary' : 'accent',
      color2: 'secondary', color3: 'core', glow: 0, p: { ...p, cloth: 2 },
    });
    const dyed = fx.recoloured('print');
    fx.shape(ochrePrint, {
      name: 'print', space: 'ground', size, rot, color: dyed ? 'primary' : 'gold', color2: 'secondary',
      color3: 'accent', glow: 0, p: { ...p, natural: dyed ? 0 : 1 },
    });
    fx.field({
      name: 'powder', space: 'ground', sprite: 'mote', at: contact, emit: transfer * 0.7,
      count: count * fx.intensity, life: [0.24, 0.48],
      from3d: { shape: 'box', w: r * reach * 0.7, h: r * reach * 0.55, d: 0.06, at: [0, -0.13 * r, 0.04] },
      speed: [0.95 * r, 1.95 * r], tilt: 0.48, spread: Math.PI * 2, drag: 2.4, gravityZ: -3.8,
      color: ['primary', 'gold', 'secondary'], size: [0.017 * r, 0.036 * r],
      sizeOver: keys([0, 0.45], [0.18, 1], [1, 0]), glow: 0,
    });
    fx.sound('hit', { at: contact, volume: 0.24, pitch: 0.74 });
  },
});
