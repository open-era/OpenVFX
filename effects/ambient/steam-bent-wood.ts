import { defineEffect } from '../../core/index.ts';

function smooth(a: number, b: number, t: number) {
  const v = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'ambient.steam-bent-wood', category: 'ambient', title: 'Steam bending a wooden strip',
  use: 'Play at the midpoint of a heated stave as a woodworker bends both ends up into a smooth arc.',
  find: {
    en: ['steamed wood bending in arc', 'steam bending timber', 'woodworking curved stave', 'bending a hot plank', 'bowing a wooden strip'],
    zh: ['蒸汽弯木', '蒸软木条弯成弧形', '木工热弯', '木板受热弯曲'],
  },
  events: ['hit.light'], kind: 'sweep', objects: ['stave', 'grain', 'bevel'],
  timing: 'once', duration: 2.4, extent: 2.45, extentMax: 3.15, center: [0, 0.34],
  params: {
    span: { default: 2, min: 1.5, max: 2.55, about: 'Half the unbent length of the strip.' },
    thickness: { default: 0.51, min: 0.34, max: 0.59, about: 'Width of the planed face including its lower edge.' },
    bend: { default: 1.48, min: 0.77, max: 1.87, about: 'Turn of each end in radians after springback.' },
    soak: { default: 0.19, min: 0.08, max: 0.31, about: 'Fraction of the play spent steaming before the ends turn up.' },
    grain: { default: 3, min: 2, max: 5, about: 'Number of growth lines flowing past the knot.' },
    count: { default: 8, min: 4, max: 15, about: 'Puffs shed from each spot along the warming wood.' },
    mist: { default: 0.17, min: 0.1, max: 0.24, about: 'Radius of a spreading curl of steam.' },
    rise: { default: 3.8, min: 2, max: 5.6, about: 'Buoyancy of the escaping vapour.' },
  },
  variants: {
    boatRib: { about: 'A long, thick oak rib takes a shallow curve under slow pressure.', speed: 0.79, colors: ['#c48645', '#62321f', '#f4be73', '#fff2da'], params: { span: 2.5, bend: 0.88, soak: 0.29, thickness: 0.57, grain: 5 } },
    hoop: { about: 'A narrow reed curls quickly past a half circle with a little steam.', colors: ['#edc572', '#945328', '#ffebae', '#fffdf2'], params: { span: 1.65, thickness: 0.34, bend: 1.86, count: 4, soak: 0.09 }, speed: 1.25 },
    walnut: { about: 'A dark walnut stave releases a thick cloud of steam along the grain.', colors: ['#995535', '#472125', '#d99660', '#fff5e4'], params: { count: 15, mist: 0.22, rise: 5, grain: 2, thickness: 0.52 } },
  },
  build(fx) {
    const { span, thickness, bend, soak, grain, count, mist, rise } = fx.p as Record<
      'span' | 'thickness' | 'bend' | 'soak' | 'grain' | 'count' | 'mist' | 'rise', number>;
    const phase = fx.rand.angle();
    const knot = fx.rand.sign() * fx.rand.range(0.19, 0.49);
    const calm = fx.reduced;
    const size = (u: number) => (0.86 + 0.14 * smooth(0, 0.09, u)) * (1 - smooth(0.76, 0.97, u));
    const turn = (u: number) => {
      const load = smooth(soak, 0.63, u);
      return bend * (calm ? 0.66 + 0.34 * load : 0.012 + 1.058 * load - 0.07 * smooth(0.63, 0.74, u));
    };
    // Bend about the neutral fibre: its length stays constant as the radius falls.
    // The stock recedes slightly to the right. Project its far edge above the near face.
    const point = (t: number, u: number, across: number, depth: number) => {
      const angle = turn(u), a = t * angle, r = span / angle;
      const x = (r - across * thickness) * Math.sin(a);
      const y = r * (1 - Math.cos(a)) + across * thickness * Math.cos(a) - 0.34;
      const z = 0.13 * x + depth * thickness;
      return [x * size(u), y * size(u), z * size(u)] as const;
    };
    const project = (t: number, u: number, across: number, depth = 0): [number, number] => {
      const [x, y, z] = point(t, u, across, depth);
      return [x - 0.16 * z, y + 0.28 * z];
    };

    // Stagger short releases along the actual stave instead of steaming an empty box.
    const puff = mist * (1 - 0.31 * fx.look.solid);
    for (let i = 0; i < 12; i++) {
      const u = 0.02 + 0.047 * i;
      const t = (((i * 5) % 12 - 5.5) / 7.1 + fx.rand.range(-0.048, 0.048)) * (1 - 0.36 * smooth(soak, 0.53, u));
      const [x, y, z] = point(t, u, 0.34, 0.14);
      fx.field({
        name: 'steam', sprite: 'puff', at: u * 2.4, emit: 0.21, life: [0.54, 0.8], count: count * fx.intensity,
        from3d: { shape: 'box', at: [x - 0.16 * z, y + 0.28 * z, z], w: mist * 1.45, h: mist * 0.4, d: thickness * 0.85 },
        dir: Math.PI / 2, spread: 0.84, tilt: fx.rand.range(-0.45, 0.45), speed: [0.44, 1.24],
        drag: 0.58, gravity: -rise * (calm ? 0.55 : 1.18), flow: { strength: calm ? 0.08 : 0.38, scale: 3.5, scroll: 1.9, z: 0.24 },
        size: [puff * 0.88, puff * 1.5], sizeOver: v => (0.51 + 1.73 * v) * (1 - smooth(0.67, 1, v)),
        alphaOver: v => 0.79 * smooth(0, 0.11, v) * (1 - smooth(0.5, 0.98, v)),
        color: ['accent', 'core', 'core'], glow: 0.04,
      });
    }
    const width = (u: number) => thickness * size(u);
    const alpha = (u: number) => 1 - smooth(0.84, 0.955, u);
    const solid = () => 1;
    fx.ribbon({ name: 'stave', path: (s, u) => project(2 * s - 1, u, 0, 0.32),
      width: u => width(u) * 1.08, taper: solid, alpha, segments: 36, color: 'secondary', glow: 0 });
    fx.ribbon({ name: 'stave', path: (s, u) => project(2 * s - 1, u, 0.065),
      width: u => width(u) * 0.84, taper: solid, alpha, segments: 36, color: 'primary', glow: 0 });
    fx.ribbon({ name: 'bevel', path: (s, u) => project(2 * s - 1, u, 0.426),
      width: u => width(u) * 0.16, taper: solid, alpha, segments: 36, color: 'accent', glow: 0 });
    for (let i = 0; i < Math.round(grain); i++) {
      const base = -0.27 + 0.55 * i / (Math.round(grain) - 1);
      const shift = phase + 0.6 * i;
      fx.ribbon({ name: 'grain', alpha, segments: 42, color: i % 2 ? 'accent' : 'secondary', glow: 0,
        path: (s, u) => {
          const t = 2 * s - 1;
          const bulge = Math.exp(-((t - knot) ** 2) * 44) * (base > 0 ? 0.055 : -0.105);
          return project(t, u, base + bulge + 0.026 * Math.sin(11 * t + shift) + 0.014 * Math.sin(t * 23 + phase));
        },
        width: u => width(u) * 0.103, taper: s => 0.68 + 0.32 * Math.sin(15 * s + shift),
      });
    }
    for (const r of [1, 0.43]) {
      fx.ribbon({ name: 'grain', alpha, segments: 20, color: 'secondary', glow: 0,
        path: (s, u) => project(knot + 0.108 * r * Math.cos(s * Math.PI * 2), u, 0.04 + 0.12 * r * Math.sin(s * Math.PI * 2)),
        width: u => width(u) * 0.081, taper: solid });
    }
    fx.sound('whoosh', { at: 0.07, volume: 0.24, pitch: 1.35 });
    fx.sound('hit', { at: 1.52, volume: 0.13, pitch: 0.64 });
  },
});
