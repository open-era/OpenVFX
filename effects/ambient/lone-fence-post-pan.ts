import { defineEffect } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function build(fx: Fx) {
  const { travel, settle, height, width, wire, tufts, relief, sun } = fx.p as
    Record<'travel' | 'settle' | 'height' | 'width' | 'wire' | 'tufts' | 'relief' | 'sun', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * 5;
  const lean = (fx.rand.next() - 0.7) * 0.22;
  const foot = -1.18;
  const base = 1.52;
  const recess = 2 * base * (1 - Math.sqrt(0.75));
  const dur = fx.duration * 0.95;
  const frame = (u: number) => k * smooth(u / 0.105) * smooth((1 - u) / 0.19);
  const pan = (u: number) => (calm ? 0.08 : 1) * travel * (1 - smooth(u / settle));
  const xPost = (u: number) => Math.min(2.38, pan(u));
  const enter = (u: number) => smooth((2.55 - pan(u)) / 0.52);
  const edge = (s: number) => smooth(Math.min(s, 1 - s) * 6);

  // The distant skyline is sampled through a stationary window. The closer the
  // ridge, the more ground it crosses while the post travels to the centre.
  fx.shape(disc, {
    dur, name: 'sun', facing: 'upright', pos: u => [(-1.04 + pan(u) * 0.09) * frame(u), base + 0.58 * frame(u), -recess - 0.61 * frame(u)],
    size: u => sun * frame(u), color: 'accent', color2: 'core', glow: 0.12,
    p: { hole: -0.1, radius: 0.9, bloom: 0.12 },
  });
  for (let i = 0; i < 2; i++) {
    fx.ribbon({ dur,
      name: 'ridge', color: i ? 'primary' : 'secondary', segments: 48, glow: 0,
      width: u => frame(u) * (i ? 0.53 : 0.78), taper: edge,
      path: (s, u) => {
        const x = (s - 0.5) * (i ? 4.5 : 4.9);
        const q = x - pan(u) * (i ? 0.53 : 0.26);
        const hill = Math.sin(1.8 * q + phase + i * 2) + 0.21 * Math.cos(q * 4.1 + i);
        return [x * frame(u), base + frame(u) * (-0.56 - i * 0.32 + relief * hill * (i ? 0.33 : 0.77)),
          -recess - frame(u) * (0.45 - i * 0.18 + 0.065 * hill)];
      },
    });
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.18 + i * 0.32 + fx.rand.next() * 0.15;
    const x = (i % 2 ? -1.35 : 0.77) + (fx.rand.next() - 0.5) * 0.44;
    const span = 0.64 + fx.rand.next() * 0.64;
    fx.ribbon({ dur,
      name: 'wind', segments: 12, color: i % 2 ? 'primary' : 'accent', glow: 0.14,
      taper: s => Math.sin(Math.PI * s), width: u => frame(u) * (0.045 + 0.036 * (i % 2)),
      path: (s, u) => [frame(u) * (x + span * (s - 0.5) + pan(u) * 0.22 - u * (calm ? 0.08 : 0.4)),
        base + frame(u) * (y + 0.042 * Math.sin(s * 5 + phase + u * 3)),
        -recess - frame(u) * (0.35 + 0.18 * i + 0.12 * Math.sin(s * 4 + phase))],
    });
  }
  fx.ribbon({ dur,
    name: 'bank', segments: 36, color: ['secondary', 'primary', 'secondary'], glow: 0,
    width: u => frame(u) * 0.54, taper: s => edge(s) * (0.72 + 0.28 * Math.sin(Math.PI * s)),
    path: (s, u) => [(s - 0.5) * 4.96 * frame(u), base + frame(u) * (foot + 0.045 + 0.035 * Math.sin(12 * s - pan(u))),
      -recess + frame(u) * 0.09 * Math.sin(8 * s)],
  });

  // Local timber coordinates: x in post widths and y in fractions of its height.
  // Closing the whole drawing about the same point keeps wire and staples together.
  const timber = (x: number, y: number, u: number): Vec3 => [
    frame(u) * (xPost(u) + lean * y + x * width * enter(u)), base + frame(u) * (foot + y * height),
    -recess + frame(u) * width * 0.4,
  ];
  const half = width * 0.48;
  fx.mesh({ name: 'post', dur, pos: [0, recess, base], radius: u => xPost(u) * frame(u),
    size: frame, alpha: enter, variation: 0, fallback: 'none',
    geometry: { kind: 'extrude', depth: width * 0.78, bevel: width * 0.042, outline: [
      [-half, foot], [half, foot], [lean + half, foot + height * 0.997],
      [lean - half * 0.44, foot + height * 0.98], [lean - half * 0.73, foot + height * 1.035],
      [lean - half, foot + height * 0.975],
    ] }, color: 'primary', color2: 'secondary', color3: 'accent', emissive: 0.04, rim: 0.28 });
  const stroke = (color: Role, w: number, x: number, y: number, endX: number, endY: number,
    taper: (s: number) => number = () => 1) => {
    fx.ribbon({ dur,
      name: 'post', color, glow: 0, segments: 5, taper, width: u => frame(u) * enter(u) * width * w,
      path: (s, u) => timber(x + (endX - x) * s, y + (endY - y) * s, u),
    });
  };
  stroke('secondary', 1.04, 0, -0.025, 0, 0.985);
  stroke('primary', 0.71, -0.14, 0, -0.14, 0.985);
  stroke('core', 0.09, -0.46, 0.06, -0.46, 0.98);
  stroke('accent', 0.22, -0.34, 0.97, -0.37, 1.045, s => 1 - s * 0.8);
  stroke('secondary', 0.16, -0.16, 1, -0.07, 0.84, s => 1 - s);
  stroke('core', 0.095, -0.51, 0.975, 0.49, 0.997);
  for (let i = 0; i < 5; i++) {
    const x = -0.35 + 0.16 * i;
    const y = 0.04 + fx.rand.next() * 0.48;
    stroke(i === 4 ? 'accent' : 'secondary', 0.067, x, y, x + 0.055, y + 0.25 + fx.rand.next() * 0.14,
      s => Math.sin(Math.PI * s));
  }
  fx.ribbon({ dur,
    name: 'post', color: 'secondary', glow: 0, segments: 16, taper: () => 1,
    width: u => frame(u) * enter(u) * width * 0.085,
    path: (s, u) => timber(-0.14 + 0.145 * Math.cos(6.28 * s), 0.46 + 0.047 * Math.sin(6.28 * s), u),
  });

  // Two rusty turns, each ending in a loose, kinked strand rather than another post.
  for (const side of [-1, 1]) {
    const y = side < 0 ? 0.76 : 0.32;
    stroke('secondary', 0.24, -0.56, y - 0.022, 0.56, y + 0.016);
    stroke('core', 0.105, -0.56, y - 0.014, 0.56, y + 0.022);
    stroke('accent', 0.105, -0.22, y - 0.043, -0.15, y + 0.048);
    const strand = (s: number, u: number): Vec3 => {
      const [x, h, z] = timber(0.46 * side, y + 0.016 * side, u);
      const length = side < 0 ? wire : Math.min(wire * 0.7, Math.max(0, 2.17 - xPost(u)));
      return [x + frame(u) * enter(u) * side * length * s,
        h + frame(u) * length * (0.15 * s - 0.45 * s * s + 0.15 * smooth((s - 0.79) / 0.21)),
        z + frame(u) * length * (0.14 * Math.sin(Math.PI * s) - side * 0.21 * s)];
    };
    const visible = (u: number) => frame(u) * enter(u) * (side < 0 ? 1 : smooth((2.17 - xPost(u)) / 0.34));
    fx.ribbon({ dur, name: 'wire', segments: 20, path: strand, width: u => visible(u) * 0.098,
      color: ['core', 'accent', 'accent'], glow: 0, taper: s => 1 - 0.28 * s });
    for (const angle of [-1, 1]) {
      fx.ribbon({ dur,
        name: 'wire', segments: 3, color: 'accent', glow: 0, taper: s => 1 - 0.5 * s,
        width: u => visible(u) * 0.084,
        path: (s, u) => {
          const [x, h, z] = strand(0.61, u);
          return [x + visible(u) * (s - 0.5) * 0.21, h + visible(u) * angle * (s - 0.5) * 0.34,
            z + visible(u) * angle * (s - 0.5) * 0.11];
        },
      });
    }
  }
  const count = Math.max(2, Math.round(tufts * k));
  for (let i = 0; i < count; i++) {
    const pos = ((i + fx.rand.next() * 0.55) / count - 0.5) * 4.6;
    const size = 0.28 + fx.rand.next() * 0.39;
    const root = (u: number) => (pos + 2.3 + pan(u) * 1.24) % 4.6 - 2.3;
    for (const side of [-1, 1]) {
      fx.ribbon({ dur,
        name: 'grass', color: side < 0 ? 'accent' : 'secondary', segments: 5, glow: 0,
        width: u => frame(u) * 0.105 * smooth((2.3 - Math.abs(root(u))) / 0.42), taper: s => 1 - s * s,
        path: (s, u) => [frame(u) * (root(u) + size * s * s * (0.48 * side - 0.19)),
          base + frame(u) * (foot - 0.16 + s * size * (side < 0 ? 0.78 : 1)),
          -recess + frame(u) * (0.28 + size * (0.32 + 0.19 * side * s))],
      });
    }
  }
  fx.sound('whoosh', { volume: 0.21 });
  fx.signal('settled', dur * settle);
}

export default defineEffect({
  id: 'ambient.lone-fence-post-pan', title: 'Pan to a lone fence post', category: 'ambient',
  use: 'Centre this cutaway on the view as the camera crosses open grassland and comes to rest on a single broken fence post.',
  find: {
    en: ['pan to lone fence post', 'camera pans to an isolated wooden post', 'prairie parallax reveal', 'broken barbed wire fence post'],
    zh: ['镜头平移到孤零零的篱笆桩', '草原横移镜头', '孤立木桩', '断开的铁丝网'],
  },
  timing: 'once', duration: 2.8, center: [0, 1.52], extent: 2.68, extentMax: 2.85, events: ['level.start'], kind: 'sweep',
  objects: ['sun', 'ridge', 'bank', 'grass', 'post', 'wire'],
  params: {
    travel: { default: 2.85, min: 1.45, max: 3.55, about: 'Horizontal distance covered before the camera stops.' },
    settle: { default: 0.59, min: 0.36, max: 0.72, about: 'Fraction of the shot spent panning before the hold.' },
    height: { default: 2.68, min: 2.05, max: 3.25, about: 'Height of the exposed timber above the grass.' },
    width: { default: 0.45, min: 0.32, max: 0.64, about: 'Width of the split post and its wire bindings.' },
    wire: { default: 1.06, min: 0.54, max: 1.65, about: 'Length of the broken wire on the leading side.' },
    tufts: { default: 8, min: 4, max: 12, about: 'Number of grass clumps close to the camera.' },
    relief: { default: 0.25, min: 0.09, max: 0.42, about: 'Vertical relief of the hills behind the post.' },
    sun: { default: 0.47, min: 0.26, max: 0.76, about: 'Radius of the sun above the far ridge.' },
  },
  variants: {
    dustBowl: { about: 'Sweep quickly over sparse dry ground to a squat remnant in the heat.',
      colors: ['#ce8748', '#62352d', '#ffce65', '#fff2c5'], params: { height: 2.08, sun: 0.72, tufts: 4, settle: 0.41 } },
    blueHour: { about: 'Drift across a blue mountain pasture toward a tall silver post at dusk.',
      colors: ['#789ab6', '#283956', '#ffc997', '#f7efd6'], params: { height: 3.13, relief: 0.4, settle: 0.7, sun: 0.29 } },
    overgrown: { about: 'Close in on a thick leaning stake tangled in wire and dense grass.',
      params: { width: 0.63, wire: 1.58, tufts: 12, travel: 1.72 }, colors: ['#a49860', '#314e4c', '#b9d467'] },
  },
  build, reduced: build,
});
