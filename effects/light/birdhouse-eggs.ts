import { defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { birdBox, entranceLight, clutch, nestRays } from '../../shapes/birdhouse-eggs.ts';

const HOUSE_OUTLINE: readonly Vec2[] = [
  [-0.55, -0.61],
  [0.55, -0.61],
  [0.55, 0.22],
  [0.71, 0.10],
  [0.71, 0.30],
  [0, 0.84],
  [-0.71, 0.30],
  [-0.71, 0.10],
  [-0.55, 0.22],
];

function progress(t: number, start: number, length: number) {
  return ease.smooth(Math.min(1, Math.max(0, (t - start) / length)));
}

export default defineEffect({
  id: 'light.birdhouse-eggs',
  title: 'Birdhouses light up with eggs',
  category: 'light',
  use: 'Play at the centre of a row of nest boxes when a player discovers which nests have eggs.',
  find: {
    en: ['birdhouses light up with eggs', 'nest boxes lighting in sequence', 'birdhouse egg reveal', 'glowing clutch of eggs'],
    zh: ['鸟屋依次亮起露出鸟蛋', '鸟巢亮灯', '树屋鸟蛋显现', '巢箱里的蛋'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once', duration: 2.4, center: [0, 0.94], extent: 2.75, extentMax: 3.55,
  kind: 'lamprow', objects: ['houses', 'eggs'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of nest boxes, with fewer boxes drawn larger.' },
    size: { default: 1, min: 0.76, max: 1.16, about: 'Size of the whole group including its spacing.' },
    spacing: { default: 1.68, min: 1.55, max: 1.98, about: 'Distance between adjacent nest boxes in box units.' },
    arch: { default: 0.29, min: 0.05, max: 0.57, about: 'Height of the central box above the outer pair.' },
    delay: { default: 0.32, min: 0.08, max: 0.45, about: 'Seconds between neighbouring lights switching on.' },
    sweep: { default: 0.62, min: 0.32, max: 0.94, about: 'Seconds for the glint to cross a clutch of eggs.' },
    beam: { default: 0.36, min: 0.16, max: 0.7, about: 'Width of the moving strip of reflected light on the shells.' },
    clutchSize: { default: 0.53, min: 0.38, max: 0.56, about: 'Half-size of the nest and eggs relative to each house.' },
    rays: { default: 0.13, min: 0.06, max: 0.2, about: 'Length of the light strokes beside the eaves.' },
  },
  variants: {
    morningLight: {
      about: 'A slow band of dawn light slides over three intact eggs in a single exposed nest.',
      colors: ['#f5ad51', '#623342', '#ffd883', '#fff5ce'],
      params: { count: 1, sweep: 0.94, beam: 0.55, clutchSize: 0.55 },
      parts: { houses: { off: true }, windows: { off: true }, rays: { off: true }, eggs: { size: 2.2 } },
      speed: 0.78,
    },
    twins: {
      about: 'Two blue and copper birdhouses glow almost together for a double reward.',
      colors: ['#44c8cf', '#31517a', '#ee8851', '#fff3c5'],
      params: { count: 2, delay: 0.08, rays: 0.19, sweep: 0.42 },
    },
    orchard: {
      about: 'An arched row of small green houses lights up slowly under pink roofs.',
      colors: ['#8eda83', '#244356', '#fb7379', '#fff0c5'],
      params: { size: 0.82, arch: 0.57, delay: 0.45, spacing: 1.93, beam: 0.64 },
    },
    mossGlow: {
      about: 'Warm glowing eggs sit in a mossy green nest and light the moss around them.',
      colors: ['#ffc95a', '#2f7a3e', '#9cf05a', '#fff3bf'],
      params: { count: 1, size: 1.08, sweep: 0.8, beam: 0.7, clutchSize: 0.56, rays: 0.2 },
      parts: { houses: { off: true }, windows: { off: true }, eggs: { size: 2.2 }, rays: { size: 1.3 } },
      glow: 2,
    },
  },
  build(fx) {
    const { count, size, spacing, arch, delay, sweep, beam, clutchSize, rays } = fx.p as Record<
      'count' | 'size' | 'spacing' | 'arch' | 'delay' | 'sweep' | 'beam' | 'clutchSize' | 'rays', number>;
    const n = Math.round(count);
    const unit = size * (n === 1 ? 2.1 : n === 2 ? 1.42 : 1) * Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const calm = fx.reduced;
    for (let i = 0; i < n; i++) {
      const lane = i - (n - 1) / 2;
      const x = lane * spacing * unit;
      const y = (n === 3 ? (0.5 - Math.abs(lane)) * arch : 0) * unit + 0.94 * unit;
      const at = 0.24 + i * delay;
      const scale = (u: number) => unit * ease.out(progress(u * dur, 0.012 * i, 0.24)) *
        (1 - progress(u * dur, 1.88 + 0.04 * i, 0.38));
      const lit = (u: number) => progress(u * dur, at, calm ? 0.46 : 0.24) * (1 - progress(u * dur, 1.77, 0.42));
      const pass = (u: number) => progress(u * dur, at + 0.04, sweep);
      const grain = fx.rand.range(0.1, 6.1);
      const tilt = fx.rand.range(-0.15, 0.15);
      const houseDepth = 0.68;
      const frontZ = houseDepth * 0.5 + 0.01;
      // Solid extruded gable house behind the planked front face; windows, eggs and rays sit proud on the front.
      fx.mesh({
        name: 'houses', dur, pos: [x, 0, y], size: scale, fallback: 'none',
        geometry: { kind: 'extrude', outline: HOUSE_OUTLINE, depth: houseDepth },
        color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.14, rim: 0.35,
      });
      fx.shape(birdBox, {
        name: 'houses', dur, pos: u => [x, y, frontZ * scale(u)], facing: 'upright', size: scale,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { lit, grain },
      });
      fx.shape(entranceLight, {
        name: 'windows', dur, pos: u => [x, y + 0.012 * scale(u), (frontZ + 0.02) * scale(u)], facing: 'upright',
        size: u => 0.444 * scale(u),
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.24, p: { lit },
      });
      fx.shape(clutch, {
        name: 'eggs', dur, pos: u => [x, y - 0.042 * scale(u), (frontZ + 0.05) * scale(u)], facing: 'upright',
        size: u => clutchSize * scale(u) * (0.78 + 0.22 * lit(u)),
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { lit, sweep: u => calm ? -1.55 : -1.38 + 2.76 * pass(u), beam, tilt, fleck: grain },
      });
      const flare = (u: number) => progress(u * dur, at, 0.17) * (1 - progress(u * dur, at + 0.23, 0.49));
      fx.shape(nestRays, {
        name: 'rays', dur, pos: u => [x, y, (frontZ + 0.08) * scale(u)], facing: 'upright', size: scale,
        color: 'core', color2: 'accent', glow: 0.45,
        p: { reach: u => rays * flare(u), phase: u => calm ? 0.06 : 0.18 * pass(u) },
        alpha: u => flare(u) > 0 ? 1 : 0,
      });
      fx.light({ name: 'windows', dur, pos: [x, y], color: 'accent', radius: 1.15 * unit, intensity: u => 0.53 * lit(u) });
      fx.sound('pop', { at: at + 0.12, pitch: 1.14 + i * 0.19, volume: 0.18 });
    }
  },
});
