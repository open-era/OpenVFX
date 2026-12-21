import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { pierTimber, pilingScroll, tidalFog } from '../../shapes/pier-post-mist.ts';

const turn = Math.PI * 2;

export default defineEffect({
  id: 'ambient.pier-post-mist',
  title: 'Mist curling around pier posts',
  category: 'ambient',
  use: 'Place at the waterline of a dock to let sea mist roll between and around its pilings.',
  find: {
    en: ['mist curling around pier posts', 'sea fog swirling around dock pilings', 'harbor mist', 'low fog between mooring posts'],
    zh: ['雾气缭绕码头木桩', '海雾绕过栈桥桥桩', '港湾薄雾', '水面雾气'],
  },
  events: ['weather.fog'], kind: 'vapour', objects: ['pilings'],
  timing: 'loop', duration: 6, release: 0.85,
  center: [0, 0.85], extent: 2.65, extentMax: 3.45,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of timber pilings catching the mist.' },
    span: { default: 1.37, min: 1.12, max: 1.74, about: 'Half the distance between the outer posts.' },
    height: { default: 2.14, min: 1.78, max: 2.68, about: 'Height of the nearest post above the water.' },
    girth: { default: 0.32, min: 0.23, max: 0.41, about: 'Thickness of the timber and its rope binding.' },
    reach: { default: 1.06, min: 0.84, max: 1.33, about: 'Horizontal reach of each mist tongue.' },
    thickness: { default: 1, min: 0.62, max: 1.36, about: 'Thickness of the bank and its rolling crests.' },
    curl: { default: 0.93, min: 0.7, max: 1.12, about: 'Radius of the hollow curl at the end of each tongue.' },
    drift: { default: 0.93, min: 0.35, max: 1.35, about: 'Distance the eddies travel in each tide cycle.' },
  },
  variants: {
    breakwater: { about: 'Four close pilings break up a deep bank of rolling fog.', params: { count: 4, thickness: 1.31, height: 2.56, span: 1.66, girth: 0.29 } },
    lowTide: { about: 'Two tall, exposed posts stand in slow wisps of morning mist.', speed: 0.72, params: { count: 2, height: 2.68, thickness: 0.67, drift: 0.48, span: 1.16 } },
    squall: { about: 'A crosswind pulls tight curls out into long, fast streamers.', speed: 1.5, params: { reach: 1.32, curl: 0.74, drift: 1.34, height: 1.84 } },
  },
  build(fx) {
    const { count, span, height, girth, reach, thickness, curl, drift } = fx.p as Record<
      'count' | 'span' | 'height' | 'girth' | 'reach' | 'thickness' | 'curl' | 'drift', number>;
    const n = Math.round(count);
    const motion = fx.reduced ? 0.16 : 1;
    const breeze = motion * drift;
    const weight = Math.sqrt(fx.intensity);
    const seed = fx.rand.range(0, turn);
    const close = { size: fall(0, ease.out) };
    const clear = { size: fall(0.14, ease.out) };
    const phase = (u: number) => seed + (fx.reduced ? 0.24 * Math.sin(turn * u) : turn * u);
    const bank = span + 1.15 * reach;
    fx.shape(tidalFog, {
      name: 'fogBank', pos: [0, height * 0.34], size: [bank, 0.75 * thickness * weight],
      color: 'secondary', color2: 'primary', close: clear,
      p: { phase, drift: breeze },
    });
    const ripples: { x: number; foot: number; r: number; depth: number; offset: number }[] = [];
    const recede = keys([0, 1], [0.3, 0.5], [0.67, 0], [1, 0]);
    // Stagger the feet in depth. Each eddy straddles the timber: its back is
    // occluded while the lower lip crosses the grain on the near side.
    for (let i = 0; i < n; ++i) {
      const f = i / (n - 1);
      const x = (2 * f - 1) * span;
      const depth = 1 - 0.24 * f;
      const foot = (f - 0.5) * 0.43;
      const h = height * depth * fx.rand.range(0.92, 1.04);
      const r = girth * depth;
      const offset = fx.rand.range(-0.46, 0.46) - 2.6 * f;
      const tide = (u: number) => phase(u) + offset;
      const y = foot + h * fx.rand.range(0.33, 0.51);
      const swell = fx.rand.range(0.76, 1.04);
      const grain = fx.rand.range(0, 16);
      fx.shape(tidalFog, {
        name: 'backwash', size: [reach * depth, 0.39 * thickness * weight],
        pos: u => [x - r * 0.46, y + 0.1 + 0.11 * breeze * Math.sin(tide(u))],
        color: 'primary', color2: 'accent', p: { phase: tide, drift: breeze }, close,
      });
      fx.shape(pierTimber, {
        name: 'pilings', pos: [x, foot + 0.48 * h], size: [r, h * 0.55],
        color: 'secondary', color2: 'primary', color3: 'core', p: { grain }, close,
      });
      ripples.push({ x, foot, r, depth, offset });
      fx.shape(pilingScroll, {
        name: 'curls', size: [reach * depth * swell, depth * 0.73 * swell],
        pos: u => [x + 0.1 * breeze * Math.sin(tide(u)), y + 0.092 * breeze * Math.cos(2 * tide(u))],
        color: 'primary', color2: 'accent', color3: 'core', close: clear,
        p: { phase: tide, width: thickness * weight, curl: u => curl * (0.92 + 0.085 * breeze * Math.cos(tide(u))), drift: breeze },
      });
    }
    // Paint the continuous water surface together, in front of all the posts.
    for (const { x, foot, r, depth, offset } of ripples) {
      for (let j = 0; j < 3; ++j) {
        const side = j === 1 ? -1 : 1;
        const wave = (u: number) => (phase(u) + offset) * 2 + j * 2.1;
        fx.ribbon({
          name: 'ripples', segments: 20, close: { size: recede, alpha: recede }, head: 1, tail: 0,
          path: (s, u) => {
            const a = 1.05 * Math.PI * (s - 0.5) + 0.39 * side;
            const radius = (r + 0.18 * depth * (j + 1)) * (1 + 0.12 * breeze * Math.sin(wave(u)));
            return [x + radius * Math.sin(a), foot + 0.084 * depth - 0.17 * radius * Math.cos(a) - j * 0.085 * depth + 0.017 * breeze * Math.cos(5 * a - wave(u))];
          },
          taper: s => Math.sin(Math.PI * s), width: (0.093 - j * 0.017) * depth * weight,
          color: j === 1 ? ['primary', 'secondary', 'primary'] : ['secondary', 'accent', 'core'],
        });
      }
    }
    fx.sound('whoosh', { loop: true, volume: 0.1, pitch: 0.51 });
  },
});
