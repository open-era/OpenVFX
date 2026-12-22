import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { smokeMirror } from '../../shapes/smoke-mirror.ts';

type Controls = 'count' | 'height' | 'spread' | 'width' | 'curl' | 'lean' | 'depth' | 'ripple' | 'swell';

function drift(fx: Fx<Controls>, reduced: boolean): void {
  const { count, height, spread, width, curl, lean, depth, ripple, swell } = fx.p;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.22, 0.89], [0.68, 0], [1, 0]) };
  const offset = fx.rand.range(0, TAU);
  const time = (u: number): number => reduced ? 0.18 * Math.sin(TAU * u) : TAU * u;

  for (let i = 0; i < n; i++) {
    const lane = i / (n - 1) - 0.5;
    const phase = offset + i * 2.4;
    const reach = height * (1 - 0.33 * Math.abs(lane) + 0.04 * Math.sin(phase));
    const z = lane * 0.72 * spread * k;
    for (const mirror of [1, 0]) {
      fx.shape(smokeMirror, {
        // Stand smoke plumes upright across Z while reflections lie flat on the y = 0 water plane.
        name: mirror ? 'reflection' : 'smoke',
        facing: mirror ? 'floor' : 'upright',
        pos: [0, mirror ? 0.02 : 0, z],
        size: 2.4 * k, close,
        color: mirror ? 'secondary' : 'primary', color2: mirror ? 'primary' : 'secondary', color3: 'accent',
        glow: mirror ? 0.04 : 0.14, alpha: flat ? 1 : mirror ? 0.84 : 0.92,
        p: {
          root: lane * spread - lean * 0.3, height: reach, width, curl, lean,
          phase, time, depth: mirror ? depth : 1, ripple: reduced ? ripple * 0.3 : ripple, mirror,
        },
      });
    }
  }

  // A few skimming highlights locate the surface without drawing a solid floor.
  for (let j = 0; j < 7; j++) {
    const at = j === 0 ? 0 : (j % 2 === 0 ? 1 : -1) * (0.2 + j * 0.063);
    const y = j === 0 ? 0 : -0.048 * j;
    const half = (j === 0 ? 1.38 : 0.17 + 0.055 * (j % 3)) * spread;
    fx.ribbon({
      name: 'waterline', close: { size: close.size, alpha: keys([0, 1], [0.3, 1], [0.61, 0], [1, 0]) },
      head: 1, tail: 0, color: ['secondary', 'accent', 'primary'],
      width: (j === 0 ? 0.067 : 0.045) * k * swell, alpha: flat ? 1 : 0.86,
      taper: s => Math.sin(Math.PI * s),
      path: (s, u) => {
        const drift = Math.sin(time(u) + j * 2.3 + offset);
        return [k * (at * spread * 1.9 + half * (2 * s - 1) * (1 + 0.16 * drift) + 0.1 * drift - lean * 0.72),
          k * (y + 0.018 * swell * Math.sin(s * 4 + j + time(u))),
          k * (j === 0 ? 0 : (j % 2 === 0 ? 1 : -1) * 0.14 * j)];
      },
    });
  }
  fx.sound('wind' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'smoke.reflected-trails',
  title: 'Reflected smoke trails',
  category: 'smoke',
  use: 'Place at the waterline to mirror gently curling smoke in a quiet lake or harbour.',
  find: {
    en: ['calm smoke trails reflecting below', 'smoke mirrored on water', 'wisps over a still lake', 'rippling smoke reflection'],
    zh: ['平静水面上的烟雾倒影', '袅袅轻烟', '湖面映照烟缕', '烟迹倒影'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: 6, release: 0.85,
  extent: 2.4, extentMax: 2.55, kind: 'reflect', objects: [], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of separate smoke trails and matching reflections.' },
    height: { default: 0.88, min: 0.56, max: 0.95, about: 'Height of the tallest trail as a share of the frame radius.' },
    spread: { default: 0.96, min: 0.62, max: 1.18, about: 'Horizontal separation of the outer trails.' },
    width: { default: 0.154, min: 0.09, max: 0.21, about: 'Thickness of the folding smoke.' },
    curl: { default: 0.108, min: 0.035, max: 0.15, about: 'Sideways reach of each slow curl.' },
    lean: { default: 0.16, min: -0.21, max: 0.24, about: 'Lean the plume tops left or right in a breeze.' },
    depth: { default: 0.82, min: 0.44, max: 1, about: 'Vertical length of the reflection relative to the smoke.' },
    ripple: { default: 0.035, min: 0.008, max: 0.08, about: 'Sideways displacement of the reflected wisps by waves.' },
    swell: { default: 1, min: 0.6, max: 1.9, about: 'Thickness and undulation of surface highlights.' },
  },
  variants: {
    glassLake: { about: 'Long, nearly straight wisps mirror almost perfectly in still water.', params: { count: 2, curl: 0.045, ripple: 0.008, depth: 1, lean: 0.02 }, speed: 0.65 },
    lowMist: { about: 'Broad low smoke hangs over a shallow band of broken reflections.', params: { count: 5, height: 0.57, width: 0.2, depth: 0.52, spread: 1.15 } },
    crosswind: { about: 'Narrow trails bend left above a choppy surface.', params: { lean: -0.21, width: 0.105, ripple: 0.078, swell: 1.75, curl: 0.145 }, speed: 1.35 },
  },
  build(fx) { drift(fx, false); },
  reduced(fx) { drift(fx, true); },
});
