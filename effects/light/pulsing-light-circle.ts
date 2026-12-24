import { defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Controls = 'radius' | 'count' | 'bulb' | 'pulses' | 'twist' | 'width' | 'fill';

function draw(fx: Fx<Controls>, calm: boolean) {
  const { radius, bulb, pulses, twist, width, fill } = fx.p;
  const count = Math.round(fx.p.count);
  const gain = Math.sqrt(fx.intensity);
  const start = fx.rand.angle();
  const reach = (u: number) => radius * (calm ? 0.66 + 0.24 * u : 0.17 + 0.83 * ease.out(u));
  const light = fade(0.08, 0.3);
  const shrink = fall(0.54);
  const fadeBands = fade(0.1, 0.34);
  const dur = fx.duration * 0.94;
  const pulse = (u: number, phase: number) =>
    0.76 + (calm ? 0.09 : 0.33) * Math.cos(TAU * (calm ? u : pulses * u) - phase);

  // The disc stays behind the two wave fronts even when the lights are switched off.
  // Lay the expanding rings across the ground in 3D with bulbs hovering above; 2D ignores space/z.
  fx.shape(disc, {
    name: 'centre', dur, space: 'ground', pos: [0, 0, 0.01], color: 'secondary', color2: 'primary', glow: 0.28,
    size: u => 1.45 * reach(u) * fill * shrink(u), alpha: light,
    p: { hole: -0.1, radius: 0.58, bloom: 0.7 },
  });
  for (const outer of [true, false]) {
    fx.shape(ring, {
      name: outer ? 'rim' : 'echo', dur, space: 'ground', pos: [0, 0, outer ? 0.03 : 0.06],
      size: u => reach(u) * 1.6, color: outer ? 'primary' : 'secondary',
      color2: outer ? 'accent' : 'primary', glow: 0.55, alpha: fadeBands,
      p: {
        radius: outer ? 0.625 : u => 0.535 + 0.04 * u,
        width: u => width * gain * (outer ? 0.8 : 0.52) * (0.45 + 0.7 * pulse(u, outer ? 0 : 1.2)),
      },
    });
  }
  for (let i = 0; i < count; i++) {
    const angle = TAU * i / count;
    const phase = angle * 2 + fx.rand.range(-0.2, 0.2);
    const pos = (u: number): [number, number, number] => {
      const a = start + angle + (calm ? 0 : twist * ease.out(u));
      return [Math.cos(a) * reach(u), Math.sin(a) * reach(u), 0.1 + 0.14 * pulse(u, phase)];
    };
    // Limit the lamps by the chord between neighbours during the opening.
    const size = (u: number) => Math.min(bulb * gain, reach(u) * Math.sin(Math.PI / count) * 1.25)
      * pulse(u, phase) * light(u);
    fx.shape(disc, {
      name: 'lamps', space: 'ground', facing: 'camera', pos, dur, size: u => 1.27 * size(u), color: i % 2 ? 'primary' : 'accent',
      color2: 'core', glow: 0.95, p: { radius: 0.52, hole: -0.1, bloom: 1.35 },
    });
  }
  fx.sound('sparkle', { volume: 0.44 });
}

export default defineEffect({
  id: 'light.pulsing-light-circle',
  title: 'Expanding circle of pulsing lights',
  category: 'light',
  use: 'Play at the centre of a newly revealed objective to send a circle of blinking lights out across it.',
  find: {
    en: ['expanding circle of pulsing lights', 'growing halo of blinking orbs', 'radiating light beads'],
    zh: ['扩散的脉冲光圈', '闪烁光点环', '向外扩张的灯环'],
  },
  events: ['achievement'],
  timing: 'once', duration: 1.6, extent: 3.28, extentMax: 4.4,
  kind: 'lamprow', objects: [], elemental: true,
  params: {
    radius: { default: 2.05, min: 1.35, max: 2.75, about: 'Distance the lamps reach from the centre in units.' },
    count: { default: 10, min: 6, max: 12, about: 'Number of lamps around the rim, rounded to a whole number.' },
    bulb: { default: 0.32, min: 0.14, max: 0.38, about: 'Maximum size of a lamp before it pulses, in units.' },
    pulses: { default: 3, min: 1, max: 4, about: 'Number of bright beats during the expansion.' },
    twist: { default: 0.5, min: -1.2, max: 1.2, about: 'Turn of the lamps in radians as they spread outward.' },
    width: { default: 0.048, min: 0.028, max: 0.085, about: 'Thickness of the two bands relative to their reach.' },
    fill: { default: 0.16, min: 0, max: 1, about: 'Share of the inner circle filled by the central light, 0 for none.' },
  },
  variants: {
    darkPush: {
      about: 'A dark disc expands and pushes two violet rings ahead of it.',
      colors: ['#211635', '#0d0b21', '#a37bea', '#decaff'],
      params: { fill: 1, width: 0.075, count: 8, bulb: 0.16, twist: 0 },
      parts: { lamps: { off: true }, echo: { colors: '#916ce9' } },
    },
    marquee: {
      about: 'A dense string of amber lights chases clockwise around a thin hoop.',
      colors: ['#ffac34', '#bf4a26', '#ffe687', '#fff5e1'],
      params: { count: 12, twist: -1.1, width: 0.03, pulses: 4 },
    },
    slowStars: {
      about: 'Six large cool lights swell slowly over a broad blue ring.',
      colors: ['#3a9fe9', '#483baf', '#72f0ed', '#f1ffff'],
      params: { count: 6, bulb: 0.38, pulses: 1.5, width: 0.07 }, speed: 0.75,
    },
    orangeLabel: {
      about: 'A warm orange circular label pulses outward with a bold double ring and no lamps.',
      colors: ['#ff8800', '#e85600', '#ffc247', '#fff4cc'],
      params: { radius: 1.65, fill: 0.8, width: 0.082, pulses: 4, twist: 0 },
      glow: 1.15,
      parts: { lamps: { off: true }, echo: { colors: '#ff7b00' } },
    },
    overlappingHalos: {
      about: 'Violet and cyan dots pulse in a widening circle as their soft halos overlap.',
      colors: ['#8a55ff', '#4630bd', '#18d5ff', '#e9faff'],
      params: { radius: 1.55, count: 12, bulb: 0.38, pulses: 3, twist: 0, width: 0.03 },
      speed: 0.8, glow: 1.25,
      parts: { centre: { off: true }, rim: { colors: '#483a9b' }, echo: { off: true }, lamps: { size: 1.82 } },
    },
    globeLights: {
      about: 'Ten luminous warm globe bulbs pulse sequentially along a faint brass ring.',
      colors: ['#ffbf47', '#d47a1e', '#ffe082', '#fffdf2'],
      params: { radius: 2.35, count: 10, bulb: 0.38, pulses: 4, twist: 0, width: 0.028 },
      glow: 1.2,
      parts: { centre: { off: true }, echo: { off: true }, rim: { colors: '#9c6e2e' } },
    },
    gigglePulse: {
      about: 'A bright golden circle of round bulbs pulses in quick, bouncy beats like a laugh.',
      colors: ['#ffc531', '#ff6a3d', '#fff27a', '#fffbea'],
      params: { radius: 1.8, count: 12, bulb: 0.38, pulses: 4, twist: 0, width: 0.055 },
      speed: 1.5, glow: 1.5, intensity: 1.1,
      parts: { centre: { off: true }, echo: { colors: '#ffdd70' } },
    },
    haloDot: {
      about: 'A single bright dot pulses at the centre with one soft rose halo expanding around it.',
      colors: ['#ff5fb0', '#7a1fa8', '#ffd1e8', '#ffffff'],
      params: { radius: 1.5, count: 8, fill: 0.52, width: 0.085, pulses: 4, twist: 0 },
      speed: 0.9, glow: 1.5,
      parts: { echo: { off: true }, lamps: { off: true } },
    },
  },
  build: fx => draw(fx, false),
  reduced: fx => draw(fx, true),
});
