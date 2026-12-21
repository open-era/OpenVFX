import { defineEffect, ease, fall } from '../../core/index.ts';

export default defineEffect({
  id: 'ice.crossing-frost-arcs',
  title: 'Crossing frost arcs',
  category: 'ice',
  use: 'Place at the point where two frost blades cross to mark a double ice strike.',
  find: {
    en: ['two frost arcs cross ice', 'crossed ice crescents', 'double frost slash', 'icy X strike', 'twin freezing blades'],
    zh: ['双冰弧交叉', '冰霜十字斩', '双刃冰斩', '交叉冰痕'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 0.92,
  extent: 2.15,
  extentMax: 2.85,
  kind: 'trace',
  objects: [],
  elemental: true,
  params: {
    reach: { default: 1.94, min: 1.25, max: 2.45, about: 'Distance from the crossing to the ends of each blade.' },
    angle: { default: 0.72, min: 0.5, max: 0.9, about: 'Tilt of each stroke from the horizontal in radians.' },
    bend: { default: 0.32, min: 0.14, max: 0.46, about: 'How deeply the tips curve down from the crossing.' },
    width: { default: 0.3, min: 0.15, max: 0.4, about: 'Thickness of each ice blade at its widest point.' },
    sweep: { default: 0.3, min: 0.19, max: 0.41, about: 'Seconds for the two cutting edges to travel from tip to tip.' },
    teeth: { default: 7, min: 4, max: 10, about: 'Number of crystalline barbs on each stroke.' },
    barb: { default: 0.34, min: 0.16, max: 0.52, about: 'Length of frost crystals growing out of the trails.' },
    chips: { default: 18, min: 6, max: 32, about: 'Ice fragments thrown outward when the arcs cross.' },
  },
  variants: {
    needle: { about: 'A fast narrow pair of cuts with short teeth for a light strike.', speed: 1.22, params: { width: 0.15, angle: 0.89, bend: 0.18, chips: 8, barb: 0.18 } },
    avalanche: { about: 'Broad, heavily serrated edges shed a shower of splinters for a finishing blow.', params: { reach: 2.32, width: 0.34, angle: 0.56, teeth: 10, barb: 0.5, chips: 32, sweep: 0.38 } },
    moonlit: { about: 'Violet crescents hang in the air without flying debris for a silent ward.', colors: ['#939bff', '#563ba5', '#6df4fb'], speed: 0.8, parts: { chips: { off: true } }, params: { bend: 0.45, teeth: 4, reach: 1.57 } },
  },
  build(fx) {
    const { reach, angle, bend, width, sweep, teeth, barb, chips } = fx.p as Record<
      'reach' | 'angle' | 'bend' | 'width' | 'sweep' | 'teeth' | 'barb' | 'chips', number>;
    const k = Math.sqrt(fx.intensity);
    const impact = sweep * 0.5;
    const life = 0.46 + sweep * 0.74;
    const head = (u: number) => Math.min(1, u * life / sweep);
    const thaw = (u: number) => Math.max(0, (u - 0.58) / 0.42);
    const tail = (u: number) => 0.5 * thaw(u) ** 2;
    const edge = (u: number) => head(u) - tail(u);
    const thick = (u: number) => k * width * (1 - thaw(u)) * (1 + 0.16 * Math.sin(Math.PI * head(u)));
    const taper = (s: number) => Math.sin(s * Math.PI) ** 0.72;
    const count = Math.round(teeth);

    for (const side of [-1, 1]) {
      const tilt = angle + fx.rand.range(-0.045, 0.045);
      const c = Math.cos(tilt), h = Math.sin(tilt);
      // Displace a chord along its normal and swing it through depth, keeping both midpoints at the hit.
      const point = (s: number, offset: number, lift = 0): [number, number, number] => {
        const q = 2 * s - 1;
        const along = reach * k * q;
        const normal = offset - along * bend * q;
        const z = side * 0.44 * along - 0.12 * reach * k * q * q + lift;
        return [side * (c * along + h * normal), -h * along + c * normal, z];
      };
      for (let i = 0; i < count; i++) {
        const s = 0.085 + 0.83 * (i + fx.rand.range(0.12, 0.88)) / count;
        const length = k * barb * fx.rand.range(0.92, 1.52);
        const lean = fx.rand.range(0.022, 0.063);
        const at = s * sweep + 0.018;
        // Melt each tooth just before the retreating blade reaches its root.
        const retreat = 0.58 + 0.42 * Math.sqrt(2 * Math.min(s, 1 - s));
        const dur = life * retreat - at;
        const grow = (u: number) => ease.outCubic(Math.min(1, u * 4)) * (1 - Math.max(0, (u - 0.56) / 0.44) ** 2);
        fx.ribbon({ name: 'rime', segments: 6, at, dur, path: (v, u) => point(s - lean * v * grow(u), -length * v * grow(u), side * 0.09 * length * v * grow(u)),
          width: u => (0.52 * width * k + 0.2 * length) * grow(u), taper: v => Math.min(0.78 + 0.95 * v, 1.32 * (1 - v)),
          color: ['secondary', 'primary', 'accent'], glow: 0.18 });
      }
      const cut = { dur: life, head: edge, tail, taper, path: (s: number) => point(s, 0) };
      fx.ribbon({ ...cut, name: 'blades', width: thick, color: ['primary', 'secondary', 'primary'], glow: 0.1 });
      fx.ribbon({ ...cut, name: 'facets', width: u => 0.66 * thick(u),
        path: (s, u) => point(s, 0.11 * thick(u) * taper(s), 0.05 * thick(u) * taper(s)), color: ['secondary', 'primary', 'accent', 'primary'], glow: 0.28 });
      fx.ribbon({ ...cut, name: 'edge', width: u => 0.21 * thick(u),
        path: (s, u) => point(s, 0.29 * thick(u) * taper(s), 0.1 * thick(u) * taper(s)), color: ['accent', 'core', 'accent'], glow: 0.84 });
    }
    // A six-point ice crystal opens in space at the instant the two tips meet.
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 2;
      const r = k * (width + barb) * (i % 3 === 0 ? 1.22 : 0.75);
      const zDir = i % 2 === 0 ? 0.4 : -0.4;
      fx.ribbon({ name: 'crystal', segments: 3, at: impact, dur: 0.34,
        path: (s, u) => {
          const d = s * r * ease.outCubic(Math.min(1, u * 3)) * (1 - u ** 2);
          return [d * Math.cos(a), d * Math.sin(a), d * zDir];
        }, width: u => width * k * 0.65 * (1 - u), taper: s => 1 - s,
        color: ['core', 'accent', 'primary'], glow: 0.65 });
    }
    fx.sprites({ name: 'chips', at: impact, count: chips * fx.intensity, emit: 0.055, sprite: 'shard',
      from: { shape: 'ring', r: 0.08 * k },
      depthOffset: p => (p.r[3] - 0.5) * 2.2 * k * ease.out(Math.min(1, p.u * 1.4)),
      life: [0.32, 0.59], speed: [2.9 * k, 6.4 * k], drag: 3.8, gravity: 3.2,
      size: [0.046, 0.098], aspect: [1.3, 2.5], sizeOver: fall(0.22), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.45 });
    fx.feel({ at: impact, shake: 0.1 });
    fx.sound('hit', { at: impact, pitch: 1.42 });
  },
});
