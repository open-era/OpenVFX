import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'radius' | 'spacing' | 'travel' | 'arrival' | 'arm' | 'weight' | 'rebound';
const duration = 1.65;
const unit = (x: number): number => Math.max(0, Math.min(1, x));

function assemble(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, spacing, travel, arrival, arm, weight, rebound } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const inset = 1.52 * r + weight / 2;
    const step = r * spacing;
    const reach = inset + step + arm;
    const release = (u: number) => 1 - ease.smooth(unit((u - 0.7) / 0.2));

    // Two strokes grow from the same mitre and retract towards it on dismissal.
    const strokeEnd = 0.9;
    const stroke = (u: number) => weight * ease.out(unit(u / 0.12)) * release(u);
    for (const horizontal of [true, false]) {
      fx.ribbon({
        name: 'corner', dur: duration * strokeEnd, segments: 4, color: ['secondary', 'primary'], glow: 0,
        path: (s, age) => {
          const u = age * strokeEnd;
          const end = reach * (calm ? 1 : ease.outCubic(unit(u / arrival))) * release(u);
          const along = s * end - (1 - s) * stroke(u) * 0.5;
          return horizontal ? [along, 0] : [0, along];
        },
        width: age => stroke(age * strokeEnd), taper: () => 1,
      });
    }

    // The diagonal clears the junction before the two edge dots close in.
    const dots = [
      ['elbow', 'accent', 0, 0, 0.72, 0.72, 0.62],
      ['across', 'primary', step, 0, 1, 0, 0.88],
      ['upright', 'secondary', 0, step, 0, 1, 1],
    ] as const;
    for (const [name, color, x, y, dx, dy, beat] of dots) {
      const land = arrival * beat;
      const run = travel * fx.rand.range(0.9, 1.08);
      const size = r * fx.rand.range(0.97, 1.03);
      const start = 0.16 * (beat - 0.62);
      const motion = (u: number) => ease.smooth(unit((u - start) / (land - start)));
      const pos = (u: number): [number, number] => {
        const distance = calm ? 0 : run * (1 - motion(u));
        return [inset + x + dx * distance, inset + y + dy * distance];
      };
      const radiusAt = (u: number) => {
        const grow = ease.out(unit((u - start) / (calm ? 0.3 : 0.095)));
        const tap = calm ? 0 : Math.sin(Math.PI * unit((u - land) / 0.15));
        return size * grow * (1 + rebound * tap) * release(u);
      };
      fx.shape(disc, {
        name, pos, color, color2: color, glow: 0.12,
        size: u => radiusAt(u) / 0.8, p: { radius: 0.8, hole: -0.2, bloom: 0.4 },
      });
      fx.sound('hit', { at: land * duration, pitch: 0.85 + beat * 0.65, volume: 0.15 });
    }
  };
}

export default defineEffect({
  id: 'ambient.corner-trio',
  title: 'Three dots meet at a corner',
  category: 'ambient', kind: 'hud', objects: [],
  use: 'Place the elbow at the lower left of a panel to mark confirmation as three small circles slide together inside the corner.',
  find: {
    en: ['three small circles meeting corner', 'three dots converge', 'right angle', 'corner marker', 'L shaped dot cluster', 'geometric panel accent'],
    zh: ['三个小圆在角落汇合', '三点聚拢', '直角标记', '角落圆点', '面板角标'],
  },
  events: ['ui.confirm', 'checkpoint'], timing: 'once', duration,
  center: [0.98, 0.98], extent: 1.42, extentMax: 2.36,
  params: {
    radius: { default: 0.21, min: 0.14, max: 0.28, about: 'Radius of each of the three dots.' },
    spacing: { default: 2.28, min: 2.1, max: 3.05, about: 'Distance between settled centres in dot radii.' },
    travel: { default: 1.12, min: 0.55, max: 1.52, about: 'How far the dots slide towards the elbow.' },
    arrival: { default: 0.46, min: 0.32, max: 0.58, about: 'Fraction of the play before the last dot lands.' },
    arm: { default: 0.57, min: 0.28, max: 1.04, about: 'Length of each corner stroke beyond the last centre.' },
    weight: { default: 0.105, min: 0.055, max: 0.16, about: 'Thickness of the two strokes at the corner.' },
    rebound: { default: 0.16, min: 0.04, max: 0.32, about: 'Extra fraction of the radius on landing.' },
  },
  variants: {
    compact: { about: 'A tight, fast tuck for a small menu confirmation.', params: { radius: 0.16, travel: 0.6, arm: 0.33 }, speed: 1.35 },
    blueprint: { about: 'Long fine guides and separated blue dots for a diagram.', colors: ['#29bbef', '#5274ed', '#36dfcd'], params: { spacing: 3, weight: 0.06, arm: 1 } },
    buttons: { about: 'Three bold bouncing buttons without the corner strokes for a playful panel.', parts: { corner: { off: true } }, params: { radius: 0.27, rebound: 0.3, arrival: 0.38 } },
    sundial: {
      about: 'Glowing coloured dots drift slowly across long thin dial arms like sun spots marking the hours.',
      colors: ['#ffb347', '#ff6a3d', '#57e6ff'],
      glow: 1.6,
      speed: 0.55,
      params: { radius: 0.17, spacing: 2.95, travel: 1.48, arrival: 0.58, arm: 1.04, weight: 0.055, rebound: 0.04 },
    },
  },
  build: assemble(false), reduced: assemble(true),
});
