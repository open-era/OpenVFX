import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewPane, glassRunner } from '../../shapes/glass-runner.ts';

type Controls = 'count' | 'radius' | 'rise' | 'trail' | 'wander' | 'beads' | 'shine';

function sheet(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { count, radius, rise, trail, wander, beads, shine } = fx.p as Record<Controls, number>;
    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    const close = { size: keys([0, 1], [0.35, 0.65], [0.78, 0]) };
    const pull = Math.tanh(fx.look.gravity) / Math.tanh(1);
    const drift = 0.32 * Math.tanh(fx.look.wind / 12);
    const flat = fx.look.solid > 0;
    const cool = flat && !fx.recoloured('drops');
    const seed = fx.rand.next();
    // Surface tension pins the fine dew in place even when the element lifts airborne particles.
    fx.shape(dewPane, {
      name: 'dew', size: 2.85, color: 'accent', color2: flat && !fx.recoloured('dew') ? 'accent' : 'secondary', color3: 'core',
      p: { count: Math.round(beads * Math.sqrt(fx.intensity)), phase: seed, radius: radius * 0.52 },
      close: { p: { shrink: keys([0, 1], [0.6, 0]) }, alpha: keys([0, 1], [0.45, 1], [0.64, 0]) },
    });
    for (let i = 0; i < n; i++) {
      const phase = (seed + i * 0.381966 + fx.rand.next() * 0.075) % 1;
      const x = 5.15 * ((i + 0.24 + fx.rand.next() * 0.52) / n - 0.5);
      const span = rise * (0.62 + 0.38 * fx.rand.next()) * (calm ? 0.22 : 1);
      const offset = (fx.rand.next() - 0.5) * (5.1 - span);
      const r = radius * (0.58 + 0.55 * fx.rand.next());
      const bend = fx.rand.next() * 6.2831853;
      const age = (u: number) => (phase + u) % 1;
      const swell = (u: number) => {
        const t = age(u);
        return Math.min(1, t / 0.14, (1 - t) / 0.16);
      };
      // A contact line sticks twice on the way up. Sample its past positions for the wet track.
      const path = (t: number): [number, number] => {
        const f = t - 0.058 * Math.sin(t * 12.56637);
        const y = span * (f - 0.5);
        return [x + drift * f + wander * Math.sin(bend + y * 2.8), offset + y * pull];
      };
      const moving = (u: number) => 0.5 - 0.5 * Math.cos(age(u) * 12.56637);
      fx.ribbon({
        name: 'tracks', segments: 14, close: { size: keys([0, 1], [0.32, 0.45], [0.55, 0]), alpha: keys([0, 1], [0.34, 1], [0.56, 0]) },
        path: (s, u) => path(Math.max(0, age(u) - (1 - s) * trail)),
        width: u => r * (flat ? 0.92 : 0.78) * swell(u), taper: s => Math.sqrt(s) * (0.77 + 0.23 * s + 0.16 * Math.sin(19 * s + bend)),
        color: flat ? ['secondary', 'accent', 'accent'] : ['secondary', 'accent', 'primary'], alpha: flat ? 1 : 0.76,
      });
      fx.shape(glassRunner, {
        name: 'drops', pos: u => path(age(u)), close,
        size: [u => r * swell(u), u => r * swell(u) * (1.03 + 0.56 * moving(u))],
        rot: pull < 0 ? Math.PI : 0, color: cool ? 'accent' : 'primary', color2: cool ? 'accent' : 'secondary', color3: 'core',
        p: { pull: u => 0.2 + 0.68 * moving(u), shine },
      });
    }
    fx.sound('rain', { loop: true, volume: 0.22 + 0.018 * count });
  };
}

export default defineEffect({
  id: 'water.upward-glass-rain', title: 'Raindrops sliding up glass', category: 'water',
  use: 'Centre on a windscreen or window when a gust or reversed gravity draws rain up the glass.',
  find: {
    en: ['raindrops sliding upward glass', 'reverse rain on window', 'water beads climbing a windshield', 'upward rivulets on lens'],
    zh: ['雨滴沿玻璃向上滑动', '车窗雨水倒流', '挡风玻璃上的水珠上升', '镜头雨滴逆流'],
  },
  events: ['weather.rain'], timing: 'loop', duration: 3, release: 0.55, elemental: true,
  extent: 3.1, extentMax: 3.35, kind: 'drops', objects: [],
  params: {
    count: { default: 6, min: 3, max: 7, about: 'Number of drops sliding across the pane.' },
    radius: { default: 0.27, min: 0.18, max: 0.33, about: 'Half-width of the largest beads of water.' },
    rise: { default: 4.45, min: 2.2, max: 5, about: 'Distance the fastest drop climbs in a cycle.' },
    trail: { default: 0.32, min: 0.13, max: 0.52, about: 'Fraction of a cycle a wet track stays on the glass.' },
    wander: { default: 0.07, min: 0.01, max: 0.19, about: 'Sideways meander of each rivulet.' },
    beads: { default: 12, min: 5, max: 19, about: 'Small stationary droplets clinging to the pane.' },
    shine: { default: 1, min: 0.28, max: 1.6, about: 'Strength of the window reflections on the beads.' },
  },
  variants: {
    headwind: { about: 'Fast, narrow streaks race up a moving windscreen.', speed: 1.6, params: { count: 7, trail: 0.5, wander: 0.02, radius: 0.19 } },
    condensation: { about: 'A few heavy drops creep through a mist of smaller beads.', speed: 0.58, params: { count: 3, beads: 19, radius: 0.31, rise: 2.6 } },
    moonlit: { about: 'Silver blue droplets trace crooked paths over a night window.', colors: ['#7ebfff', '#344989', '#adcfff'], params: { wander: 0.18, radius: 0.28, trail: 0.43, beads: 6 } },
    mistLines: {
      about: 'Pale vapour lines drift up the glass in place of the heavy liquid drops.',
      colors: { primary: '#3d8fc4', secondary: '#2a6f9e', core: '#a9d9f4' },
      speed: 0.65, glow: 2, brightness: 1.1,
      params: { count: 7, radius: 0.25, rise: 4.9, trail: 0.52, wander: 0.05, beads: 10, shine: 0.35 },
      parts: { drops: { off: true }, tracks: { size: 1.15, opacity: 1, brightness: 1.2 }, dew: { opacity: 1, brightness: 1.05 } },
    },
    lightningFlash: {
      about: 'A lightning flash turns the wet pane electric white-blue, every bead and drop glinting at once.',
      colors: ['#3f9eff', '#1b3fb2', '#a9dcff'],
      glow: 2, brightness: 1.1,
      params: { count: 6, beads: 19, radius: 0.32, shine: 1.55, trail: 0.46 },
      parts: { dew: { brightness: 1.15 }, drops: { brightness: 1.1 } },
    },
  },
  build: sheet(false), reduced: sheet(true),
});
