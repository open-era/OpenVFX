import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { mergingLetters } from '../../shapes/merging-letters.ts';

type Controls = 'size' | 'spacing' | 'weight' | 'spread' | 'curl' | 'hold' | 'wisps' | 'lift';

export default defineEffect({
  id: 'smoke.merging-letters',
  title: 'Merging smoke letters',
  category: 'smoke',
  use: 'Play at the centre of a fog warning to let the letters FOG swell into a single rolling cloud.',
  find: {
    en: ['smoke letters expanding and merging', 'smoky lettering swells into a cloud', 'fog word dissolving',
      'billowing smoke typography', 'letters made of vapor blending together'],
    zh: ['烟雾字母膨胀融合', '烟字扩散成云', '雾气文字消散', '烟雾字效'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.8, extent: 2.55, extentMax: 3.2,
  kind: 'vapour', objects: [], elemental: true,
  params: {
    size: { default: 1, min: 0.74, max: 1.23, about: 'Scale of the word and its surrounding vapour.' },
    spacing: { default: 1.16, min: 1.05, max: 1.34, about: 'Distance between letter centres before they join.' },
    weight: { default: 0.12, min: 0.087, max: 0.153, about: 'Thickness of the smoke tracing each letter.' },
    spread: { default: 0.42, min: 0.28, max: 0.51, about: 'How far the smoky strokes swell beyond their edges.' },
    curl: { default: 1, min: 0.4, max: 1.35, about: 'Strength of the eddies along the strokes and cloud rim.' },
    hold: { default: 0.84, min: 0.47, max: 1.16, about: 'Seconds before the letters begin swelling together.' },
    wisps: { default: 26, min: 10, max: 44, about: 'Number of wisps that peel off the cloud.' },
    lift: { default: 1.7, min: 0.5, max: 2.6, about: 'Buoyant acceleration of loose wisps.' },
  },
  variants: {
    soot: { about: 'Chunky charcoal strokes close quickly into a dense bank.', colors: ['#737383', '#312f40', '#c9c2b9'],
      params: { weight: 0.15, hold: 0.52, spread: 0.5, spacing: 1.05 } },
    frost: { about: 'Thin, widely spaced frost letters hang in the air before releasing wisps.',
      colors: ['#a1def9', '#4273a7', '#f1ffff'], params: { spacing: 1.32, weight: 0.09, hold: 1.16, wisps: 14 } },
    cauldron: { about: 'A small green warning boils over with rising fumes.', colors: ['#82e184', '#205265', '#eff982'],
      params: { size: 0.8, curl: 1.35, wisps: 42, lift: 2.6 }, speed: 1.2 },
  },
  build(fx) {
    const { size, spacing, weight, spread, curl, hold, wisps, lift } = fx.p as Record<Controls, number>;
    const k = size * Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.28 : 1;
    const seed = fx.rand.range(1, 29);
    const dur = fx.duration - 0.13;
    const swell = (u: number) => ease.smooth(clamp01((u * dur - hold) / 1.12));
    const fray = (u: number) => ease.in(clamp01((u - 0.7) / 0.29));
    const grow = (u: number) => k * (1 - motion * (0.22 * (1 - ease.outCubic(clamp01(u * 5))) + 0.12 * (1 - swell(u))));

    // Along the same baseline, three rolls carry the word's silhouette past the join.
    const rollFade = fade(0.32, 0.48);
    const rollOpacity = fx.look.solid > 0 ? 0.85 : 0.38;
    for (let i = -1; i <= 1; i++) {
      const roll = fx.rand.range(0.92, 1.08);
      const at = hold + 0.5 + fx.rand.range(0, 0.16);
      const radius = (0.84 + spread * 0.71) * k * roll;
      fx.shape(billow, {
        name: 'cloud', at, dur: dur - at, pos: [i * 0.96 * k, (roll - 1) * k * 2],
        size: u => radius * ease.outCubic(clamp01(u * 1.9)),
        color: 'secondary', color2: 'primary', color3: 'accent',
        p: { age: u => 0.12 + 0.88 * u, light: u => 0.28 * (1 - u) },
        alpha: u => rollOpacity * rollFade(u),
      });
    }
    fx.shape(mergingLetters, {
      name: 'letters', dur, size: [u => 2.48 * grow(u), u => 1.48 * grow(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      alpha: fade(0.085, 0.91),
      p: { seed, time: u => u * 2.7 * motion, swell, fray, spacing, spread, weight, curl: curl * motion },
    });
    fx.sprites({
      name: 'wisps', sprite: 'puff', at: hold + 0.18, emit: 0.54, count: wisps * fx.intensity,
      from: { shape: 'box', w: 2.8 * k, h: 1.1 * k }, life: [0.46, Math.min(0.87, dur - hold - 0.72)],
      speed: [0.16 * k * motion, 0.77 * k * motion], gravity: -lift * k * motion, drag: 0.65,
      size: [0.08 * k, 0.22 * k], sizeOver: keys([0, 0], [0.34, 1], [0.72, 1.28], [1, 0]),
      rot: [-3, 3], spin: [-curl * motion, curl * motion], color: ['secondary', 'primary', 'accent'],
      alphaOver: fade(0.18, 0.55), alpha: 0.65,
    });
    fx.sound('whoosh', { at: hold, volume: 0.34, pitch: 0.78 });
  },
});
