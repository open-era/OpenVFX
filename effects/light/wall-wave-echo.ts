import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

// Unfold the space between the mirrors into consecutive rooms, then fold each
// ray back independently. The nose turns before the wings have reached a wall.
function reflect(distance: number) {
  return 1 - 2 * Math.abs(1 - distance % 2);
}

function draw(fx: Fx) {
  const { gap, height, fronts, spacing, bend, thickness, passes, cup } = fx.p as
    Record<'gap' | 'height' | 'fronts' | 'spacing' | 'bend' | 'thickness' | 'passes' | 'cup', number>;
  const hands = cup >= 0.5;
  const calm = !!fx.reduced;
  const count = Math.round(fronts);
  const trips = calm ? 2 : Math.round(passes);
  const reach = gap * 0.5;
  const drift = fx.rand.range(-0.095, 0.095) * height;
  const flight = 0.83 / (trips + (count - 1) * spacing + bend);
  const span = fx.duration * 0.94;
  const depart = 0.055;
  const weight = Math.sqrt(fx.intensity);
  const open = keys([0, 0], [0.04, 0.9], [0.085, 1], [0.855, 1], [0.94, 0.48], [0.978, 0], [1, 0]);
  const altitude = (x: number) => (hands ? 0.62 * height * (1 - x * x) : drift * x);
  const flat = fx.look.solid > 0;
  const radius = (hands ? 0.26 : 0.88) * height;
  const beam = thickness * weight;

  for (const side of [-1, 1]) {
    const face = side * reach;
    if (!hands) {
      // A narrow polished face over five inset courses of masonry.
      for (let i = 0; i < 5; i++) {
        const y = (i - 2) * 0.49;
        fx.ribbon({ name: 'reflectors', dur: span, segments: 8,
          path: (s, u) => [face + side * 0.16, height * (y + (s - 0.5) * 0.46) * open(u)],
          width: u => 0.27 * open(u), taper: s => 1 - 0.24 * Math.pow(2 * s - 1, 6),
          color: ['secondary', 'secondary', 'primary'], glow: 0.04 });
      }
      fx.ribbon({ name: 'reflectors', dur: span, segments: 10,
        path: (s, u) => [face, (s * 2 - 1) * height * 1.25 * open(u)],
        width: u => 0.065 * open(u), taper: () => 1,
        color: ['accent', 'primary', 'core', 'primary', 'accent'], glow: 0.42 });
    } else {
      // Local positive x points outwards on both sides. The fingers curl up
      // behind the light and the nearer thumb crosses the heel of the hand.
      const palm = (x: number, y: number, u: number): Vec2 =>
        [face + side * x * height * open(u), (y * open(u) - 0.22) * height];
      for (let i = 0; i < 4; i++) {
        fx.ribbon({ name: 'reflectors', dur: span, segments: 16,
          path: (s, u) => palm(0.11 + (0.51 - i * 0.099) * Math.sin(s * 2.03),
            -0.31 + s * (1.04 - 0.105 * i), u),
          width: u => 0.17 * height * open(u), taper: s => (1.32 - 0.54 * s) * Math.sqrt(1 - s ** 12),
          color: ['secondary', 'primary', i === 0 ? 'accent' : 'core'], glow: 0.04 });
      }
      fx.ribbon({ name: 'reflectors', dur: span, segments: 18,
        path: (s, u) => palm(0.46 - 0.59 * s, -0.87 + 0.98 * s - 0.12 * s * s, u),
        width: u => 0.42 * height * open(u), taper: s => (0.78 + 0.66 * Math.sin(s * 2.6)) * Math.sqrt(1 - s ** 8),
        color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.02 });
      fx.ribbon({ name: 'reflectors', dur: span, segments: 14,
        path: (s, u) => palm(0.1 - 0.58 * s, -0.42 + 0.18 * s + 0.45 * s * s, u),
        width: u => 0.21 * height * open(u), taper: s => (1.2 - 0.54 * s) * Math.sqrt(1 - s ** 9),
        color: ['primary', 'accent', 'core'], glow: 0.06 });
    }
  }

  const travel = (u: number) => (u - depart) / flight;
  const point = (q: number, dy: number): Vec2 => {
    const x = reflect(Math.min(trips, Math.max(0, q)));
    return [x * reach, altitude(x) + dy];
  };
  const focus = (u: number) => point(travel(u), 0);
  const strength = (u: number) => {
    const q = travel(u);
    const settle = hands ? 0.34 : 0.18;
    return open(u) * Math.max(0, Math.min(1, q * 9, 1 - (q - trips) / settle));
  };
  if (!flat) {
    fx.shape(glow, { name: 'radiance', dur: span, pos: focus, size: u => height * (hands ? 0.74 : 0.92) * strength(u),
      color: 'primary', alpha: 0.52, glow: 0.94 });
  }
  for (let i = count - 1; i >= 0; i--) {
    const delay = i * spacing;
    const size = radius * (1 - 0.46 * i / count);
    const power = 1 - (flat ? 0.32 : 0.48) * i / count;
    const bow = bend * size / height;
    const path = (s: number, u: number) => {
      const q = travel(u) - delay;
      const v = (2 * s - 1) * Math.min(1, Math.sqrt(Math.max(0, q) / bow));
      return point(q - bow * v * v, v * size);
    };
    const width = (u: number) => {
      const q = travel(u) - delay;
      const arrival = Math.max(0, Math.min(1, (trips + bow - q) / bow));
      return beam * power * Math.min(1, Math.max(0, q * 9)) * arrival * open(u);
    };
    const taper = (s: number) => Math.pow(4 * s * (1 - s), 0.58);
    fx.ribbon({ name: i ? 'echoes' : 'crest', path, dur: span, segments: 22, taper,
      width: u => width(u) * (i ? (flat ? 1.38 : 1.18) : 1.56),
      color: i % 2 ? ['secondary', 'accent', 'accent', 'secondary'] : ['accent', 'primary', 'primary', 'accent'],
      glow: 0.64 });
    if (i === 0 || !flat) {
      fx.ribbon({ name: i ? 'echoes' : 'crest', path, dur: span, segments: 22, taper: s => 4 * s * (1 - s),
        width: u => width(u) * (i ? 0.24 : 0.68), color: ['primary', 'core', 'primary'], glow: 0.88 });
    }
  }
  fx.shape(disc, { name: 'radiance', dur: span, pos: focus, color: 'core', color2: 'accent', glow: 0.8,
    size: u => strength(u) * (hands ? height * 0.29 : beam * 1.56), p: { radius: 0.55, hole: -0.2, bloom: 0.35 } });
  for (let n = 0; n <= trips; n++) {
    const side = n % 2 ? 1 : -1;
    const at = (depart + n * flight) * span;
    const dur = Math.min(0.38, flight * span * 0.83, span - at);
    const y = altitude(side);
    const x = side * reach;
    const flare = keys([0, 0], [0.15, 1], [0.44, 0.75], [1, 0]);
    fx.ribbon({ name: 'reflection', at, dur, segments: 18,
      path: (s, u) => [x - side * u * 0.09, y + (2 * s - 1) * radius * (0.28 + u)],
      width: u => beam * 2.15 * flare(u), taper: s => 4 * s * (1 - s),
      color: ['primary', 'accent', 'core', 'accent', 'primary'], glow: 0.85 });
    for (const sign of [-1, 1]) {
      const angle = fx.rand.range(0.48, 0.76) * sign;
      fx.ribbon({ name: 'reflection', at, dur, segments: 8,
        path: (s, u) => [x - side * (u + 0.38 * s) * radius * 0.53, y + angle * (u + 0.5 * s) * radius],
        width: u => 0.65 * beam * flare(u) * (calm ? 0.5 : 1), taper: s => 4 * s * (1 - s),
        color: ['accent', 'core'], glow: 0.64 });
    }
    fx.sound('sparkle', { at, pitch: side > 0 ? 1.32 : 1.04, volume: 0.28 - 0.1 * n / trips });
  }
}

export default defineEffect({
  id: 'light.wall-wave-echo', title: 'Light waves bouncing between walls', category: 'light',
  use: 'Place midway between two walls to show a train of light waves striking each surface and reflecting back.',
  find: { en: ['light waves bouncing between walls', 'reflected wavefronts', 'light pulse between mirrors', 'bouncing light waves'],
    zh: ['光波在两墙间反弹', '光波来回反射', '镜间光脉冲', '反射波前'] },
  events: ['spell.cast', 'shield.hit'], kind: 'sweep', objects: ['reflectors'], elemental: true,
  timing: 'once', duration: 2.8, extent: 2.5, extentMax: 3.6,
  params: {
    gap: { default: 3.36, min: 2.4, max: 4.4, about: 'Distance between the two reflecting surfaces.' },
    height: { default: 1.18, min: 0.88, max: 1.5, about: 'Half-height of the illuminated walls and their waves.' },
    fronts: { default: 4, min: 2, max: 6, about: 'Number of crests in the returning wave train.' },
    spacing: { default: 0.117, min: 0.085, max: 0.17, about: 'Delay between crests in fractions of a crossing.' },
    bend: { default: 0.22, min: 0.1, max: 0.36, about: 'Travel delay at the tips of each curved wavefront.' },
    thickness: { default: 0.102, min: 0.065, max: 0.15, about: 'Width of the luminous bands in scene units.' },
    passes: { default: 4, min: 2, max: 5, about: 'Number of wall-to-wall crossings during the play.' },
    cup: { default: 0, min: 0, max: 1, about: 'Use walls at 0 or cupped hands and arcing light at 1.' },
  },
  variants: {
    cuppedPalms: { about: 'A small golden light hops back and forth between two cupped palms.',
      colors: ['#ffb664', '#a04878', '#ffdf87', '#fffbd8'], params: { cup: 1, fronts: 2, gap: 2.6, passes: 3, spacing: 0.09, height: 1.26 } },
    longEcho: { about: 'A broad fan of violet echoes makes a slow round trip across a wide chamber.',
      colors: ['#ac83ff', '#5354c4', '#f597ff'], params: { gap: 4.2, height: 1.46, fronts: 6, bend: 0.32, passes: 2 }, speed: 0.82 },
    laserPair: { about: 'Two narrow red pulses shuttle rapidly through a short mirror cavity.',
      colors: ['#ff4439', '#ab235c', '#ffae58'], params: { passes: 5, fronts: 2, bend: 0.11, gap: 2.48, height: 0.91, spacing: 0.16 } },
    shockRings: { about: 'Cold bright shock rings rebound tightly between two tall walls in a fast, thick-banded train.',
      colors: ['#7fe9ff', '#2f4bbb', '#ffffff', '#d9fbff'],
      params: { gap: 4.0, height: 1.5, fronts: 6, spacing: 0.092, bend: 0.36, thickness: 0.15, passes: 3 }, speed: 1.12, intensity: 1.1 },
    pulleyRope: { about: 'A warm hemp-coloured rope tremor runs to the far post and rebounds back along the line like a wave off a pulley.',
      colors: ['#dba05a', '#7a4a22', '#ffcd6a', '#ffe6ae'],
      params: { gap: 4.2, height: 0.94, fronts: 2, spacing: 0.13, bend: 0.1, thickness: 0.085, passes: 2, cup: 0 },
      parts: { radiance: { off: true } }, speed: 0.9, intensity: 1.08 },
    hingeSprite: { about: 'A bright golden sprite hops quickly back and forth between two brass door-hinge plates.',
      colors: ['#ffcc55', '#5c4a34', '#ffe8a8', '#ffffff'],
      params: { gap: 2.48, height: 0.96, fronts: 2, spacing: 0.1, bend: 0.12, thickness: 0.11, passes: 5, cup: 0 },
      parts: { radiance: { size: 1.9, brightness: 1.18 }, reflection: { size: 1.4 }, crest: { size: 0.8 }, echoes: { size: 0.55 } },
      glow: 1.3, intensity: 1.12 },
    torchMirror: { about: 'A warm torch beam strikes a mirror and throws a broad patch of golden firelight onto the opposite wall.',
      colors: ['#ff9a3c', '#7a2f0e', '#ffd27a', '#fff7dc'],
      params: { gap: 3.2, height: 1.12, fronts: 2, spacing: 0.095, bend: 0.15, thickness: 0.15, passes: 2, cup: 0 },
      parts: { radiance: { size: 1.18, brightness: 1.16 }, reflection: { size: 1.55 }, crest: { size: 1.1 }, echoes: { size: 0.75 } },
      glow: 1.25, intensity: 1.12 },
  },
  build: draw, reduced: draw,
});
