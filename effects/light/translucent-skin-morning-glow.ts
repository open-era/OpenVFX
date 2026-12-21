import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dawnPalm, morningDisc } from '../../shapes/translucent-skin-morning-glow.ts';

const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'light.translucent-skin-morning-glow',
  title: 'Morning light through fingers',
  category: 'light',
  use: 'Centre on a raised palm as the morning sun climbs between the fingers and shines through the skin.',
  find: {
    en: ['translucent skin morning glow', 'backlit fingers', 'sunrise through a hand', 'subsurface scattering on a palm', 'sunlit fingertips'],
    zh: ['晨光透过皮肤', '逆光手指', '指缝间的朝阳', '手掌次表面散射', '透光的指尖'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.8, extent: 2.25, extentMax: 3.05,
  kind: 'glow', objects: ['hand'],
  params: {
    radius: { default: 1.82, min: 1.32, max: 2.16, about: 'Scale of the hand and the surrounding shaft of light.' },
    spread: { default: 1, min: 0.52, max: 1.48, about: 'How widely the fingers fan apart.' },
    scatter: { default: 0.13, min: 0.055, max: 0.26, about: 'Depth the light travels through the skin before it dims.' },
    disc: { default: 0.5, min: 0.33, max: 0.68, about: 'Size of the sun and rays relative to the palm.' },
    rise: { default: 0.54, min: 0.32, max: 0.72, about: 'Fraction of the play the sun takes to clear the palm.' },
    rays: { default: 9, min: 5, max: 14, about: 'Number of shafts around the rising sun.' },
    count: { default: 42, min: 14, max: 82, about: 'Dust grains crossing the light.' },
  },
  variants: {
    firstLight: { about: 'Soft apricot light slowly fills the fingertips as the day breaks.', colors: ['#f37450', '#772847', '#ffbc6c', '#fff8ce'], params: { scatter: 0.23, rise: 0.7, disc: 0.64, spread: 1.3 }, speed: 0.84 },
    winterSun: { about: 'A small icy sun shines sharply through close fingers.', colors: ['#7597e5', '#33285d', '#85e9fb', '#f3fcff'], params: { scatter: 0.065, disc: 0.36, rays: 13, spread: 0.65, count: 22 } },
    dustyWindow: { about: 'A broad spray of dust drifts into bright light through an open hand.', colors: ['#ec9254', '#673438', '#fed882', '#fffbed'], params: { spread: 1.46, rays: 5, count: 80, rise: 0.34, radius: 1.52 } },
  },
  build(fx) {
    const { radius, spread, scatter, disc, rise, rays, count } = fx.p as Record<'radius' | 'spread' | 'scatter' | 'disc' | 'rise' | 'rays' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.28, 0.28);
    const offset = fx.rand.range(-0.035, 0.035);
    const open = (u: number) => ease.outCubic(clamp01(u / 0.23)) * smooth((0.96 - u) / 0.23);
    const climb = (u: number) => smooth((u - 0.065) / rise);
    const strength = (u: number) => smooth((u - 0.045) / 0.24) * smooth((0.9 - u) / 0.22);
    const x = (u: number) => -0.33 + offset + 0.15 * climb(u) - 0.085 * (spread - 1);
    const y = (u: number) => 0.15 + 0.59 * climb(u);
    const sun = (u: number): [number, number] => [x(u) * r * open(u), y(u) * r * open(u)];
    fx.shape(morningDisc, {
      name: 'sunlight', dur: 2.8, pos: sun, size: u => r * disc * strength(u),
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.73,
      p: { rays: Math.round(rays), angle: u => phase + 0.2 * climb(u), bloom: u => 0.43 + 0.53 * strength(u) },
    });
    fx.light({ name: 'sunlight', dur: 2.8, pos: sun(0.52), radius: 2 * r * disc, color: 'accent', intensity: u => 1.3 * strength(u) });
    fx.shape(dawnPalm, {
      name: 'hand', dur: 2.8, size: u => r * open(u), color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.06,
      p: { sunX: x, sunY: y, spread, warmth: strength, scatter },
    });
    // Dust occupies the shaft on both sides of the palm, drifting in all three axes.
    const grain = r / (1 + 0.42 * fx.look.solid);
    fx.sprites({
      name: 'dust', sprite: 'mote', count: Math.round(count * fx.intensity), at: 0.12, emit: 1.32, life: [0.64, 1.12],
      from: { shape: 'disc', at: [-0.08*r, 0.23*r], r: 0.79*r },
      flight: { from3d: { shape: 'sphere', at: [-0.08*r, 0.23*r, 0], r: 0.79*r }, dragZ: 0.6, flowZ: 0.09*r },
      speed: [0.04*r, 0.14*r], drag: 1.6, gravity: -0.08*r,
      size: [0.018*grain, 0.045*grain], sizeOver: u => smooth(u / 0.25) * smooth((1-u) / 0.45),
      color: ['primary', 'core', 'accent'], glow: 0.8,
    });
    fx.sound('hit', { at: 2.8 * (0.065 + 0.65 * rise), volume: 0.055, pitch: 1.8 });
  },
});
