import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { inkBlot, inkSediment } from '../../shapes/grit-over-ink.ts';

export default defineEffect({
  id: 'earth.grit-over-ink', title: 'Fine grit spilled over ink', category: 'earth',
  use: 'Place at the centre of a wet ink stain when a pinch of fine sand spills across it and sticks.',
  find: {
    en: ['fine grit spilled over ink', 'sand sprinkled on wet ink', 'blotting sand', 'grains settling on an ink blot', 'powder on fresh dye'],
    zh: ['细砂洒在墨水上', '墨迹上撒沙', '吸墨砂', '砂粒落在墨渍上'],
  },
  events: ['item.drop'], timing: 'once', duration: 2.1, extent: 2.05, extentMax: 2.7, center: [0, 0.42],
  kind: 'grains', objects: ['ink'],
  params: {
    radius: { default: 1.94, min: 1.42, max: 2.55, about: 'Half-width of the ink spill including stray drops.' },
    bleed: { default: 0.21, min: 0.08, max: 0.34, about: 'How far the wet edge feathers into the surface.' },
    height: { default: 0.91, min: 0.54, max: 1.1, about: 'Height of the pour relative to the blot radius.' },
    pourTime: { default: 0.82, min: 0.52, max: 1.02, about: 'Seconds it takes the stream to cross the ink.' },
    spread: { default: 0.36, min: 0.19, max: 0.5, about: 'Width of the band of adhering grit.' },
    count: { default: 290, min: 130, max: 460, about: 'Number of grains poured and density of the residue.' },
    grain: { default: 1, min: 0.74, max: 1.48, about: 'Size of individual grains in the air and in the stain.' },
    ripple: { default: 0.22, min: 0.13, max: 0.32, about: 'Reach of the small rings where the grit meets the ink.' },
  },
  variants: {
    pinch: { about: 'A quick, narrow dusting of fine powder over a small blot.', params: { radius: 1.46, count: 170, spread: 0.2, grain: 0.78, pourTime: 0.55 }, speed: 1.16 },
    coarse: { about: 'A broad, heavy pour of coarse crystals that stirs the wet edge.', params: { spread: 0.49, grain: 1.45, count: 428, ripple: 0.31, bleed: 0.33 } },
    goldDust: { about: 'A low stream of gold flecks settles slowly across indigo dye.', colors: ['#e99937', '#30226c', '#ffd674', '#fff9da'], params: { height: 0.58, pourTime: 1, bleed: 0.1 }, speed: 0.84 },
  },
  build(fx) {
    const { radius, bleed, height, pourTime, spread, count, grain, ripple } = fx.p as Record<
      'radius' | 'bleed' | 'height' | 'pourTime' | 'spread' | 'count' | 'grain' | 'ripple', number>;
    const seed = fx.rand.angle();
    const r = radius * Math.sqrt(fx.intensity);
    const h = r * 0.56;
    const lift = r * height * (fx.reduced ? 0.22 : 1);
    const flight = 0.38;
    const start = 0.08;
    const touch = start + flight;
    const open = keys([0, 0], [0.1, 1], [0.76, 1], [0.83, 0.91], [0.96, 0]);
    const size = [(u: number) => r*open(u), (u: number) => h*open(u)] as const;
    fx.shape(inkBlot, {
      name: 'ink', space: 'ground', size, dur: fx.duration, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { seed, bleed, palette: fx.recoloured('ink') ? 1 : 0, wet: u => 0.94 - 0.57*clamp01((u*fx.duration-touch)/pourTime) },
    });
    fx.shape(inkSediment, {
      name: 'deposit', space: 'ground', size, dur: fx.duration, color: 'primary', color2: 'accent', color3: 'core', glow: 0,
      p: { grain, seed, spread, load: count/330, front: u => -0.51 + 1.18*(u*fx.duration-touch+0.035)/pourTime },
    });
    // Each pinch lands on a different bend of the same line used by the sediment.
    const s = r * grain * (fx.look.theme.pixel > 0 ? 0.02 : 0.035) / Math.sqrt(fx.look.chunk);
    const fallSize = keys([0, 0], [0.14, 0.54], [0.48, 1], [0.89, 1], [1, 0]);
    const drift = lift*0.19;
    const reach = r*ripple*(fx.reduced ? 0.58 : 1);
    for (let i = 0; i < 5; i++) {
      const t = (i+0.5)/5;
      const x = t-0.5;
      const y = -0.23*x+0.08*Math.sin(7*x+seed);
      const at = start + (t-0.05)*pourTime;
      fx.sprites({
        name: 'pour', sprite: 'diamond', at, emit: pourTime*0.24, count: count*fx.intensity/5,
        from: { shape: 'box', w: r*(spread*0.55+0.1), h: h*spread*0.54, at: [x*r-drift, y*h+lift] },
        flight: { from3d: { shape: 'sphere', at: [x*r-drift, lift, -y*h], r: r*spread*0.35 }, tilt: 0.42 },
        gravity: 2*lift/(flight*flight), dir: 0, spread: 0.65, speed: [drift*0.5/flight, drift*1.5/flight],
        life: [flight*0.94, flight*1.08], size: [s*0.52, s*1.24], sizeOver: fallSize, rot: [-2, 2],
        spin: fx.reduced ? 0 : [-6, 6], color: ['core', 'accent', 'primary'], glow: 0,
      });
      fx.shape(ring, {
        name: 'ripples', space: 'ground', at: at+flight, dur: 0.31, pos: [x*r, y*h], size: [reach, reach*0.88],
        color: 'accent', color2: 'primary', glow: 0, alpha: keys([0, 0], [0.12, 1], [0.5, 0.91], [1, 0]),
        p: { radius: ramp(0.13, 0.88, ease.outCubic), width: ramp(0.19, 0.04), bloom: 0.16 },
      });
    }
    fx.sound('rain', { at: touch, volume: 0.24, pitch: 1.6 });
  },
});
