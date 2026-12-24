import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brassFlywheel } from '../../shapes/brass-flywheel.ts';

type Params = 'count' | 'radius' | 'wheel' | 'spokes' | 'rim' | 'spin' | 'depth' | 'dust' | 'wake';

function build(fx: Fx<Params>) {
  const { count, radius, wheel, spokes, rim, spin, depth, dust, wake } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const n = Math.round(count);
  const phase = TAU * fx.rand.next();
  const k = Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.36, 0]) };
  const flat = fx.look.solid > 0;
  const customMetal = fx.recoloured('wheels');
  // Leave space between neighbouring rims even at the narrow ends of a compressed track.
  const clearance = radius * depth * Math.sin(Math.PI / n);
  const fit = Math.min(1, clearance / 0.94);
  const puff = k * Math.sqrt(fit);

  // Grain from the outer rim drifts through the slower, softer dust inside the orbit.
  fx.sprites({
    name: 'dust', sprite: 'puff', rate: dust * 0.38 * fx.intensity, life: [1, 2],
    from: { shape: 'disc', r: radius * 0.86 }, orbit: calm ? 0 : [0.26, 0.86],
    speed: [0.02, 0.16], gravity: 0.12, size: [0.18 * puff, 0.4 * puff],
    sizeOver: keys([0, 0], [0.3, 1], [0.68, 0.84], [1, 0]), alpha: flat ? 0.18 : 0.52,
    color: ['secondary', 'gold', 'secondary'], glow: 0, close,
  });
  fx.sprites({
    name: 'grit', sprite: 'mote', rate: dust * fx.intensity, life: [0.6, 1],
    from: { shape: 'ring', r: radius * 0.93 }, orbit: calm ? 0 : [0.75, 1.68],
    speed: [-0.46, 0.39], gravity: 0.28, size: [0.035 * k, 0.085 * k],
    sizeOver: keys([0, 0], [0.23, 1], [0.54, 0.89], [1, 0]),
    color: ['core', 'gold', 'accent'], glow: 0.32, close,
  });

  for (let i = 0; i < n; i++) {
    const start = phase + TAU * i / n;
    const axle = TAU * fx.rand.next();
    const turn = (u: number) => start + (calm ? 0 : TAU * u);
    const track = (a: number): [number, number] => [radius * Math.cos(a), radius * depth * Math.sin(a)];
    const size = wheel * fit * (i === 0 ? 1.09 : 0.84 + 0.14 * fx.rand.next());
    const teeth = Math.round(spokes);
    // Travel by whole spoke pitches so the wheel has exactly the same face across the loop seam.
    const roll = Math.round(spin * teeth) * TAU / teeth;
    fx.ribbon({
      name: 'wake', segments: 22, width: 0.135 * k,
      path: (s, u) => track(turn(u) - (1 - s) * wake * TAU / n),
      taper: s => Math.sqrt(s), color: ['secondary', 'accent', 'gold'], glow: 0.22,
      close: { size: keys([0, 1], [0.48, 0]), alpha: keys([0, 1], [0.12, 0.95], [0.48, 0]) },
    });
    fx.shape(brassFlywheel, {
      name: 'wheels', pos: u => track(turn(u)), size: u => size * (1 - 0.12 * Math.sin(turn(u))),
      color: customMetal ? (i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent') : 'gold',
      color2: 'secondary', color3: 'core', glow: 0,
      p: { angle: u => axle - (calm ? 0 : roll * u), spokes: teeth, gauge: rim },
      close: { size: keys([0, 1], [0.15, 1.04], [0.74, 0]) },
    });
  }
  fx.sound('hit', { volume: 0.15, pitch: 1.45 });
}

export default defineEffect({
  id: 'ambient.brass-wheel-orbit', title: 'Brass wheels orbiting in dust', category: 'ambient',
  use: 'Place at the centre of a clockwork ward to send brass flywheels rolling through a halo of dust.',
  find: {
    en: ['brass ringed wheels orbit dust', 'orbiting brass wheels', 'clockwork flywheel aura', 'dusty spinning spoked wheels'],
    zh: ['黄铜轮环绕飞尘', '旋转的双环铜轮', '发条护盾', '尘埃中的辐条轮'],
  },
  kind: 'orbit', objects: [], events: ['buff.defense'],
  timing: 'loop', duration: 4, release: 0.56, extent: 2.5, extentMax: 3.15,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of wheels spaced along the orbit.' },
    radius: { default: 1.43, min: 1.18, max: 1.92, about: 'Horizontal radius of the wheel track.' },
    wheel: { default: 0.77, min: 0.52, max: 0.91, about: 'Size of each double-rimmed wheel.' },
    spokes: { default: 6, min: 4, max: 8, about: 'Number of spokes joining the axle to the rim.' },
    rim: { default: 0.16, min: 0.1, max: 0.21, about: 'Width of the outer brass band relative to the wheel.' },
    spin: { default: 1.5, min: 0.5, max: 2.5, about: 'Wheel turns per orbit, rounded to a whole spoke pitch.' },
    depth: { default: 0.78, min: 0.57, max: 1, about: 'Height of the track as a fraction of its width.' },
    dust: { default: 54, min: 18, max: 98, about: 'Grains shed per second with a softer cloud behind them.' },
    wake: { default: 0.74, min: 0.42, max: 0.95, about: 'Fraction of each gap traced by the trailing arc.' },
  },
  variants: {
    twin: { about: 'Two heavy flywheels roll slowly around a narrow ellipse.', params: { count: 2, wheel: 0.91, depth: 0.57, spin: 0.5, rim: 0.21 }, speed: 0.75 },
    quicksilver: { about: 'Five small silver wheels sweep a full circle at speed.', colors: ['#ccedff', '#35455f', '#76cded', '#ffffff'], params: { count: 5, wheel: 0.54, depth: 1, dust: 24 }, speed: 1.35 },
    sandstorm: { about: 'Wide copper rims cut short wakes through dense red dust.', colors: ['#ffb451', '#9e4026', '#fd7636', '#ffe2ae'], params: { dust: 98, wake: 0.45, spokes: 4, rim: 0.2, radius: 1.76 } },
    dustHalo: { about: 'A thin-rimmed eight-spoke wheel rolls a full circle inside a thick halo of pale dust.', colors: ['#e8d9b0', '#756a52', '#fff1cc', '#ffffff'], params: { count: 2, wheel: 0.91, radius: 1.52, spokes: 8, rim: 0.1, spin: 2.5, depth: 1, dust: 98, wake: 0.95 }, speed: 0.85 },
  },
  build, reduced: build,
});
