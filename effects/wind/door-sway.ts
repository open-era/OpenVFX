import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { doorFrame, doorLight, swingingDoor } from '../../shapes/wind-door-sway.ts';

type Param = 'ajar' | 'swing' | 'beats' | 'panels' | 'trim' | 'inset' | 'knob' | 'spill' | 'curl';

function doorway(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { ajar, swing, beats, panels, trim, inset, knob, spill, curl } = fx.p as Record<Param, number>;
    const phase = fx.rand.angle();
    const cycles = calm ? 1 : Math.round(beats);
    const force = (calm ? 0.16 : 1) * Math.min(1.15, Math.sqrt(fx.intensity));
    const swingAt = (u: number) => {
      const t = u * TAU * cycles + phase;
      const gust = 0.85 * Math.sin(t) + 0.15 * Math.sin(2 * t - 0.74);
      return ajar + swing * force * gust * (0.89 + 0.11 * Math.cos(TAU * u + phase));
    };
    const depth = (u: number) => 0.18 * Math.sin(swingAt(u));
    const latch = (u: number) => -0.435 + 0.87 * Math.cos(swingAt(u)) / (1 - depth(u));
    const close = { size: keys([0, 1], [0.1, 0.97], [0.54, 0]) };
    const size: [number, number] = [1.65, 1.65];
    fx.shape(doorLight, {
      name: 'spill', size, color: 'core', color2: 'accent', color3: 'primary', close,
      p: { latch, reach: u => spill * (0.36 + 0.64 * Math.sin(swingAt(u))) },
    });
    fx.shape(doorFrame, {
      name: 'frame', size, color: 'primary', color2: 'secondary', color3: 'accent', close, p: { trim },
    });
    fx.shape(swingingDoor, {
      name: 'door', size, color: 'primary', color2: 'secondary', color3: 'accent', close,
      p: { latch, depth, panels: Math.round(panels), inset, knob },
    });
    // Slender gusts leak through the gap before the leaf catches up with them.
    for (let i = 0; i < 2; i++) {
      const offset = phase / TAU + 0.17 + i * 0.35;
      const pass = (u: number) => (cycles * u + offset) % 1;
      const level = fx.rand.range(-0.52, -0.3) + 0.36 * i;
      fx.ribbon({
        name: 'draft', segments: 28, color: ['secondary', 'accent', 'core'],
        path(s, u) {
          const t = pass(u);
          const start = 1.65 * (0.72 * latch(u) + 0.28 * 0.435);
          const x = start + (0.3 * t + 0.82 * s) * (calm ? 0.55 : 1);
          return [x, level + curl * (0.5 + s) * Math.sin(TAU * (0.9 * s - t * 0.42))];
        },
        taper: s => Math.sin(Math.PI * s), width: u => 0.089 * Math.sin(Math.PI * pass(u)) * (calm ? 0.5 : force),
        close: { size: keys([0, 1], [0.27, 0]), alpha: keys([0, 1], [0.21, 1], [0.28, 0]) },
      });
    }
    fx.sound('whoosh', { loop: true, volume: 0.075 });
  };
}

export default defineEffect({
  id: 'wind.door-sway', title: 'Door swaying gently in a draft', category: 'wind',
  use: 'Centre on a doorway to rock an unlatched door back and forth as a soft draft passes through.',
  find: {
    en: ['door swaying gently in draft', 'ajar door swinging on hinges', 'breeze moving an unlatched door', 'creaking door rocking back and forth'],
    zh: ['门在微风中轻轻摆动', '虚掩的门来回晃动', '穿堂风吹动门扇', '门缝透光'],
  },
  events: ['weather.storm'], kind: 'lightcast', objects: ['frame', 'door'],
  timing: 'loop', duration: 6, attack: 0, release: 0.65, extent: 1.7, extentMax: 1.85,
  params: {
    ajar: { default: 0.86, min: 0.69, max: 1.01, about: 'Resting hinge angle in radians.' },
    swing: { default: 0.23, min: 0.09, max: 0.32, about: 'Angular travel on either side of the resting angle.' },
    beats: { default: 2, min: 1, max: 3, about: 'Number of complete swings per loop.' },
    panels: { default: 2, min: 1, max: 4, about: 'Number of raised panels on the door.' },
    trim: { default: 0.09, min: 0.06, max: 0.145, about: 'Width of the moulding around the opening.' },
    inset: { default: 0.135, min: 0.09, max: 0.24, about: 'Margin between the panels and the stile.' },
    knob: { default: 0.054, min: 0.038, max: 0.075, about: 'Radius of the round door knob.' },
    spill: { default: 0.23, min: 0.15, max: 0.29, about: 'Reach of the light across the threshold.' },
    curl: { default: 0.085, min: 0.035, max: 0.19, about: 'Height of each ripple in the air escaping the gap.' },
  },
  variants: {
    attic: { about: 'A narrow, barely moving attic door lit by a candle.', speed: 0.76,
      colors: ['#bc6d39', '#472139', '#ffbc5a', '#fff7ba'], params: { panels: 3, ajar: 0.69, swing: 0.12, beats: 1, trim: 0.065 } },
    crosswind: { about: 'A strong crosswind rocks a wide open door and curls around its edge.',
      params: { swing: 0.32, beats: 3, curl: 0.18, ajar: 0.97, panels: 1, spill: 0.29 }, hue: 90 },
    moonlit: { about: 'Cool moonlight spills past a heavy four-panel door in a quiet hallway.',
      colors: ['#6576ab', '#232447', '#8bcafa', '#cbfaff'], params: { trim: 0.14, panels: 4, inset: 0.2, beats: 1, spill: 0.27 } },
  },
  build: doorway(false), reduced: doorway(true),
});
