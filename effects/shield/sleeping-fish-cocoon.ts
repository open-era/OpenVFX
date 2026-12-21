import { defineEffect, ease, TAU } from '../../core/index.ts';
import { mucusMantle, reefSleeper } from '../../shapes/sleeping-fish-cocoon.ts';

export default defineEffect({
  id: 'shield.sleeping-fish-cocoon',
  title: 'Sleeping fish cocoon',
  category: 'shield',
  use: 'Play at the centre of a resting reef fish as it secretes a protective mucus envelope from mouth to tail.',
  find: {
    en: ['sleeping fish forms slime cocoon', 'parrotfish mucus membrane', 'reef fish sleeping bag', 'protective slime sheath', 'fish seals itself in mucus'],
    zh: ['睡鱼结黏液茧', '鹦嘴鱼睡觉', '鱼的保护膜', '黏液睡袋'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.2, elemental: true,
  extent: 2, extentMax: 2.6,
  kind: 'liquid', objects: ['fish'],
  params: {
    radius: { default: 1.9, min: 1.35, max: 2.5, about: 'Half-size of the drawing around the resting fish.' },
    depth: { default: 0.51, min: 0.46, max: 0.65, about: 'Depth of the pouch as a share of its drawing radius.' },
    rim: { default: 0.026, min: 0.017, max: 0.049, about: 'Thickness of the gathered slime at the rim.' },
    closing: { default: 0.55, min: 0.32, max: 0.68, about: 'Fraction of the play spent spreading the film.' },
    beads: { default: 8, min: 3, max: 16, about: 'Number of glistening droplets caught on the skin.' },
    stripes: { default: 3, min: 1, max: 5, about: 'Number of dark bars across the fish’s back.' },
    breathing: { default: 2.2, min: 1, max: 3.5, about: 'Slow breaths taken while the cocoon closes.' },
  },
  variants: {
    lagoon: { about: 'A broad turquoise pouch with many little pearls of mucus.', colors: ['#31cfbd', '#124993', '#ffbc66'], params: { depth: 0.63, beads: 15, stripes: 5 } },
    fry: { about: 'A small fry quickly wraps itself in a close-fitting film.', scale: 0.72, params: { stripes: 1, depth: 0.46, closing: 0.34, beads: 4 } },
    deepSleep: { about: 'A violet sleeper takes a long breath under a heavy insulating coat.', colors: ['#ae89f8', '#583998', '#89efec'], params: { closing: 0.65, rim: 0.047, breathing: 1.1 } },
  },
  build(fx) {
    const { radius, depth, rim, closing, beads, stripes, breathing } = fx.p as Record<
      'radius' | 'depth' | 'rim' | 'closing' | 'beads' | 'stripes' | 'breathing', number>;
    const phase = fx.rand.next() * TAU;
    const still = fx.reduced ? 0.18 : 1;
    const breath = (u: number) => still * Math.sin(phase + TAU * breathing * u);
    const size = (u: number) => radius * ease.outCubic(Math.min(1, u / 0.125)) *
      ease.smooth(Math.min(1, Math.max(0, (0.98 - u) / 0.19)));
    const wrap = (u: number) => Math.max(0, Math.min(1, (u - 0.08) / closing));
    const skin = { depth, rim: rim * Math.sqrt(fx.intensity), beads: Math.round(beads), phase, breath, wrap };
    // Successive cross-sections light up around the advancing lip. The back arc
    // draws behind the sleeper and the near arc catches light in front of it.
    const count = Math.round(beads);
    const sections = 8 + Math.round(count / 3);
    const wetEdge = (side: number) => {
      if (fx.reduced) return;
      for (let i = 0; i < sections; i++) {
        const t = (i + 0.5) / sections;
        const theta = Math.PI * t;
        const at = Math.max(0.115, 0.08 + closing * (t - 0.095));
        const x = radius * 0.72 * Math.cos(theta);
        const section = radius * depth * Math.sin(theta) * 0.81;
        for (const latitude of [-1.1, -0.44, 0.44, 1.1]) {
          const y = section * Math.sin(latitude);
          const z = side * section * 0.85 * Math.cos(latitude);
          const lip = x + z * 0.13;
          fx.sprites({
            name: 'membrane', sprite: 'mote', count: 1, at: at * 3.2, life: closing * 0.64,
            from: { shape: 'point', at: [lip, y] },
            flight: { from3d: { shape: 'sphere', at: [lip, y, z], r: section * 0.018 } },
            speed: 0, drag: 12, size: radius * Math.sqrt(skin.rim * 0.026) * (1.2 + Math.abs(latitude)) / fx.look.chunk,
            color: y > 0 ? 'primary' : 'accent', glow: 0.18,
            sizeOver: u => Math.sin(Math.PI * u),
          });
        }
      }
    };
    wetEdge(-1);
    fx.shape(reefSleeper, {
      name: 'fish', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { breath, stripes, phase: phase * 0.035 },
    });
    fx.shape(mucusMantle, {
      name: 'membrane', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.1, p: skin,
    });
    fx.shape(mucusMantle, {
      name: 'dew', size, color: 'accent', color2: 'core', glow: 0.2, p: { ...skin, shine: 1 },
    });
    wetEdge(1);
    // Pearls wet the two flanks in sequence as the film travels back from the mouth.
    for (let i = 0; i < count; i++) {
      const theta = Math.PI * (i + 0.5) / count;
      const x = radius * 0.72 * Math.cos(theta);
      const section = radius * depth * Math.sin(theta) * 0.83;
      const lean = 0.52 + fx.rand.next() * 0.49;
      const y = section * Math.cos(lean) * (i % 2 ? -1 : 1);
      const z = section * Math.sin(lean) * 0.9;
      const start = Math.max(0.125, 0.08 + closing * theta / Math.PI);
      const pearl = radius * skin.rim * (0.85 + fx.rand.next() * 0.5);
      for (const side of [-1, 1]) {
        fx.sprites({
          name: 'dew', sprite: 'mote', count: 1, at: start * 3.2, life: (0.81 - start) * 3.2,
          from: { shape: 'point', at: [x, side * y] },
          flight: { from3d: { shape: 'sphere', at: [x, side * y, side * z], r: pearl * 0.12 } },
          speed: 0, drag: 12, size: pearl, color: side > 0 ? 'core' : 'accent', glow: 0.2,
          sizeOver: u => ease.smooth(Math.min(1, u * 8, (1 - u) * 6)),
        });
      }
    }
    fx.sound('pop', { at: (closing + 0.08) * 3.2, pitch: 0.76, volume: 0.22 });
  },
});
