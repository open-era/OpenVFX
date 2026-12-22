import { defineEffect, keys } from '../../core/index.ts';
import { casePatina } from '../../shapes/case-patina.ts';

export default defineEffect({
  id: 'ambient.case-patina',
  title: 'Cream case darkening to brown',
  category: 'ambient',
  use: 'Centre on an inventory slot when a pale leather travel case ages to chestnut brown.',
  find: {
    en: ['cream case darkening to brown', 'leather case gaining patina', 'ivory suitcase turning brown', 'aged luggage', 'briefcase colour change'],
    zh: ['奶油色皮箱逐渐变成棕色', '象牙色手提箱变褐', '皮革做旧', '旅行箱变色'],
  },
  events: ['pickup.item', 'ui.select'],
  timing: 'once', duration: 2.6,
  extent: 1.8, extentMax: 2.3,
  kind: 'creep', objects: ['shell', 'straps', 'hardware'],
  params: {
    radius: { default: 1.74, min: 1.15, max: 2.24, about: 'Half-size of the case including its grip.' },
    height: { default: 0.52, min: 0.4, max: 0.62, about: 'Half-height of the leather body relative to its frame.' },
    strap: { default: 0.083, min: 0.055, max: 0.125, about: 'Width of the leather bands under the buckles.' },
    spacing: { default: 0.55, min: 0.38, max: 0.64, about: 'Distance of each band from the middle of the case.' },
    stitches: { default: 14, min: 7, max: 22, about: 'Number of stitches up each side of a band.' },
    spread: { default: 0.24, min: 0.08, max: 0.45, about: 'Softness of the advancing edge of the stain.' },
    soak: { default: 0.51, min: 0.32, max: 0.64, about: 'Share of the play taken by the change of colour.' },
  },
  variants: {
    overnight: { about: 'A low overnight case with broad straps and a quick, sharp stain.', params: { height: 0.4, strap: 0.12, spacing: 0.44, spread: 0.09, soak: 0.33 }, speed: 1.2 },
    oxblood: { about: 'A tall trunk soaks up a slow wine-red dye beneath close brass stitching.', colors: ['#ffddba', '#802338', '#ffbd55'], params: { height: 0.61, spacing: 0.62, stitches: 20, soak: 0.63 } },
    seaGlass: { about: 'A small pale blue case takes on a deep teal finish without straps.', colors: ['#b7f6ec', '#09576a', '#8de6e3'], params: { radius: 1.32, spread: 0.44 }, parts: { straps: { off: true } } },
  },
  build(fx) {
    const { radius, height, strap, spacing, stitches, spread, soak } = fx.p as Record<
      'radius' | 'height' | 'strap' | 'spacing' | 'stitches' | 'spread' | 'soak', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.07, r * 0.9], [0.13, r], [0.81, r], [0.87, r * 0.85], [0.97, 0], [1, 0]);
    const grain = fx.rand.range(0, 36);
    const tilt = fx.rand.range(-0.055, 0.055);
    const front = (u: number) => Math.max(-1.55, Math.min(1.55, (u - 0.46) * 3.1 / soak));
    const emit = (name: string, layer: number, zf: number) => {
      const natural = !fx.recoloured(name);
      fx.shape(casePatina, {
        name, size, rot: tilt, dur: 2.6, glow: 0, facing: 'upright',
        pos: (u) => [0, 0, zf * size(u)],
        color: natural ? 'gold' : 'primary', color2: 'secondary', color3: 'accent',
        p: { layer, height, strap, spacing, stitches: Math.round(stitches), spread, front, grain, natural: natural ? 1 : 0 },
      });
    };
    // Painter's order from back to front so depth-write-free layers never show through the suitcase face.
    emit('hardware', 3, -0.118);
    emit('straps', 2, -0.112);
    for (const zf of [-0.10, -0.05, 0, 0.05, 0.10]) {
      emit('shell', 0, zf);
      emit('patina', 1, zf + 0.004);
      if (zf === 0) emit('hardware', 4, 0);
    }
    emit('straps', 2, 0.112);
    emit('hardware', 3, 0.118);
    fx.sound('hit', { at: 0.19, volume: 0.13, pitch: 1.25 });
    fx.sound('whoosh', { at: 2.6 * (0.46 - soak * 0.32), volume: 0.12, pitch: 0.78 });
  },
});
