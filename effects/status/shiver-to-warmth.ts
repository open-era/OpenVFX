import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { rimeStar, warmHeart, winterWalker } from '../../shapes/shiver-to-warmth.ts';

export default defineEffect({
  id: 'status.shiver-to-warmth',
  title: 'Freezing person warms up',
  category: 'status',
  use: 'Play at chest height when someone reaches shelter, stops shivering and warms up.',
  find: {
    en: ['freezing person warms up', 'shivering stops', 'recover from cold', 'frozen character thaws', 'warming up in winter', 'chill wears off'],
    zh: ['冻得发抖的人暖和起来', '停止打寒战', '驱寒回暖', '解除冰冻', '体温恢复'],
  },
  events: ['pickup.health'], timing: 'once', duration: 2.6, extent: 1.62, center: [0, 1.15], extentMax: 2.04,
  kind: 'glow', objects: ['person'],
  params: {
    stature: { default: 1.34, min: 1.1, max: 1.58, about: 'Half size of the bundled figure in units.' },
    shiver: { default: 0.049, min: 0.012, max: 0.091, about: 'Sideways tremor of the head and shoulders relative to stature.' },
    thaw: { default: 0.4, min: 0.27, max: 0.54, about: 'Fraction of the play spent in the cold before the hands start to open.' },
    reach: { default: 0.52, min: 0.41, max: 0.69, about: 'How far the mittens spread when the arms relax.' },
    flakes: { default: 6, min: 2, max: 10, about: 'Number of frost crystals around the shivering person.' },
    crystal: { default: 0.214, min: 0.14, max: 0.29, about: 'Radius of the largest snowflakes in units.' },
    heart: { default: 0.31, min: 0.21, max: 0.414, about: 'Size of the warm pulse revealed between the mittens.' },
    curl: { default: 0.09, min: 0.033, max: 0.158, about: 'Width of the undulations in each ribbon of heat.' },
  },
  variants: {
    byTheFire: { about: 'A long fireside thaw with a big amber heart and broad heat waves.', speed: 0.82, colors: ['#69bef6','#343963','#ff922f','#ffeb9b'], params: { heart: 0.4, curl: 0.15, thaw: 0.31, flakes: 4 } },
    deepFreeze: { about: 'Dense frost and a long, hard shiver before the cold finally breaks.', colors: ['#8beaff','#4252b7','#ff7490','#fff5ed'], params: { flakes: 10, crystal: 0.28, shiver: 0.085, thaw: 0.53, reach: 0.64 } },
    quickRelief: { about: 'A small, fast recovery cue after a brief chill.', scale: 0.76, speed: 1.45, params: { shiver: 0.023, thaw: 0.27, flakes: 2, reach: 0.42, heart: 0.24 }, parts: { heat: { off: true } } },
  },
  build(fx) {
    const { stature, shiver, thaw, reach, flakes, crystal, heart, curl } = fx.p as Record<
      'stature' | 'shiver' | 'thaw' | 'reach' | 'flakes' | 'crystal' | 'heart' | 'curl', number>;
    const k = Math.sqrt(fx.intensity);
    const r = stature * k;
    // Lift the bundled character so its boots sit cleanly on the floor plane (z = 0 in three.js).
    const baseY = 0.87 * r;
    const phase = fx.rand.angle();
    const heat = (u: number) => ease.smooth(Math.max(0, Math.min(1, (u - thaw) / 0.22)));
    const settle = keys([0, 0.42], [0.085, 1], [0.83, 1], [0.9, 0.81], [0.981, 0]);
    const warmth = fx.recoloured('person') ? 'accent' : 'gold';
    const shake = (u: number) => fx.reduced ? 0 : shiver * (1 - heat(u)) * Math.sin(115 * u + phase);
    const n = Math.round(flakes);
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? -1 : 1;
      const y = 0.73 - 1.27 * Math.floor(i / 2) / Math.max(1, Math.floor((n - 1 - i % 2) / 2));
      const offset = fx.rand.angle();
      const x = (0.74 + 0.12 * Math.cos(offset)) * side;
      const zLayer = (i % 4 < 2 ? 0.56 : -0.58) * (0.72 + 0.28 * Math.sin(offset));
      const radius = crystal * k * (0.84 + 0.16 * Math.sin(offset));
      fx.shape(rimeStar, {
        name: 'frost', facing: 'upright', dur: fx.duration * (thaw + 0.14 + 0.045 * Math.sin(offset)),
        pos: (u): Vec3 => [
          r * (x + 0.04 * Math.cos(offset + u * 4)),
          baseY + r * (y - 0.18 * u + 0.04 * Math.sin(offset)),
          r * (zLayer + 0.08 * Math.sin(offset + u * 4)),
        ],
        size: u => radius * Math.max(0, Math.min(1, 0.4 + 6 * u, 4 * (1 - u))),
        rot: u => offset + (fx.reduced ? 0 : u * side * 1.5),
        color: fx.look.solid > 0 ? 'accent' : 'primary', color2: fx.look.solid > 0 ? 'secondary' : 'core', glow: 0.12,
      });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'shivers', dur: fx.duration * (thaw + 0.11), color: ['secondary','primary','core'],
        path: (s, u): Vec3 => [
          side * r * (0.515 + 0.047 * Math.cos(19 * s) + shake(u * (thaw + 0.11)) * side),
          baseY + r * (0.51 * s - 0.19),
          r * (0.14 * side + 0.09 * Math.sin(19 * s)),
        ],
        width: u => 0.047 * k * Math.min(1, (1-u)*5), taper: s => Math.sin(Math.PI * s) ** 0.42,
      });
      for (let j = 0; j < 2; ++j) {
        const start = thaw + 0.032 * j;
        const zBase = j === 0 ? 0.36 : -0.4;
        fx.ribbon({
          name: 'heat', at: fx.duration * start, dur: fx.duration * (0.94 - start),
          color: [fx.recoloured('heat') ? 'accent' : 'gold', 'core', 'accent'], glow: 0.38,
          path: (s, u): Vec3 => [
            side * r * (0.67 + j * 0.22 + curl * Math.sin((8 - 1.52 * j) * s - (fx.reduced ? 0 : 6 * u) + j * 0.36)),
            baseY + r * ((1.16 - 0.22 * j) * s - 0.33 + 0.24 * u),
            r * (zBase + curl * 1.4 * Math.cos((7 - 1.2 * j) * s - (fx.reduced ? 0 : 5 * u) + side * 0.5)),
          ],
          head: u => ease.outCubic(Math.min(1, u*1.85)), tail: u => ease.in(Math.max(0, (u-0.48)/0.52)),
          width: u => k * (0.085 - j * 0.023) * Math.min(1, u*6, (1-u)*4), taper: s => Math.sin(Math.PI*s) ** 0.6,
        });
      }
    }
    fx.shape(winterWalker, {
      name: 'person', facing: 'upright', pos: [0, baseY, 0], dur: fx.duration, size: u => r * settle(u), color: 'primary', color2: 'secondary', color3: warmth,
      p: { thaw: heat, tremor: shake, reach },
    });
    const start = thaw + 0.07;
    const heartColor = fx.recoloured('heart') ? 'accent' : 'gold';
    const heartSize = (u: number): number => k * heart * Math.min(1, u * 5, (1 - u) * 3.7) * (fx.reduced ? 1 : 1 + 0.12 * Math.sin(14 * u));
    fx.shape(warmHeart, {
      name: 'heart', facing: 'upright', at: start * fx.duration, dur: (0.96 - start) * fx.duration,
      color: heartColor, color2: 'core', color3: 'secondary', glow: 0.05,
      pos: u => [0, baseY - 0.273 * r * settle(start + (0.96 - start) * u), 0.16 * r],
      size: heartSize,
    });
    fx.sound('wind', { volume: 0.19 });
    fx.sound('heal', { at: start * fx.duration, volume: 0.45 });
  },
});
