import { clamp01, defineEffect, lerp } from '../../core/index.ts';
import { clayLoaf, mixingSpade } from '../../shapes/clay-paddle-fold.ts';

function step(u: number, start: number, end: number) {
  const t = clamp01((u - start) / (end - start));
  return t * t * (3 - 2 * t);
}

// The shape and ribbon APIs take a plane, looking down on the working surface.
function project(x: number, away: number, height: number): [number, number] {
  return [x, height + 0.42 * away];
}

const duration = 1.8;

export default defineEffect({
  id: 'earth.clay-paddle-fold',
  title: 'Wooden mixer folding wet clay',
  category: 'earth',
  use: 'Play at the centre of a potter’s clay when a wooden paddle scoops up a sticky sheet and presses it back into the batch.',
  find: {
    en: ['wooden mixer folding wet clay', 'paddle kneading mud', 'turn over sticky clay paste', 'pottery slip mixing stroke'],
    zh: ['木桨翻拌湿黏土', '木铲揉泥', '陶泥翻折', '搅拌泥浆'],
  },
  events: ['hit.light'],
  timing: 'once', duration, extent: 2, extentMax: 2.55, center: [0, 0.72],
  kind: 'sweep', objects: ['paddle'],
  params: {
    radius: { default: 1.18, min: 0.9, max: 1.45, about: 'Half span of the batch on the work surface.' },
    lift: { default: 0.76, min: 0.42, max: 1.02, about: 'Height the blade lifts the sticky leading edge.' },
    thickness: { default: 0.42, min: 0.29, max: 0.57, about: 'Thickness of the rolling fold.' },
    blade: { default: 1, min: 0.7, max: 1.3, about: 'Breadth of the wooden blade at the shoulder.' },
    reach: { default: 0.79, min: 0.62, max: 0.94, about: 'Half length of the mixing paddle.' },
    turn: { default: 0.65, min: 0.55, max: 0.73, about: 'Fraction of the stroke when the fold lands.' },
    count: { default: 9, min: 3, max: 19, about: 'Beads of slip squeezed out at the landing.' },
  },
  variants: {
    terracotta: { about: 'A heavy fold of red earthenware clay on a pale ash paddle.', colors: ['#cc6036', '#6c2a25', '#f5be6f', '#ffe6b0'], params: { thickness: 0.56, turn: 0.72, blade: 1.22 }, speed: 0.84 },
    porcelain: { about: 'A narrow paddle whips up pale porcelain slip and scatters fine beads.', colors: ['#c8e0e4', '#647890', '#ce935c', '#fffaf1'], params: { lift: 0.55, count: 18, thickness: 0.3, blade: 0.74 }, speed: 1.24 },
    smallBatch: { about: 'A short, high scoop for a small lump of modelling clay.', scale: 0.72, params: { radius: 0.91, lift: 0.97, reach: 0.64, count: 4 } },
  },
  build(fx) {
    const { radius, lift, thickness, blade, reach, turn, count } = fx.p as Record<'radius' | 'lift' | 'thickness' | 'blade' | 'reach' | 'turn' | 'count', number>;
    const phase = fx.rand.range(-1.6, 1.6);
    const lean = fx.rand.range(-0.075, 0.075);
    const motion = fx.reduced ? 0.54 : 1;
    const r = radius * (0.86 + 0.14 * Math.sqrt(fx.intensity));
    const open = (u: number) => step(u, 0, 0.13) * (1 - step(u, 0.78, 0.98));
    const travel = (u: number) => step(u, 0.17, turn);
    const press = (u: number) => step(u, turn - 0.09, turn) * (1 - step(u, turn, turn + 0.14));
    const rise = (u: number) => motion * lift * step(u, 0.16, turn * 0.68) * (1 - step(u, turn * 0.68, turn));
    const tipX = (u: number) => r * motion * lerp(-0.54, 0.39, travel(u));
    const tipZ = (u: number) => 0.15 - 0.36 * travel(u);
    const tipH = (u: number) => 0.21 + rise(u) - 0.09 * press(u);

    fx.shape(clayLoaf, {
      name: 'slip', space: 'ground', size: u => r * open(u) * (1.08 + 0.12 * press(u)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { depth: 0.45, phase, pinch: 0.08 },
    });
    // Two banks trade volume as the paddle cuts underneath the left bank.
    const banks = (u: number) => step(u, 0.06, 0.19) * (1 - step(u, 0.74, 0.86));
    for (const side of [-1, 1]) {
      fx.mesh({ name: 'banks', geometry: 'dome', pos: [side * 0.32 * r, 0.06, 0],
        size: u => banks(u) * r * (0.33 + 0.075 * side * (2 * travel(u) - 1) - 0.085 * rise(u)),
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.28, emissive: 0,
        fallback: { shape: clayLoaf, spec: { pos: [side * 0.32 * r, 0.1], size: u => banks(u) * r * (0.54 + 0.1 * side * (2 * travel(u) - 1)),
          color: 'primary', color2: 'secondary', color3: 'core', p: { depth: 0.54, phase } } },
      });
    }
    const angle = (u: number) => lean + motion * (-0.58 + 0.91 * travel(u) - 0.24 * press(u));
    const paddle = (u: number) => reach * step(u, 0.01, 0.14) * (1 - step(u, turn + 0.04, 0.94));
    fx.shape(mixingSpade, {
      name: 'paddle', size: paddle, rot: angle, glow: 0,
      pos: u => {
        const shaft = 0.78 * paddle(u);
        const pull = 0.31 * motion * (1 - step(u, 0.07, 0.2) + step(u, turn, 0.88));
        return project(tipX(u) - shaft * Math.sin(angle(u)), tipZ(u), tipH(u) + shaft * Math.cos(angle(u)) + pull);
      },
      color: 'accent', color2: 'secondary', color3: 'core',
      p: { blade, grain: phase, face: u => 0.98 - 0.29 * Math.sin(Math.PI * travel(u)) },
    });

    // Keep the heel buried. The upper control point rolls ahead of the blade,
    // then the lip doubles back and settles over the newly filled hollow.
    const fold = (s: number, u: number, ridge: number): [number, number] => {
      const t = 1 - s;
      const a = t * t * t, b = 3 * t * t * s, c = 3 * t * s * s, d = s * s * s;
      const high = rise(u), end = tipX(u), seated = step(u, turn - 0.1, turn + 0.08);
      const curl = high * step(u, 0.22, turn * 0.77) + 0.22 * seated;
      const x = a * (-0.72 * r) + b * (-0.55 * r - 0.47 * curl) + c * (end - 0.44 * curl) + d * end;
      const h = 0.08 * a + (0.31 + high * 0.6 + 0.76 * curl) * b + (0.38 + high * 1.05 + 0.74 * curl) * c + d * (tipH(u) + 0.08 * seated);
      const z = -0.28 * t + s * tipZ(u) - 0.14 * Math.sin(Math.PI * s);
      const k = open(u);
      return project(x * k, z * k, (h + ridge * thickness) * k);
    };
    const weight = (u: number) => open(u) * thickness * (1 - 0.28 * rise(u) + 0.17 * press(u));
    const taper = (s: number) => 0.27 + 0.73 * Math.sin(Math.PI * s) ** 0.55;
    const closeFold = (u: number) => 1 - step(u, 0.84, 0.94);
    fx.ribbon({ name: 'fold', head: closeFold, path: (s, u) => fold(s, u, -0.13), width: weight, taper,
      color: 'secondary', glow: 0, segments: 32 });
    fx.ribbon({ name: 'fold', head: closeFold, path: (s, u) => fold(s, u, 0.045), width: u => weight(u) * 0.77, taper,
      color: ['secondary', 'primary', 'primary', 'accent'], glow: 0, segments: 32 });
    fx.shape(clayLoaf, { name: 'lip', pos: u => fold(1, u, 0), size: u => weight(u) * 0.83,
      rot: u => 0.45 * rise(u) - 0.19 * travel(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, depth: u => 0.74 - 0.24 * press(u), pinch: 0.09 } });
    fx.ribbon({ name: 'sheen', head: closeFold, path: (s, u) => fold(0.15 + 0.65 * s, u, 0.24),
      width: u => 0.12 * weight(u), taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'primary'], glow: 0, segments: 22 });
    fx.field({ name: 'beads', at: duration * (turn - 0.03), count: Math.round(count * fx.intensity),
      from3d: { shape: 'box', at: [tipX(turn), 0.13, tipZ(turn)], w: thickness, h: 0.08, d: 0.28 },
      sprite: 'mote', size: [0.04, 0.083], sizeOver: u => 1 - u * u, life: [0.18, 0.36],
      dir: 1.14, spread: 2.4, tilt: 0.32, speed: [0.8 * motion, 2.2 * motion], gravity: 8, drag: 1.8,
      color: ['core', 'primary', 'secondary'], glow: 0 });
    fx.sound('sweep', { at: 0.17 * duration, volume: 0.14, pitch: 0.65 });
    fx.sound('drip', { at: turn * duration, volume: 0.24, pitch: 0.64 });
  },
});
