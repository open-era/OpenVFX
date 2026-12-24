import { defineEffect, ease, fade, keys, clamp01, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const DURATION = 2.2;
/** Flat hosts elevate ground meshes 30 degrees: height shows by sqrt(3/4) and away depth by 1/2. */
const FLAT = Math.sqrt(0.75);
const DEG = Math.PI / 180;
/** Screen x of the log's nose while the hook is still slack. */
const START_NOSE = -0.45;
/** Where the taut rope leaves the scene toward the puller. */
const ANCHOR_X = 1.95;
const ANCHOR_Y = 1.8;

type Param = 'travel' | 'logLength' | 'thickness' | 'bend' | 'bob' | 'wake' | 'droplets' | 'slack';

interface HookFrame {
  /** Centre of the eye, where the rope is tied. */
  eye: [number, number];
  /** Point on the eye ring where the shank joins it. */
  stay: [number, number];
  /** Throat of the bowl, where the shank meets it. */
  throat: [number, number];
  /** Control point of the bowed shank. */
  bow: [number, number];
}

export default defineEffect({
  id: 'water.hook-drag-log',
  title: 'Bending hook dragging a floating log',
  category: 'water',
  use: 'Place on a river or lake where a hook on a taut rope bites the end of a floating log, bows under the load and hauls it through the water.',
  find: {
    en: ['bending hook dragging a floating log', 'hook pulls log through water', 'taut rope and bending iron hook', 'grapple hauling driftwood', 'log towed across the river'],
    zh: ['弯钩拖拽浮木', '铁钩拖木头', '绳索拉浮木', '钩子拖木头过水', '拉原木的水花尾迹'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.0,
  center: [-0.42, 0.5],
  kind: 'cord',
  objects: ['log', 'hook', 'rope'],
  params: {
    travel: { default: 0.85, min: 0.45, max: 1.25, about: 'How far the hook hauls the log along +x, in units.' },
    logLength: { default: 1.9, min: 1.35, max: 2.5, about: 'Length of the floating log between its ends.' },
    thickness: { default: 0.42, min: 0.32, max: 0.56, about: 'Diameter of the log at its sawn end.' },
    bend: { default: 1, min: 0.35, max: 1.7, about: 'How far the iron hook bows and opens under the load.' },
    bob: { default: 1, min: 0.3, max: 1.5, about: 'How much the log heaves, pitches and yaws on the water.' },
    wake: { default: 1, min: 0.6, max: 1.4, about: 'Width and reach of the trailing wake, churn and bow ripples.' },
    droplets: { default: 36, min: 12, max: 64, about: 'Number of water droplets thrown up at the bow.' },
    slack: { default: 0.16, min: 0.04, max: 0.3, about: 'How much the rope sags before it snaps taut, and how hard it quivers.' },
  },
  variants: {
    heavyHaul: {
      about: 'A thick long trunk hauled by a hook that bends deep under the strain in warm river water.',
      colors: ['#d98b3a', '#4e2c1a', '#ffd08a', '#fff3d6'], speed: 0.88,
      params: { logLength: 2.45, thickness: 0.54, travel: 1.15, bend: 1.55, bob: 0.55, wake: 1.25, droplets: 56, slack: 0.12 },
    },
    quickTug: {
      about: 'A short thin log snatched fast by a lightly bent hook with a brief splash.',
      colors: ['#38c4b8', '#0f4d5e', '#a6fff3', '#efffff'], speed: 1.28,
      params: { logLength: 1.35, thickness: 0.32, travel: 0.6, bend: 0.45, bob: 0.8, wake: 0.7, droplets: 16, slack: 0.06 },
    },
    stormSwell: {
      about: 'A rolling swell and a wide wake in cold storm water, with the longest slack line.',
      colors: ['#6e9bd8', '#17315d', '#b9e2ff', '#f1f9ff'], speed: 0.92,
      params: { logLength: 2.05, thickness: 0.46, travel: 1.1, bend: 0.8, bob: 1.5, wake: 1.4, droplets: 46, slack: 0.3 },
    },
    creakSlow: {
      about: 'A slow heavy strain on a still river as the iron hook bows far open.',
      colors: ['#c2613f', '#46202a', '#ffab62', '#ffe9b8'], speed: 0.72,
      params: { logLength: 2.1, thickness: 0.5, travel: 0.9, bend: 1.7, bob: 0.32, wake: 0.65, droplets: 24, slack: 0.22 },
    },
  },
  build(fx) {
    const { travel, logLength, thickness, bend, bob, wake, droplets, slack } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = TAU * fx.rand.next();
    const phase2 = TAU * fx.rand.next();
    const pull = fx.rand.range(0.94, 1.06);
    const r = 0.5 * thickness;
    const r2 = FLAT * r;
    const L = logLength;

    // The play: slack first, then the rope snaps taut and the load bows the hook, then the haul, then it all fades.
    const drag = (u: number): number => ease.smooth(clamp01((u - 0.2) / 0.64));
    const load = (u: number): number => {
      const x = clamp01((u - 0.09) / 0.3);
      const rise = ease.outCubic(x);
      const spring = x >= 1 ? 1 + 0.09 * Math.exp(-5.5 * (u - 0.39)) * Math.sin(22 * (u - 0.39)) : 1;
      return Math.max(0, rise * spring);
    };
    const endFade = keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]);
    const hookEnv = keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]);
    const wakeEnv = keys([0, 0], [0.2, 0.25], [0.36, 1], [0.8, 1], [0.97, 0], [1, 0]);

    // The floating log: heave, pitch and yaw, and the nose where the hook bites.
    const bobAmp = (u: number): number => 0.36 + 0.64 * (1 - 0.55 * clamp01(load(u)));
    const heave = (u: number): number => Math.sin(phase + TAU * 1.35 * u) * bobAmp(u);
    const h3 = (u: number): number => r * (1.02 + 0.26 * bob * pull * heave(u));
    const pitch = (u: number): number => 0.018 + 0.052 * clamp01(load(u)) + 0.022 * bob * Math.sin(phase2 + TAU * 1.1 * u) * bobAmp(u);
    const yaw = (u: number): number => (0.03 + 0.03 * bob) * Math.sin(phase2 + TAU * 0.8 * u + 0.6) * (1 - 0.6 * clamp01(load(u)));
    const noseX = (u: number): number => START_NOSE + travel * pull * drag(u);
    const tailX = (u: number): number => noseX(u) - L * Math.cos(yaw(u));
    /** Screen y of the log's nose axis in the flat projection, shared by the hook. */
    const ny2 = (u: number): number => FLAT * h3(u) + (0.5 * Math.sin(yaw(u)) + FLAT * Math.sin(pitch(u))) * L;
    const roll = (u: number): number => 0.28 * drag(u) + 0.08 * bob * Math.sin(phase2 + TAU * 0.9 * u);

    // The log itself: a lathe-turned trunk floating half in the water, nose to +x.
    const trunk: readonly (readonly [number, number])[] = [
      [0.06, 0], [0.42, 0.018], [0.78, 0.07], [0.95, 0.17], [1.03, 0.34], [0.98, 0.5],
      [1.02, 0.66], [0.95, 0.82], [0.9, 0.93], [0.87, 1],
    ];
    const profile = trunk.map(([q, z]): [number, number] => [(q * r) / L, z]);
    fx.mesh({
      name: 'log', dur: DURATION, size: L * k,
      geometry: { kind: 'lathe', profile, segments: 14 },
      pos: u => [k * tailX(u), 0, k * h3(u)],
      rot: yaw, tilt: u => Math.PI / 2 - pitch(u),
      variation: 0, alpha: endFade,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.02,
      fallback: 'none',
    });

    // The hook: a J-shaped iron bowl around the log's nose, its shank and eye rising to the rope.
    const bowR = (u: number): number => r2 * 1.42 + 0.03 + 0.07 * bend * clamp01(load(u));
    const bowlC = (u: number): [number, number] => [noseX(u) + 0.02, ny2(u) + bowR(u) - 0.62 * r2];
    const phiJoin = 120 * DEG;
    const phiTip = (u: number): number => (355 - 34 * bend * clamp01(load(u))) * DEG;
    const hookFrame = (u: number): HookFrame => {
      const R = bowR(u);
      const [cx, cy] = bowlC(u);
      const throat: [number, number] = [cx + R * Math.cos(phiJoin), cy + R * Math.sin(phiJoin)];
      const lean = 0.5236 - 0.05 * clamp01(load(u));
      const shankLen = 0.6 + 0.04 * bend * clamp01(load(u));
      const eye: [number, number] = [throat[0] + shankLen * Math.cos(lean), throat[1] + shankLen * Math.sin(lean)];
      const stay: [number, number] = [eye[0] - 0.075 * Math.cos(lean), eye[1] - 0.075 * Math.sin(lean)];
      const bowAmount = 0.5 * bend * clamp01(load(u));
      const bow: [number, number] = [
        (stay[0] + throat[0]) / 2 - Math.sin(lean) * bowAmount,
        (stay[1] + throat[1]) / 2 + Math.cos(lean) * bowAmount,
      ];
      return { eye, stay, throat, bow };
    };
    const hookBase = (s: number, u: number): [number, number, number] => {
      const f = hookFrame(u);
      if (s <= 0.42) {
        const t = s / 0.42;
        const a = (1 - t) * (1 - t);
        const b = 2 * t * (1 - t);
        const c = t * t;
        return [
          a * f.stay[0] + b * f.bow[0] + c * f.throat[0],
          a * f.stay[1] + b * f.bow[1] + c * f.throat[1],
          r + 0.05 + 0.1 * t,
        ];
      }
      const t = (s - 0.42) / 0.58;
      const R = bowR(u);
      const [cx, cy] = bowlC(u);
      const phi = phiJoin + (phiTip(u) - phiJoin) * t;
      return [cx + R * Math.cos(phi), cy + R * Math.sin(phi), r + 0.1 + 0.05 * Math.sin(phi - 0.6)];
    };
    const hookOffset = (s: number, u: number, off: number, lift: number): Vec3 => {
      const p = hookBase(s, u);
      const a = hookBase(Math.max(0, s - 0.015), u);
      const b = hookBase(Math.min(1, s + 0.015), u);
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      return [k * (p[0] + (ty / len) * off), k * (p[1] - (tx / len) * off), k * (p[2] + lift)];
    };
    const hookTaper = (s: number): number => {
      const body = 0.55 + 0.45 * clamp01((s - 0.03) / 0.3);
      const tip = clamp01((1 - s) / 0.085);
      return body * tip ** 0.75 * Math.min(1, 0.62 + s * 10);
    };
    fx.ribbon({
      name: 'hook', dur: DURATION, segments: 46,
      path: (s, u) => hookOffset(s, u, 0, 0),
      width: u => 0.15 * k * hookEnv(u),
      taper: hookTaper, alpha: endFade,
      color: ['secondary', 'primary', 'primary', 'accent'], glow: 0.34,
    });
    fx.ribbon({
      name: 'hook', dur: DURATION, segments: 46,
      path: (s, u) => hookOffset(s, u, 0.0495 * hookTaper(s), 0.014),
      width: u => 0.044 * k * hookEnv(u),
      taper: hookTaper, alpha: endFade,
      color: ['accent', 'core', 'core', 'accent'], glow: 0.82,
    });
    fx.shape(ring, {
      name: 'hook', dur: DURATION,
      pos: u => {
        const e = hookFrame(u).eye;
        return [k * e[0], k * e[1], k * (r + 0.09)];
      },
      size: 0.21 * k, alpha: endFade,
      color: 'accent', color2: 'core', glow: 0.62,
      p: { radius: 0.36, width: 0.17, bloom: 0.35 },
    });

    // The rope: slack with a droop, then taut and quivering, receding into depth toward the puller.
    fx.ribbon({
      name: 'rope', dur: DURATION, segments: 30,
      path: (s, u) => {
        const eye = hookFrame(u).eye;
        const dx = ANCHOR_X - eye[0];
        const dy = ANCHOR_Y - eye[1];
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const startX = eye[0] + 0.075 * ux;
        const startY = eye[1] + 0.075 * uy;
        const sag = slack * (1 - 0.86 * clamp01(load(u))) * Math.sin(Math.PI * s);
        const vibAmp = (0.02 + 0.1 * slack) * clamp01(load(u)) * Math.exp(-2.2 * Math.max(0, u - 0.38));
        const vib = vibAmp * Math.sin(TAU * 7.5 * (u * DURATION) - s * 11) * Math.sin(Math.PI * s);
        const x = startX + (ANCHOR_X - startX) * s - uy * vib;
        const y = startY + (ANCHOR_Y - startY) * s + ux * vib - sag;
        const z = (r + 0.09) + (-0.35 - (r + 0.09)) * s;
        return [k * x, k * y, k * z];
      },
      width: u => 0.062 * k * (0.88 + 0.12 * clamp01(load(u))) * hookEnv(u),
      taper: s => Math.min(1, 0.45 + s * 9) * Math.min(1, (1 - s) / 0.24) ** 0.6,
      alpha: endFade,
      color: ['core', 'primary', 'primary', 'secondary'], glow: 0.38,
    });

    // Wake on the water plane: two diverging arms and the churn behind the tail.
    for (const side of [1, -1]) {
      fx.ribbon({
        name: 'wake', space: 'ground', dur: DURATION, segments: 20,
        path: (s, u) => {
          const back = 1 - s;
          const span = 0.16 + 0.55 * drag(u) + 0.15 * wake;
          const spread = (0.14 + 0.4 * wake) * back ** 0.8;
          const wiggle = 0.035 * Math.sin(phase + 9 * back + side) * back;
          return [
            tailX(u) + 0.04 - back * span,
            side * (r2 * 0.92 + spread + wiggle),
            0.012,
          ];
        },
        width: u => (0.09 + 0.11 * wake) * k * wakeEnv(u),
        taper: s => Math.sin(Math.PI * s) ** 0.55, alpha: endFade,
        color: ['secondary', 'primary', 'accent', 'core'], glow: 0.5,
      });
    }
    for (let i = 0; i < 2; i++) {
      fx.ribbon({
        name: 'wake', space: 'ground', dur: DURATION, segments: 18,
        path: (s, u) => {
          const back = 1 - s;
          const span = 0.1 + (0.42 - 0.08 * i) * drag(u) + 0.08 * wake;
          return [
            tailX(u) + 0.05 - back * span,
            (i ? 1 : -1) * back * (0.07 + 0.05 * Math.sin(back * 6 + phase + i * 2.1)),
            0.016 + 0.004 * i,
          ];
        },
        width: u => (0.24 - 0.08 * i) * (0.7 + 0.3 * wake) * k * wakeEnv(u),
        taper: s => Math.sin(Math.PI * s) ** 0.5, alpha: endFade,
        color: i ? ['primary', 'primary', 'accent'] : ['primary', 'accent', 'core'], glow: 0.5,
      });
    }

    // Bow ripples: two arcs of the water pushed ahead of the nose, lying on the water plane.
    for (let i = 0; i < 2; i++) {
      const startAt = 0.26 + 0.19 * i;
      const span = 0.4;
      const phaseAt = (u: number): number => clamp01((u - startAt) / span);
      fx.ribbon({
        name: 'ripples', space: 'ground', dur: DURATION, segments: 18,
        path: (s, u) => {
          const q = phaseAt(u);
          const a = (s * 2 - 1) * 1.12;
          const rad = (0.2 + (0.52 + 0.28 * wake) * ease.outCubic(q)) * (1 - 0.12 * i);
          return [noseX(u) + 0.08 + rad * Math.cos(a), rad * Math.sin(a) * 0.94, 0.02];
        },
        width: u => (0.055 + 0.045 * wake) * k * Math.sin(Math.PI * phaseAt(u)) ** 0.7,
        taper: s => Math.sin(Math.PI * s) ** 0.55,
        alpha: u => Math.sin(Math.PI * phaseAt(u)) ** 0.5,
        color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.45,
      });
    }

    // Spray: droplets and thin mist thrown up around the bow, spread through the scene's depth.
    const midBow = START_NOSE + travel * 0.45 + 0.05;
    fx.field({
      name: 'spray', sprite: 'spark', count: Math.round(droplets * fx.intensity),
      at: 0.28, emit: 1.2, life: [0.24, 0.4],
      from3d: { shape: 'box', w: (0.55 + travel * 0.85) * k, h: 0.07 * k, d: (0.3 + 2 * r) * k, at: [midBow * k, 0.05 * k, 0] },
      dir: Math.PI / 2, spread: 2.1, tilt: 0.28,
      speed: [0.55 * k, 1.85 * k], gravity: 10.5, drag: 0.4, dragZ: 0.7,
      size: [0.035 * k, 0.08 * k], aspect: [1.3, 2.1], rot: 'velocity',
      color: ['core', 'primary', 'accent'],
      sizeOver: u => 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.15)),
      alphaOver: fade(0.06, 0.45), glow: 0.45,
    });
    fx.field({
      name: 'spray', sprite: 'mote', count: Math.max(4, Math.round(droplets * 0.3 * fx.intensity)),
      at: 0.3, emit: 1.15, life: [0.4, 0.62],
      from3d: { shape: 'box', w: (0.55 + travel * 0.85) * k, h: 0.05 * k, d: (0.4 + 2 * r) * k, at: [midBow * k, 0.1 * k, 0] },
      dir: Math.PI / 2, spread: 1.6, tilt: 0.22,
      speed: [0.25 * k, 0.85 * k], gravity: 0.8, drag: 1.6, dragZ: 1.2,
      size: [0.07 * k, 0.17 * k],
      color: ['core', 'primary', 'accent'],
      sizeOver: u => 0.7 + 0.7 * u, alphaOver: fade(0.1, 0.5), glow: 0.35, alpha: 0.8,
    });

    fx.signal('taut', 0.39 * DURATION);
    fx.feel({ at: 0.39 * DURATION, shake: 0.08 });
    fx.sound('sweep', { at: 0.1 * DURATION, volume: 0.45, pitch: 0.7 });
    fx.sound('splash', { at: 0.34 * DURATION, volume: 0.75, pitch: 0.84 });
  },
});
