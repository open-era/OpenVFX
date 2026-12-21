import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dimmerPool, dimmerShaft } from '../../shapes/light-spotlight-dip.ts';

const duration = 4.8;
const blend = (u: number, a: number, b: number) => ease.smooth(clamp01((u - a) / (b - a)));

export default defineEffect({
  id: 'light.spotlight-dip',
  title: 'Spotlight dims then slowly brightens',
  category: 'light',
  use: 'Place at a performer’s feet for a single overhead spotlight that dims and slowly returns to full strength.',
  find: {
    en: ['spotlight dims then brightens slowly', 'single spotlight fades down and back up', 'stage light dimmer', 'slow followspot recovery'],
    zh: ['聚光灯渐暗后缓缓亮起', '舞台追光变暗再变亮', '单束顶光慢慢恢复'],
  },
  events: ['checkpoint'], elemental: true,
  timing: 'once', duration,
  center: [0, 1.4], extent: 2.24, extentMax: 2.95,
  kind: 'glow', objects: [],
  params: {
    height: { default: 3.32, min: 2.5, max: 4.05, about: 'Height of the light above the stage.' },
    radius: { default: 1.26, min: 0.72, max: 1.75, about: 'Radius of the illuminated area at full power.' },
    depth: { default: 0.37, min: 0.22, max: 0.54, about: 'Front-to-back spread of the reflected light relative to its width.' },
    aperture: { default: 0.16, min: 0.085, max: 0.29, about: 'Radius of the source as a fraction of the pool radius.' },
    minimum: { default: 0.13, min: 0.04, max: 0.5, about: 'Fraction of light left at the bottom of the dip.' },
    trough: { default: 0.33, min: 0.21, max: 0.44, about: 'Fraction of the cue spent reaching the dimmest point.' },
    dust: { default: 40, min: 12, max: 80, about: 'Number of suspended grains catching the beam.' },
    grain: { default: 0.43, min: 0.1, max: 0.75, about: 'Contrast of fine rays through the illuminated air.' },
  },
  variants: {
    solo: { about: 'A thin amber shaft singles out one performer in a near blackout.',
      colors: ['#ffc35a', '#cf5a2b', '#fff2ab'], params: { radius: 0.74, height: 3.9, minimum: 0.05, dust: 18 } },
    houseLights: { about: 'A low broad rose wash dips gently over the front of the stage.',
      colors: ['#ff8c9f', '#a64282', '#ffdfb0'], params: { height: 2.6, radius: 1.7, aperture: 0.28, minimum: 0.44, depth: 0.48 } },
    moonlit: { about: 'A cool, dusty shaft takes a long time to recover after an early dip.',
      colors: ['#809eff', '#5433ba', '#76f8ff'], speed: 0.74, params: { trough: 0.23, grain: 0.7, dust: 76, depth: 0.24 } },
  },
  build(fx) {
    const { height, radius, depth, aperture, minimum, trough, dust, grain } = fx.p as Record<
      'height' | 'radius' | 'depth' | 'aperture' | 'minimum' | 'trough' | 'dust' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 24);
    const flat = fx.look.solid > 0;
    // Keep the cone aimed at the same patch of floor. Only the dimmer moves until the cue closes.
    const level = (u: number) => 1 - (1 - minimum) * (blend(u, 0.045, trough) - blend(u, trough + 0.045, 0.83));
    const close = (u: number) => 1 - blend(u, 0.865, 0.98);
    const power = (u: number) => clamp01(level(u) * close(u) * k);
    const iris = (u: number) => radius * (1 - (flat ? 0.47 : 0.09) * (1 - level(u))) * close(u);
    const source = (u: number) => radius * aperture * Math.sqrt(level(u)) * close(u);
    fx.shape(dimmerShaft, {
      name: 'beam', dur: duration, pos: [0, height / 2], size: [u => iris(u) / 0.84, height / 1.8],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.64,
      p: { power, phase, grain, mouth: 0.84 * aperture },
    });
    fx.shape(dimmerPool, {
      name: 'pool', space: 'ground', dur: duration, size: [u => iris(u) / 0.8, u => iris(u) * depth / 0.8],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.54, p: { power },
    });
    fx.light({ name: 'pool', dur: duration, pos: [0, 0], color: 'primary', radius: radius * 1.5, intensity: power });
    fx.shape(disc, {
      name: 'lens', dur: duration, pos: [0, height], size: [u => source(u) * 2.4, u => source(u) * 0.9],
      color: 'accent', color2: 'core', glow: 0.86, alpha: flat ? 1 : power, p: { radius: 0.55, hole: -0.2, bloom: 0.55 },
    });
    // Sample successive cross sections so that the narrow end catches grains too.
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.5) / 4;
      const spread = radius * (aperture + (1 - aperture) * t) * 1.28;
      const y = height * (1 - t);
      for (let j = 0; j < 5; j++) {
        const start = 0.153 * j;
        const brightness = (u: number) => power(start + 0.306 * u);
        fx.sprites({
          name: 'dust', sprite: 'mote', at: duration * start,
          count: Math.round(dust * fx.intensity / 4), life: duration * 0.306,
          from: { shape: 'box', at: [0, y], w: spread, h: height * 0.19 },
          flight: { from3d: { shape: 'sphere', at: [0, y, 0], r: Math.min(spread * 0.5, height * 0.14) }, flowZ: 0.024 },
          speed: 0, drag: 4, gravity: 0.22,
          size: [0.019, 0.048], sizeOver: u => Math.sqrt(brightness(u)) * Math.sin(Math.PI * u),
          color: ['core', 'accent', 'core'], alphaOver: brightness, glow: 0.85,
        });
      }
    }
    fx.sound('sparkle', { at: duration * (trough + 0.15), volume: 0.16, pitch: 0.78 });
  },
});
