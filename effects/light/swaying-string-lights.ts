import { clamp01, defineEffect, TAU, type Fx, type Role } from '../../core/index.ts';

type Params = 'count' | 'span' | 'sag' | 'sway' | 'breeze' | 'bulbs' | 'drop' | 'twinkles' | 'wire';

/** Four seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 4;
/** Mark shapes are drawn inside 0.86 of the quad they are given: divide for the visible radius in effect units. */
const MARK = 0.86;

interface Bulb {
  /** Place along the cord, 0 at the left anchor and 1 at the right. */
  s: number;
  /** Stem length below the cord. */
  drop: number;
  /** Visible glass radius. */
  r: number;
  role: Role;
  swingPhase: number;
  n1: number;
  n2: number;
  p1: number;
  p2: number;
  sh1: number;
  sh2: number;
  base: number;
}

function garland(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.solid === 0;
  const pix = fx.look.theme.pixel > 0;
  // Hard-edged styles enlarge small marks by `chunk`; ease that back so the bulbs keep their spacing.
  const grow = 1 / Math.pow(fx.look.chunk, 0.85);
  const sized = (radius: number) => (radius * grow) / MARK;
  const motion = calm ? 0.22 : 1;
  const span = p.span;
  const sag = p.sag;
  const swayA = p.sway * motion;
  const breezeA = p.breeze * motion;
  const phi0 = fx.rand.angle();
  const phi1 = fx.rand.angle();
  const wire = p.wire;
  const wireSize = sized(wire / 2);
  const capSize = sized(wire * 0.8);
  const stemSize = sized(wire * 0.26);

  // Rest pose in 3D: a slack parabola hanging between two anchors at z = 0.
  const rest = (s: number): [number, number, number] => [
    (s - 0.5) * span,
    sag * 0.5 - sag * 4 * s * (1 - s),
    0,
  ];

  // A slightly raised view: depth lifts and shifts the flat projection a little, so the breeze reads in 2D.
  // The flat hosts clip z past about one pixel, so the same 3D sway is fitted to their depth slab here.
  const TILT_X = 0.1;
  const TILT_Y = 0.26;
  const SLAB = 0.014;
  const slab = SLAB / Math.max(1e-4, breezeA * 1.35 + 0.22 * p.drop);
  const view = (x: number, y: number, z: number): [number, number, number] => [
    x + z * TILT_X, y + z * TILT_Y, z * slab,
  ];

  // Arc-length table of the rest pose, so bulbs are spaced evenly along the slack cord.
  const STEPS = 48;
  const arc: number[] = [0];
  let total = 0;
  let last = rest(0);
  for (let i = 1; i <= STEPS; i++) {
    const next = rest(i / STEPS);
    total += Math.hypot(next[0] - last[0], next[1] - last[1], next[2] - last[2]);
    arc.push(total);
    last = next;
  }
  const sAt = (frac: number): number => {
    const d = clamp01(frac) * total;
    let j = 1;
    while (j < STEPS && arc[j]! < d) j++;
    const a = arc[j - 1]!;
    const b = arc[j]!;
    const lo = (j - 1) / STEPS;
    return lo + (b > a ? (d - a) / (b - a) : 0) / STEPS;
  };

  const count = Math.max(3, Math.round(p.count * Math.min(1.7, Math.max(0.6, fx.intensity))));
  const tw = Math.max(1, Math.round(p.twinkles));
  const bulbs: Bulb[] = [];
  for (let i = 0; i < count; i++) {
    const frac = 0.05 + (i / (count - 1)) * 0.9;
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const r4 = fx.rand.next();
    const rb = fx.rand.next();
    const n1 = calm ? 1 : Math.max(1, Math.round(tw * (0.6 + 0.7 * r1)));
    const n2 = calm ? 2 : Math.max(2, Math.min(18, Math.round(n1 * (1.5 + 0.9 * r2))));
    bulbs.push({
      s: sAt(frac),
      drop: p.drop * fx.rand.range(0.78, 1.2),
      r: p.bulbs * k * fx.rand.range(0.9, 1.1),
      role: i % 2 === 1 ? 'accent' : 'primary',
      swingPhase: fx.rand.angle(),
      n1,
      n2,
      p1: fx.rand.next(),
      p2: fx.rand.next(),
      sh1: calm ? 1.8 : 3.5 + 4.5 * r3,
      sh2: calm ? 1.8 : 3 + 4 * r4,
      base: calm ? 0.3 : 0.07 + 0.2 * rb,
    });
  }

  // The swaying cord in space: sideways swing in x, forward-and-back breeze in z, a small bob in y.
  const cordAt = (s: number, theta: number): [number, number, number] => {
    const f = 4 * s * (1 - s);
    const [x0, y0, z0] = rest(s);
    const x = x0 + f * (swayA * Math.sin(theta + phi0) + 0.34 * swayA * Math.sin(2 * theta + 3.1 * s + phi1));
    const z = z0 + f * (breezeA * Math.sin(theta + phi0 + 1.15) + 0.3 * breezeA * Math.sin(2 * theta - 2.4 * s + phi1));
    const y = y0 + f * (0.055 * sag * Math.sin(2 * theta + phi1 + 0.6));
    return view(x, y, z);
  };

  const bulbAt = (b: Bulb, theta: number) => {
    const f = 4 * b.s * (1 - b.s);
    const [x0, y0, z0] = rest(b.s);
    const cx3 = x0 + f * (swayA * Math.sin(theta + phi0) + 0.34 * swayA * Math.sin(2 * theta + 3.1 * b.s + phi1));
    const cz3 = z0 + f * (breezeA * Math.sin(theta + phi0 + 1.15) + 0.3 * breezeA * Math.sin(2 * theta - 2.4 * b.s + phi1));
    const cy3 = y0 + f * (0.055 * sag * Math.sin(2 * theta + phi1 + 0.6));
    const c = view(cx3, cy3, cz3);
    const tx = 0.2 * motion * Math.sin(theta + phi0 - 2.2 * b.s + b.swingPhase);
    const tz = 0.17 * motion * Math.sin(theta + phi0 + 1.15 - 2.2 * b.s + b.swingPhase + 0.8);
    const dx = b.drop * Math.sin(tx);
    const dz = b.drop * Math.sin(tz);
    const dy = -Math.sqrt(Math.max(0, b.drop * b.drop - dx * dx - dz * dz));
    const q = view(cx3 + dx, cy3 + dy, cz3 + dz);
    return { x: q[0], y: q[1], z: q[2], cx: c[0], cy: c[1], cz: c[2] };
  };

  const lit = (b: Bulb, u: number): number => {
    const w1 = 0.5 + 0.5 * Math.cos(TAU * (b.n1 * u + b.p1));
    const w2 = 0.5 + 0.5 * Math.cos(TAU * (b.n2 * u + b.p2));
    const flash = Math.min(1, Math.pow(w1, b.sh1) + 0.72 * Math.pow(w2, b.sh2));
    return clamp01(b.base + (1 - b.base) * flash);
  };

  const phase = (t: number) => {
    const w = t / PERIOD;
    const u = w - Math.floor(w);
    return { u, theta: TAU * u };
  };

  // The cord: a string of overlapping elongated marks riding the swaying curve through space.
  const segments = 22;
  fx.sim({
    name: 'cord',
    init: () => 0,
    step() {},
    draw(_state, pen, t) {
      const { theta } = phase(t);
      let prev = cordAt(0, theta);
      for (let j = 1; j <= segments; j++) {
        const next = cordAt(j / segments, theta);
        const dx = next[0] - prev[0];
        const dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy);
        pen.mark({
          sprite: 'disc', color: 'secondary',
          x: (prev[0] + next[0]) * 0.5, y: (prev[1] + next[1]) * 0.5, z: (prev[2] + next[2]) * 0.5,
          size: wireSize, aspect: len > 1e-4 ? Math.max(1.4, (len * 0.63) / wireSize) : 1.4,
          rot: Math.atan2(dy, dx), glow: 0.1,
        });
        prev = next;
      }
      // Small tie knots where the cord meets its two anchors.
      for (const end of [0, 1]) {
        const q = cordAt(end, theta);
        pen.mark({ sprite: 'disc', color: 'primary', x: q[0], y: q[1], z: q[2], size: capSize, glow: 0.2 });
      }
    },
  });

  // Sockets: a coloured cap on the cord and a short stem down to each bulb.
  fx.sim({
    name: 'sockets',
    init: () => 0,
    step() {},
    draw(_state, pen, t) {
      const { theta } = phase(t);
      for (const b of bulbs) {
        const q = bulbAt(b, theta);
        pen.mark({ sprite: 'disc', color: b.role, x: q.cx, y: q.cy, z: q.cz, size: capSize, glow: 0.12 });
        const dx = q.x - q.cx;
        const dy = q.y - q.cy;
        const len = Math.hypot(dx, dy);
        if (len > 0.02) {
          pen.mark({
            sprite: 'disc', color: 'secondary',
            x: (q.cx + q.x) * 0.5, y: (q.cy + q.y) * 0.5, z: (q.cz + q.z) * 0.5,
            size: stemSize, aspect: Math.max(1.2, (len * 0.7) / stemSize),
            rot: Math.atan2(dy, dx), glow: 0.1,
          });
        }
      }
    },
  });

  // Glass bulbs: dim glass in the theme's deep shade; when a bulb twinkles it takes its own colour (primary or
  // accent), swells and shows a hot core.
  fx.sim({
    name: 'bulbs',
    init: () => 0,
    step() {},
    draw(_state, pen, t) {
      const { u, theta } = phase(t);
      for (const b of bulbs) {
        const q = bulbAt(b, theta);
        const level = lit(b, u);
        const bright = level > 0.4;
        pen.mark({
          sprite: 'mote', color: bright ? b.role : 'secondary', x: q.x, y: q.y, z: q.z,
          size: sized(b.r * (0.76 + 0.38 * level)), alpha: soft ? 0.55 + 0.45 * level : 1,
          glow: 0.35 + 0.45 * level,
        });
        pen.mark({
          sprite: 'disc', color: 'core', x: q.x, y: q.y, z: q.z + 0.002,
          size: sized(b.r * (0.1 + 0.42 * level)), alpha: soft ? 0.25 + 0.75 * level : 1,
          glow: 0.7 + 0.3 * level,
        });
      }
    },
  });

  // Twinkles: soft halos and star glints when a bulb flares; solid star glints in the flat themes.
  fx.sim({
    name: 'twinkles',
    init: () => 0,
    step() {},
    draw(_state, pen, t) {
      const { u, theta } = phase(t);
      for (const b of bulbs) {
        const q = bulbAt(b, theta);
        const level = lit(b, u);
        if (soft) {
          pen.mark({
            sprite: 'glow', color: level > 0.4 ? b.role : 'secondary', x: q.x, y: q.y, z: q.z,
            size: sized(b.r * (1.9 + 1.5 * level)), alpha: 0.12 + 0.52 * level, glow: 0.95,
          });
          if (level > 0.48) {
            pen.mark({
              sprite: 'flare', color: 'core', x: q.x, y: q.y, z: q.z + 0.003,
              size: sized(b.r * (1.0 + 2.0 * (level - 0.48))), alpha: (level - 0.48) * 1.9,
              rot: b.swingPhase, glow: 1,
            });
          }
        } else {
          pen.mark({
            sprite: 'flare', color: b.role, x: q.x, y: q.y, z: q.z + 0.003,
            size: sized(b.r * (0.32 + 1.5 * level)), alpha: 1, rot: pix ? 0 : b.swingPhase, glow: 0.8,
          });
        }
      }
    },
  });

  fx.sound('sparkle', { loop: true, volume: 0.14, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.swaying-string-lights',
  title: 'Swaying twinkling string lights',
  category: 'light',
  use: 'Hang this looped garland across a street, market stall or porch to fill the scene with swaying string lights that twinkle at random.',
  find: {
    en: ['swaying string lights twinkling randomly', 'twinkling fairy lights on a swaying cord', 'randomly blinking string lights', 'festoon lights swaying in a breeze', 'random twinkle garland'],
    zh: ['摇曳的灯串随机闪烁', '随风摇摆的彩灯串', '随机闪烁的节日灯串', '摇曳生辉的灯串'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 3.05,
  extentMax: 4.1,
  kind: 'glints',
  objects: ['cord', 'sockets'],
  params: {
    count: { default: 13, min: 5, max: 22, about: 'Number of bulbs hanging along the string.' },
    span: { default: 5, min: 3.4, max: 6.6, about: 'Distance between the two anchor points of the string.' },
    sag: { default: 1.25, min: 0.35, max: 1.9, about: 'How far the middle of the string dips below the anchors.' },
    sway: { default: 0.4, min: 0, max: 0.7, about: 'Sideways swing of the belly of the string in units, 0 for a still cord.' },
    breeze: { default: 0.85, min: 0.2, max: 1.5, about: 'How far the belly swings toward and away from the viewer.' },
    bulbs: { default: 0.16, min: 0.09, max: 0.24, about: 'Radius of each glass bulb.' },
    drop: { default: 0.2, min: 0.06, max: 0.4, about: 'Length of the stem each bulb hangs below the cord.' },
    twinkles: { default: 3, min: 1, max: 6, about: 'Average twinkles each bulb gives in one four-second loop.' },
    wire: { default: 0.055, min: 0.03, max: 0.09, about: 'Thickness of the cord and its hanging stems.' },
  },
  variants: {
    festivalWarm: {
      about: 'A deep swag of warm amber bulbs twinkles slowly for a lantern festival.',
      colors: ['#ffb347', '#c2410c', '#ffd96a', '#fff6d6'],
      params: { count: 15, sag: 1.55, twinkles: 2, drop: 0.26, sway: 0.28 },
      speed: 0.8,
    },
    partyLights: {
      about: 'A tight bright string of many small bulbs flashes quickly in pink and gold for a party.',
      colors: ['#ff2d95', '#7a00ff', '#fff36b', '#ffffff'],
      params: { count: 20, span: 5.8, sag: 0.85, twinkles: 6, bulbs: 0.13, sway: 0.26 },
    },
    fairyCanopy: {
      about: 'Fine green bulbs on a long high swag toss about on a strong breeze.',
      colors: ['#7cff6b', '#0f7a4e', '#d8ffb0', '#ffffff'],
      params: { count: 22, span: 6.4, sag: 1.7, bulbs: 0.09, drop: 0.1, sway: 0.5, breeze: 1.2, twinkles: 4 },
    },
    steadyLanterns: {
      about: 'A few large coral lanterns sway widely and breathe a slow, unhurried glow.',
      colors: ['#ff6b5e', '#8c2a5b', '#ffd17a', '#fff4e0'],
      params: { count: 7, bulbs: 0.23, drop: 0.34, twinkles: 1, sway: 0.5, breeze: 0.4, sag: 1.4 },
      speed: 0.75,
    },
  },
  build: fx => garland(fx, false),
  reduced: fx => garland(fx, true),
});
