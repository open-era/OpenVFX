import { defineEffect, ease, keys } from '../../core/index.ts';
import { sugarHex } from '../../shapes/sugar-hex.ts';

type Controls = 'count' | 'radius' | 'pitch' | 'arch' | 'joinTime' | 'grains' | 'glint' | 'bond';

export default defineEffect({
  id: 'pickup.sugar-hex-chain',
  title: 'Glittering sugar hexagons',
  category: 'pickup',
  use: 'Center on a completed candy match to link six-sided sugar tiles in a sparkling chain from left to right.',
  find: {
    en: ['glittering sugar hexagons linking up', 'sparkling hex candy chain', 'six sided sugar crystals', 'sweets match combo'],
    zh: ['闪闪发光的六边形糖块连成一串', '六角糖晶连线', '糖果连消', '砂糖闪光'],
  },
  events: ['pickup.gem', 'pickup.item'],
  timing: 'once', duration: 1.55, extent: 2.85, extentMax: 5.1,
  kind: 'glints', objects: ['tiles'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of six-sided sweets in the chain.' },
    radius: { default: 0.46, min: 0.34, max: 0.55, about: 'Distance from a tile center to its furthest corner.' },
    pitch: { default: 2.12, min: 1.87, max: 2.55, about: 'Distance between tiles in tile radii.' },
    arch: { default: 0.62, min: 0.1, max: 1.35, about: 'Height of the arch above the two ends in effect units.' },
    joinTime: { default: 0.54, min: 0.3, max: 0.76, about: 'Seconds it takes the link to reach the last sweet.' },
    grains: { default: 10, min: 4, max: 22, about: 'Number of loose sugar grains shaken off each sweet.' },
    glint: { default: 0.68, min: 0.36, max: 1, about: 'Radius of a glint relative to the sweet.' },
    bond: { default: 0.28, min: 0.14, max: 0.48, about: 'Thickness of each sugar bridge in tile radii.' },
  },
  variants: {
    honey: { about: 'Three fat honey drops snap together for a short match.', colors: ['#ffb52f', '#a93e15', '#fff78c'], params: { count: 3, radius: 0.55, joinTime: 0.32, arch: 0.24, bond: 0.43 } },
    peppermint: { about: 'A long string of mint sweets glitters slowly in a high arc.', colors: ['#8dffdf', '#008085', '#f9fffc'], params: { count: 7, radius: 0.36, arch: 1.28, joinTime: 0.74 } },
    sherbet: { about: 'A bright shower of pink and lemon sugar bursts from a loose chain.', colors: ['#ff74af', '#9b2673', '#fff375'], params: { pitch: 2.5, grains: 21, glint: 0.97, arch: 0.16 }, speed: 1.2 },
  },
  build(fx) {
    const { count, radius, pitch, arch, joinTime, grains, glint, bond } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const lean = (fx.rand.next() - 0.5) * r;
    const calm = fx.reduced;
    // Follow a shallow bow in space. The facets and links use its face-on projection.
    const nodes = Array.from({ length: n }, (_, i) => {
      const q = i / (n - 1);
      const t = 2 * q - 1;
      const x = (i - (n - 1) / 2) * pitch * r;
      const y = arch * k * (0.5 - t * t) + t * lean;
      const z = r * Math.sin(t * 2.4);
      return { x, y, z, at: q * joinTime, end: 1.21 + 0.23 * q };
    });
    for (let i = 1; i < n; i++) {
      const a = nodes[i - 1]!;
      const b = nodes[i]!;
      const start = a.at + 0.07;
      const dur = a.end - start - 0.24;
      const travel = b.at - a.at + 0.04;
      // Clip the bridge against the three pairs of parallel faces of the hexagon.
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const inset = 0.81 * r / Math.max(dx, dx * 0.5 + Math.abs(dy) * 0.866);
      const path = (s: number): [number, number] => {
        const t = inset + (1 - 2 * inset) * s;
        return [a.x + t * dx, a.y + t * dy];
      };
      const head = (u: number) => ease.out(Math.min(1, u * dur / travel));
      const width = keys([0, 0], [0.07, 1.25], [0.22, 1], [0.92, 1], [1, 0]);
      fx.ribbon({ name: 'links', at: start, dur, path, head, taper: () => 1, segments: 6,
        width: u => width(u) * bond * r, color: ['secondary', 'accent', 'primary'], glow: 0.28 });
      fx.ribbon({ name: 'links', at: start, dur, path, head, taper: () => 1, segments: 6,
        width: u => width(u) * bond * r * 0.36, color: 'core', glow: 0.6 });
    }
    for (const { x, y, z, at, end } of nodes) {
      const dur = end - at;
      const spin = (fx.rand.next() - 0.5) * (calm ? 0 : 1.4);
      const side = fx.rand.next() > 0.5 ? 1 : -1;
      const lift = r * side * (calm ? 0 : 0.92);
      const settle = (u: number) => (1 - Math.min(1, u * dur / 0.19)) ** 3;
      const scale = keys([0, 0], [0.115 / dur, calm ? 1 : 1.11], [0.2 / dur, 1], [1 - 0.24 / dur, 1], [1, 0]);
      fx.shape(sugarHex, {
        name: 'tiles', at, dur, pos: u => [x, y + lift * settle(u)], rot: u => spin * settle(u),
        size: u => r * scale(u) / 0.9, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { cut: 0.19, shine: u => calm ? -0.38 : -1.2 + u * dur * 3.2, grain: 0.85 },
      });
      fx.field({ name: 'sugar', at: at + 0.085, sprite: 'mote', count: Math.round(grains * fx.intensity),
        from3d: { shape: 'sphere', at: [x, y, z], r: r * 1.12 }, emit: 0.12, life: [0.32, 0.52],
        speed: calm ? 0 : [r * 2.1, r * 4.7], drag: 1.8, gravity: calm ? 0 : 4 * r,
        size: [r * 0.14 / fx.look.chunk, r * 0.24 / fx.look.chunk], sizeOver: keys([0, 0.4], [0.17, 1], [0.64, 0.8], [1, 0]),
        color: ['core', 'accent', 'primary'], glow: 0.62 });
    }
    // Keep the crossed flashes together above all of the crystals and flying sugar.
    for (const { x, y, at } of nodes) {
      const corner = (fx.rand.next() > 0.5 ? 1 : -1) * 0.77;
      const angle = fx.rand.angle();
      const reach = keys([0, 0], [0.21, r * glint * 1.48], [0.45, r * glint], [1, 0]);
      for (const axis of [angle, angle + Math.PI / 2]) {
        fx.ribbon({ name: 'glints', at: at + 0.11, dur: 0.5, segments: 10,
          path: (s, u) => {
            const a = axis + (calm ? 0 : u * 0.6);
            const d = (2 * s - 1) * reach(u);
            return [x + r * corner + d * Math.cos(a), y + r * 0.63 + d * Math.sin(a)];
          },
          width: u => reach(u) * 0.37, taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
          color: ['accent', 'core', 'accent'], glow: 0.82 });
      }
    }
    fx.sound('hit', { at: joinTime + 0.1, volume: 0.25, pitch: 1.65 });
  },
});
