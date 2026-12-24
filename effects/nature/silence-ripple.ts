import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hushRipple } from '../../shapes/nature-silence-ripple.ts';

const DURATION = 2.8;
/** Front-to-back half-depth of the grass patch as a share of its width. */
const DEPTH = 0.72;
/** When the ripple leaves the centre, how long the blades sprout, how long they take to dim after it passes, and when they draw back. */
const T0 = 0.04;
const GROW = 0.2;
const HUSH = 0.3;
const RETRACT0 = DURATION - 0.55;
const UP = Math.PI / 2;

type Params =
  | 'blades' | 'height' | 'width' | 'span' | 'reach' | 'travel' | 'thickness' | 'dim' | 'bow' | 'sway' | 'echoes' | 'wobble'
  | 'motes';

type Blade = {
  rx: number;
  rz: number;
  yaw: number;
  len: number;
  wid: number;
  lean: number;
  droop: number;
  phase: number;
  sway: number;
  /** Seconds when the ripple front reaches this root (Infinity when it never does). */
  arrive: number;
};

type Section = { a: number; b: number; role: Role };

const SECTIONS: readonly Section[] = [
  { a: 0, b: 0.3, role: 'secondary' },
  { a: 0.27, b: 0.56, role: 'primary' },
  { a: 0.53, b: 0.81, role: 'primary' },
  { a: 0.78, b: 1, role: 'accent' },
];

/** Shared builder for the full play and the calm reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { blades, height, width, span, reach, travel, thickness, dim, bow, sway, echoes, wobble, motes } =
    fx.p as Record<Params, number>;
  const D = fx.duration;
  const n = Math.max(1, Math.round(blades * fx.intensity));
  const nEcho = Math.min(3, Math.max(0, Math.round(calm ? Math.min(echoes, 1) : echoes)));
  const R = reach;
  const salt = fx.rand.next();
  const frontAt = (t: number): number => R * ease.inOut(clamp01((t - T0) / travel));
  const arrivalAt = (d: number): number => {
    if (d > R) return Infinity;
    const u = d / R;
    return T0 + travel * (u < 0.5 ? Math.sqrt(u * 0.5) : 1 - Math.sqrt((1 - u) * 0.5));
  };
  const growAt = (t: number): number => ease.outCubic(clamp01(t / GROW));
  const retractAt = (t: number): number => 1 - ease.in(clamp01((t - RETRACT0) / (D - RETRACT0 - 0.05)));
  const envAt = (t: number): number => growAt(t) * retractAt(t);
  const endFade = (u: number): number => 1 - ease.smooth(clamp01((u - 0.68) / 0.24));
  // Half-size of the ground quad: the front, its ragged wobble, half the crest and a soft margin, kept inside uv 0.92.
  const quad = (R + Math.max(thickness * 0.5, wobble) + 0.18) / 0.92;
  const crestAt = (t: number): number =>
    thickness * ease.outCubic(clamp01((t - T0) / 0.22)) * (1 - 0.45 * ease.in(clamp01((t - T0) / Math.max(0.2, travel))));

  // 1. The silence ripple on the ground: a bright ragged crest with a muted wake trailing inside it.
  fx.shape(hushRipple, {
    name: 'ripple',
    space: 'ground',
    pos: [0, 0, 0.02],
    dur: D,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.45,
    alpha: endFade,
    p: {
      scale: quad,
      front: (u) => frontAt(u * D),
      width: (u) => crestAt(u * D),
      wobble,
      salt,
    },
  });

  // 2. Quieter echo ripples trailing behind the crest.
  for (let j = 0; j < nEcho; j++) {
    const lag = travel * (0.13 + 0.11 * j) + 0.04;
    const start = T0 + lag;
    const dur = D - start;
    const strength = (calm ? 0.4 : 0.52) / (1 + 0.55 * j);
    const ew = thickness * (0.42 - 0.08 * j);
    fx.shape(ring, {
      name: 'echo',
      space: 'ground',
      pos: [0, 0, 0.015],
      at: start,
      dur,
      size: quad,
      color: 'primary',
      color2: 'accent',
      glow: 0.32,
      p: {
        radius: (u) => clamp01(frontAt(start + u * dur - lag) / quad),
        width: (u) => Math.max(0.014, (ew * (1 - 0.6 * u)) / quad),
        bloom: 0.5,
      },
      alpha: (u) => strength * (1 - 0.3 * u) * (1 - ease.in(clamp01((u - 0.66) / 0.34))),
    });
  }

  // 3. Grass: blades rooted across the patch in space, each swaying until the ripple reaches it, then bowing and dimming.
  const list: Blade[] = [];
  for (let i = 0; i < n; i++) {
    const ang = fx.rand.next() * TAU;
    const rr = Math.sqrt(fx.rand.next()) * span;
    const rx = Math.cos(ang) * rr;
    const rz = Math.sin(ang) * rr * DEPTH;
    const d = Math.hypot(rx, rz);
    const outward = d > 0.05 ? Math.atan2(rz, rx) : fx.rand.next() * TAU;
    const edge = rr / Math.max(span, 0.01);
    list.push({
      rx,
      rz,
      yaw: outward + fx.rand.range(-0.55, 0.55),
      len: height * fx.rand.range(0.58, 1.16) * (1.1 - 0.36 * edge),
      wid: width * fx.rand.range(0.78, 1.12),
      lean: fx.rand.range(-0.08, 0.18) + 0.16 * edge + 0.07 * edge * edge,
      droop: fx.rand.range(0.72, 1.1),
      phase: fx.rand.next(),
      sway: fx.rand.range(0.1, 0.2),
      arrive: arrivalAt(d),
    });
  }
  list.sort((a, b) => a.rz - b.rz);
  const count = list.length;
  const calmSway = calm ? 0.3 : 1;

  for (const sec of SECTIONS) {
    fx.sprites({
      name: 'grass',
      sprite: 'disc',
      count,
      at: 0,
      life: D,
      alphaOver: 1,
      glow: 0,
      size: 0.1,
      color: sec.role,
      from: { shape: 'point', at: [0, 0] },
      depthOffset: 0,
      each(p) {
        const b = list[p.i % count]!;
        const t = p.u * D;
        const env = envAt(t);
        if (env <= 0.002) {
          p.alpha = 0;
          p.size = 0;
          return;
        }
        const h = Number.isFinite(b.arrive) ? ease.smooth(clamp01((t - b.arrive) / HUSH)) : 0;
        const amp = calmSway * sway * (1 - h);
        const osc = Math.sin(TAU * (0.58 * t + b.phase + 0.17 * b.yaw));
        const yaw = b.yaw + 0.16 * amp * Math.sin(TAU * (0.58 * t + b.phase + 0.31));
        const rest = b.lean + b.sway * amp * osc;
        const B = bow * b.droop * h * (calm ? 0.78 : 1);
        const total = b.len * env;
        const pt = (s: number): readonly [number, number, number] => {
          let x = 0;
          let y = 0;
          let z = 0;
          const steps = 4;
          const ds = s / steps;
          for (let k = 0; k < steps; k++) {
            const q = (k + 0.5) * ds;
            const th = rest + B * q * q;
            const hor = Math.sin(th) * total * ds;
            x += Math.cos(yaw) * hor;
            y += Math.cos(th) * total * ds;
            z += Math.sin(yaw) * hor;
          }
          return [b.rx + x, Math.max(0, y), b.rz + z];
        };
        const p0 = pt(sec.a);
        const p1 = pt(sec.b);
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const l2 = Math.hypot(dx, dy);
        const sm = (sec.a + sec.b) * 0.5;
        const base = p.size;
        p.size = base * (b.wid / 0.1) * (1 - 0.64 * sm) * env;
        p.aspect = Math.max(0.5, (l2 * 0.57) / Math.max(p.size, 1e-4));
        p.rot = Math.atan2(dy, dx);
        p.x += (p0[0] + p1[0]) * 0.5;
        p.y += (p0[1] + p1[1]) * 0.5;
        p.z += (p0[2] + p1[2]) * 0.5;
        p.alpha = clamp01(env * 6) * p.alpha;
        // The hush dims and greys the blade behind the ripple; the game's own colours stay underneath.
        const shade = 1 - dim * h;
        const r = p.rgb[0] * shade;
        const g = p.rgb[1] * shade;
        const bl = p.rgb[2] * shade;
        const lum = 0.3 * r + 0.59 * g + 0.11 * bl;
        const grey = 0.35 * h;
        p.rgb[0] = r + (lum - r) * grey;
        p.rgb[1] = g + (lum - g) * grey;
        p.rgb[2] = bl + (lum - bl) * grey;
      },
    });
  }

  // 4. Pale hush motes lifted off the grass at spots around the patch as the front passes each one.
  const nMotes = Math.max(0, Math.round(motes * fx.intensity * (calm ? 0.45 : 1)));
  if (nMotes > 0) {
    const spots = Math.min(6, Math.max(1, Math.round(nMotes / 3)));
    const per = Math.max(1, Math.round(nMotes / spots));
    const sp = calm ? 0.6 : 1;
    for (let s = 0; s < spots; s++) {
      const aa = (s + 0.35 + 0.3 * fx.rand.next()) * (TAU / spots) + fx.rand.range(-0.3, 0.3);
      const rr = span * fx.rand.range(0.28, 0.88);
      const rx = Math.cos(aa) * rr;
      const rz = Math.sin(aa) * rr * DEPTH;
      const arrive = arrivalAt(Math.hypot(rx, rz));
      const h0 = height * fx.rand.range(0.35, 0.8);
      if (Number.isFinite(arrive) && arrive + 0.72 <= D - 0.05) fx.sprites({
        name: 'motes',
        sprite: 'mote',
        at: arrive,
        count: per,
        life: [0.42, 0.72],
        from: { shape: 'point', at: [rx, h0] },
        flight: { from3d: { shape: 'sphere', at: [rx, h0, rz], r: 0.16 }, tilt: 0.3, dragZ: 1.3, flowZ: 0.08 },
        dir: UP,
        spread: 1.1,
        speed: [0.22 * sp, 0.72 * sp],
        gravity: -0.34,
        drag: 1.5,
        size: [0.06, 0.11],
        sizeOver: keys([0, 0], [0.2, 1], [1, 0]),
        alphaOver: fade(0.14, 0.45),
        color: ['core', 'accent', 'primary'],
        glow: 0.7,
      });
    }
  }

  fx.sound('sweep', { at: T0, pitch: calm ? 0.85 : 0.72, volume: calm ? 0.22 : 0.3 });
  fx.sound('shimmer', { at: T0 + 0.08, pitch: 0.85, volume: 0.14 });
}

export default defineEffect({
  id: 'nature.silence-ripple',
  title: 'Silence ripple dims grass',
  category: 'nature',
  use: 'Play on a grassy patch when a hush spell or silencing pulse should ripple outward and dim every blade it passes.',
  find: {
    en: [
      'expanding silence ripple dims grass',
      'hush wave dims a grassy patch',
      'silence ripple over grass',
      'quiet pulse dulls meadow blades',
      'muting ring hushes grass',
      'desaturating wave through turf',
    ],
    zh: ['寂静波纹使草丛变暗', '沉默涟漪掠过草地', '消音波扩散变暗草', '静默扩散草地', '草地变暗波纹'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 3.15,
  extentMax: 5,
  center: [0, -0.6],
  kind: 'wave',
  objects: [],
  params: {
    blades: { default: 90, min: 28, max: 112, about: 'How many grass blades grow in the patch. Rounded to a whole number.' },
    height: { default: 1.3, min: 0.65, max: 1.8, about: 'Height of the tallest grass blades in units.' },
    width: { default: 0.135, min: 0.07, max: 0.2, about: 'Breadth of a blade near its root in units.' },
    span: { default: 2.15, min: 1.5, max: 3, about: 'Radius of the grassy patch around the centre in units.' },
    reach: { default: 2.45, min: 1.8, max: 3.4, about: 'How far the silence ripple expands from the centre in units.' },
    travel: { default: 1.5, min: 0.7, max: 1.8, about: 'Seconds the ripple takes to reach its full reach.' },
    thickness: { default: 0.26, min: 0.14, max: 0.44, about: 'Thickness of the bright ripple crest in units.' },
    dim: { default: 0.5, min: 0.25, max: 0.78, about: 'How much the grass darkens and greys behind the ripple, as a share of its light.' },
    bow: { default: 0.34, min: 0.06, max: 0.62, about: 'How far the hushed blades bow outward and down in radians.' },
    sway: { default: 1, min: 0, max: 1.8, about: 'How much the blades sway before the hush reaches them; 0 holds them still.' },
    echoes: { default: 2, min: 0, max: 3, about: 'Quieter echo ripples trailing the crest, 0 for none.' },
    wobble: { default: 0.26, min: 0.05, max: 0.5, about: 'How ragged and uneven the ripple edge is.' },
    motes: { default: 20, min: 0, max: 32, about: 'Pale hush motes lifted off the grass as the ripple passes, 0 for none.' },
  },
  variants: {
    deepHush: {
      about: 'A slow, wide hush that dims a dense meadow to deep shade with thick trailing echoes.',
      speed: 0.82,
      colors: ['#3f6b4a', '#16241d', '#6fae74', '#d9ffe4'],
      params: { blades: 100, height: 1.25, span: 2.8, reach: 3.3, travel: 1.7, thickness: 0.44, dim: 0.74, bow: 0.5, echoes: 3, motes: 24 },
    },
    quickHush: {
      about: 'A quick, tight ripple that barely dims short grass and leaves no echoes.',
      speed: 1.35,
      params: { blades: 40, height: 0.7, span: 1.7, reach: 1.95, travel: 0.72, thickness: 0.16, dim: 0.34, bow: 0.12, sway: 1.6, echoes: 0, wobble: 0.08, motes: 8 },
    },
    withering: {
      about: 'Tall dry grass bows low and dims to dark straw as a slow ripple crosses it.',
      colors: ['#d8b062', '#5c4220', '#ffe4a0', '#fff9e2'],
      speed: 0.85,
      params: { blades: 60, height: 1.6, width: 0.16, span: 2.4, reach: 2.7, travel: 1.4, thickness: 0.38, dim: 0.74, bow: 0.6, sway: 0.6, echoes: 1, motes: 22 },
    },
    moonMeadow: {
      about: 'A cool blue moonlit meadow crossed by a slow ripple with many drifting hush motes.',
      colors: ['#6ec8ff', '#1b3a6b', '#a9e6ff', '#eefaff'],
      params: { blades: 96, height: 1.15, span: 2.5, reach: 3, travel: 1.6, thickness: 0.28, dim: 0.62, echoes: 3, motes: 32, sway: 1.3 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
