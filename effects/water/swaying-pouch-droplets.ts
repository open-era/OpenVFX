import { defineEffect, keys } from '../../core/index.ts';
import { pouchDew } from '../../shapes/pouch-dew.ts';

// Coordinates in the weave, then the relative radius of each bead.
const beads = [
  [-0.24, -0.124, 1.18], [0.39, -0.385, 0.96], [0.21, 0.085, 0.78], [-0.51, -0.49, 0.65],
  [0.63, -0.154, 0.54], [-0.04, -0.545, 0.44], [-0.62, -0.298, 0.46], [-0.32, 0.118, 0.52],
] as const;

function build(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0]) {
  const { sway, fullness, flatness, cordSize, count, beadSize } = fx.p as Record<
    'sway' | 'fullness' | 'flatness' | 'cordSize' | 'count' | 'beadSize', number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(0, Math.PI * 2);
  const wave = (u: number) => Math.PI * 2 * u + phase;
  const arc = sway * (1 - 0.43 * flatness) * (calm ? 0.12 : 1);
  const shared = {
    angle: (u: number) => arc * Math.sin(wave(u)),
    ripple: (u: number) => arc * 0.15 * Math.sin(wave(u) - 0.88),
    width: fullness, flat: flatness, braid: cordSize,
  };
  const layer = {
    dur: 3, size: 1.65, glow: 0,
    close: { size: keys([0, 1], [0.14, 0.97], [0.52, 0.34], [0.76, 0], [1, 0]) },
  };
  // The side wall narrows at the tie and unfolds to a shallow fabric panel.
  // Keep the stitched front and braid on the near face, pivoting with the wall.
  const belly = fullness * (1 - flatness);
  const depth = 0.036 + 0.59 * belly;
  const height = layer.size * 0.81;
  const back = (2 - Math.sqrt(3)) * height;
  const front = depth * layer.size / 2 - back;
  const side = [
    [0.29, 0.37, 0.88, 0.58], [0.31, 0.32, 0.96, 0.55], [0.34, 0.26, 0.98, 0.50],
    [0.41, 0.18, 0.98, 0.32], [0.60, 0.04, 0.98, 0.10], [0.83, -0.10, 0.98, -0.09],
    [0.96, -0.22, 0.98, -0.26], [0.96, -0.43, 0.98, -0.46], [0.91, -0.54, 0.98, -0.61],
    [0.81, -0.63, 0.95, -0.67], [0.63, -0.69, 0.88, -0.70], [0.41, -0.71, 0.70, -0.70],
  ].map(([x, y, px, py]): [number, number] => [
    fullness * x! * (1 - flatness) + (fullness + 0.146) * px! * flatness,
    y! * (1 - flatness) + py! * flatness,
  ]);
  const outline = [...side, ...side.slice().reverse().map(([x, y]): [number, number] => [-x, y])];
  fx.mesh({
    ...layer, name: 'cloth', geometry: { kind: 'extrude', outline, depth, bevel: Math.min(0.028, depth * 0.35) },
    close: { ...layer.close, alpha: keys([0, 1], [0.14, 0.82], [0.32, 0], [1, 0]) },
    pos: [0, back, height], tilt: u => -shared.angle(u),
    radius: u => layer.size * (0.81 * Math.sin(shared.angle(u)) + 0.58 * shared.ripple(u)),
    color: 'secondary', color2: 'primary', color3: 'accent', emissive: 0, rim: 0.16, fallback: 'none',
  });
  fx.shape(pouchDew, {
    ...layer, name: 'cloth', pos: [0, height, front + 0.005], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent', p: { ...shared, layer: 0 },
  });
  fx.shape(pouchDew, {
    ...layer, name: 'drawstring', pos: [0, height, front + cordSize], facing: 'upright',
    color: 'accent', color2: 'core', color3: 'accent', p: { ...shared, layer: 1 },
  });
  // The lens, reflected hem and pin light ride one surface point, not separate sprays.
  for (const [color, scale, aspect, dx, dy, value, opacity] of [
    ['primary', 1.51, 1.14, 0, 0, 0.52, 1],
    ['accent', 1.33, 1.11, 0, 0.05, 0.41, 0.8],
    ['primary', 1.25, 1.03, 0, -0.18, 1, 1],
    ['core', 1.02, 0.74, 0, -0.42, 1, 1],
    ['primary', 1.15, 1.04, 0, 0.08, 0.61, 1],
    ['accent', 1.06, 1.01, 0, 0.22, 0.46, 0.66],
    ['core', 0.39, 1.18, -0.31, 0.44, 1, 1],
    ['core', 0.16, 1, 0.18, 0.59, 1, 1],
  ] as const) {
    fx.sprites({
      name: 'droplets', sprite: 'disc', color, count, life: layer.dur, dur: layer.dur,
      from: { shape: 'point', at: [0, height] }, flight: { from3d: { shape: 'sphere', at: [0, height, front], r: 0 } },
      depthOffset: p => beadSize * (beads[p.i]?.[2] ?? 1) * 0.42 + 0.014,
      size: beadSize * layer.size, alpha: opacity, alphaOver: 1, glow: 0, close: { size: keys([0, 1], [0.15, 0.7], [0.32, 0]) },
      each(p) {
        if (p.i >= beads.length) { p.alpha = 0; return; }
        const [across, height, weight] = beads[p.i]!;
        const a = p.i * 3.71 + Math.PI * 2 * p.u;
        const light = (calm ? 0.12 : 1) * Math.cos(wave(p.u) - 0.4);
        const radius = beadSize * weight * (1 + 0.075 * Math.sin(a + light));
        const x = (across + 0.046 * Math.sin(a)) * fullness * (1 + 0.29 * flatness);
        const y = (height + 0.021 * Math.cos(a)) * (1 + 0.19 * flatness) + 0.132 * flatness;
        const t = (0.71 - y) / 1.5;
        const angle = shared.angle(p.u), c = Math.cos(angle), s = Math.sin(angle);
        const bx = x + shared.ripple(p.u) * t * t * (3 - 2 * t) + radius * (dx + (dx ? light * 0.15 : 0));
        const by = y - 0.81 + radius * dy;
        p.x += layer.size * (c * bx - s * by);
        p.y += layer.size * (s * bx + c * by + 0.81);
        p.rot = angle + Math.PI / 2;
        p.aspect = aspect;
        p.size = layer.size * radius * scale;
        p.rgb[0] *= value; p.rgb[1] *= value; p.rgb[2] *= value;
      },
    });
  }
  fx.sound('whoosh', { volume: 0.14, pitch: 0.8 });
}

export default defineEffect({
  id: 'water.swaying-pouch-droplets',
  title: 'Swaying pouch with water droplets',
  category: 'water',
  use: 'Place at the centre of a hanging drawstring bag to show rain beading on its fabric as it swings.',
  find: {
    en: ['swaying pouch water droplets', 'wet drawstring bag', 'water beads on swinging sack', 'rain on cloth pouch'],
    zh: ['摇摆布袋上的水滴', '湿漉漉的束口袋', '布袋上凝结的水珠', '挂袋摇晃'],
  },
  events: ['pickup.item'],
  timing: 'loop', duration: 3, release: 0.45,
  extent: 1.65, extentMax: 1.65, center: [0, 1.3365],
  kind: 'drops', objects: ['cloth', 'drawstring'],
  params: {
    sway: { default: 0.21, min: 0, max: 0.26, about: 'Swing angle in radians, with 0 for a stationary surface.' },
    fullness: { default: 0.50, min: 0.41, max: 0.56, about: 'Width of the cloth below the gathered neck.' },
    flatness: { default: 0, min: 0, max: 1, about: 'Unfold the gathered bag into a flat cloth panel, from 0 for a pouch to 1 for fabric.' },
    cordSize: { default: 0.029, min: 0.018, max: 0.043, about: 'Thickness of the hanging loop and knotted tie.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of beads clinging to the weave.' },
    beadSize: { default: 0.086, min: 0.058, max: 0.103, about: 'Radius of the water beads on the fabric.' },
  },
  variants: {
    fabric: {
      about: 'Show drops at rest on a flat swatch of indigo cloth after rain.',
      params: { flatness: 1, sway: 0, fullness: 0.56, count: 8, beadSize: 0.102 },
      parts: { drawstring: { off: true }, cloth: { colors: ['#686da9', '#313765', '#e4ba89'] } },
    },
    drizzle: {
      about: 'Use a slim moss green bag dotted with fine beads for a light shower.',
      params: { count: 8, beadSize: 0.06, fullness: 0.42, sway: 0.11, cordSize: 0.02 },
      colors: ['#86ecf7', '#32826f', '#ffdc8b', '#f4ffff'], speed: 0.72,
    },
    soaked: {
      about: 'Swing a heavy rust coloured sack with three large drops catching the light.',
      params: { count: 3, beadSize: 0.103, fullness: 0.56, sway: 0.26, cordSize: 0.041 },
      parts: { cloth: { colors: ['#e99050', '#863848', '#ffd899'] }, droplets: { colors: ['#4bcaff', '#285592', '#e9ffff'] } },
      speed: 1.32,
    },
  },
  build,
  reduced: build,
});
