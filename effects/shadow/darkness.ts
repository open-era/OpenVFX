import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { beamWedge } from '../../shapes/shadow-beam.ts';

type Param =
  | 'beamWidth' | 'reach' | 'sweepArc' | 'sweeps' | 'tilt' | 'hotCore' | 'dust' | 'flare' | 'linger' | 'drift' | 'sink' | 'lamp';

/** One sweep of the flashlight takes this long. 3 s is a whole number of frames at 12 and 15 drawings a second. */
const PERIOD = 3;
/** Seconds the light takes to go out after stop(). */
const RELEASE = 0.6;
const TAU = Math.PI * 2;

/** A speck of dust hanging in the stairwell. `lit` is 1 while the cone is on it and drains away once it has passed. */
interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Random phase that keeps neighbouring specks from drifting in step. */
  ph: number;
  /** Own size, in units. */
  s: number;
  lit: number;
}

interface Dust {
  motes: Mote[];
}

/** Where the cone points at layer time u (0..1 over one period): the tilt, swung `sweeps` times to either side, starting at one end of the swing. */
function aimAt(u: number, tilt: number, arc: number, sweeps: number): number {
  return tilt + arc * Math.cos(TAU * sweeps * u);
}

function beam(fx: Fx<Param>): void {
  const R = fx.p.reach;
  const half = fx.p.beamWidth;
  const arc = fx.p.sweepArc;
  const sweeps = Math.max(1, Math.round(fx.p.sweeps));
  const tilt = fx.p.tilt;
  const hot = fx.p.hotCore;
  const n = fx.intensity;
  // Soft-light themes get pools of glow and a translucent outer cone; flat themes draw it solid.
  const soft = fx.look.edge > 0.2;
  const aim = (u: number): number => aimAt(u, tilt, arc, sweeps);
  const shut = (e: number): number => 1 - ease.smooth(Math.min(1, e / 0.8));
  const shutting = { size: shut };

  // ---- the cone: a solid wedge of light from the lamp, swinging to and fro. Painted lamp to far end in core, primary
  // and secondary, with a hotter wedge down its middle. It is one shape on a quad a little bigger than the beam's own box, turned about the lamp, so a game's stretch moves it exactly as it moves the rest.
  fx.shape(beamWedge, {
    name: 'beam',
    facing: 'upright',
    pos: (u: number): [number, number, number] => {
      const a = aim(u);
      return [0.5 * R * Math.cos(a), 0.5 * R * Math.sin(a), 0];
    },
    size: [0.8 * R, 1.6 * R * Math.tan(half)], rot: aim, color: 'core', color2: 'primary', color3: 'secondary',
    alpha: soft ? 0.85 : 1, glow: 0.8, p: { hot, haze: 0.5 }, close: shutting,
  });
  // Two faint flaring side ribbons extend the cone into front/back Z depth from side angles.
  for (const zSide of [-1, 1]) {
    fx.ribbon({
      name: 'beam', segments: 8, glow: soft ? 0.55 : 0.2,
      path: (s, u) => {
        const a = aim(u);
        const d = s * 0.96 * R;
        return [d * Math.cos(a), d * Math.sin(a), zSide * d * Math.tan(half) * 0.72];
      },
      width: 0.42 * R * Math.tan(half), taper: (s) => 0.14 + 0.86 * s,
      color: ['core', 'primary', 'secondary'], alpha: soft ? 0.34 : 0.5,
      close: { size: (e) => Math.max(0, 1 - e / 0.28), alpha: (e) => Math.max(0, 1 - e / 0.25) },
    });
  }

  // The bright patch where the cone lands on the wall: a disc oriented slightly back toward the lamp.
  fx.shape(disc, {
    name: 'spot',
    facing: [-0.22, 0, 0.975],
    pos: (u: number): [number, number, number] => {
      const a = aim(u);
      return [0.96 * R * Math.cos(a), 0.96 * R * Math.sin(a), 0];
    },
    size: (0.96 * R * Math.min(Math.tan(half), 0.3) * 0.6) / 0.8, color: 'accent', color2: 'core', alpha: soft ? 0.7 : 1, glow: 0.7,
    p: { radius: 0.8, hole: -1, bloom: 0.5 }, close: shutting,
  });

  // ---- the lamp itself, with a soft halo in light themes
  const L = fx.p.lamp;
  if (soft) {
    fx.shape(glow, {
      name: 'lamp', size: 1.5 * L, color: 'primary', color2: 'core', alpha: 0.45, glow: 1, p: { power: 1.6 }, close: shutting,
    });
  }
  fx.shape(disc, {
    name: 'lamp', size: 0.32 * L, color: 'primary', color2: 'core', glow: 1, p: { radius: 0.85, hole: -1, bloom: 0.6 }, close: shutting,
  });
  // The click of the switch: one ring of light as the lamp comes on.
  fx.shape(ring, {
    name: 'lamp', loop: false, dur: 0.35, facing: 'upright', size: 1.8 * L, color: 'core', color2: 'primary', glow: 0.8,
    alpha: keys([0, 1], [1, 0]), p: { radius: (u: number) => 0.2 + 0.7 * ease.outCubic(u), width: (u: number) => 0.18 * (1 - u) + 0.02 },
  });

  // ---- the dust: specks hanging in the dark that blaze up while the cone is over them and drain to dark once it has
  // moved on.
  const motes = Math.min(360, Math.round(fx.p.dust * n));
  const linger = fx.p.linger;
  const flare = fx.p.flare;
  const drift = fx.p.drift;
  const sink = fx.p.sink;
  const angA = tilt - arc - half;
  const angB = tilt + arc + half;
  const clampQuarter = (a: number): number => Math.max(-Math.PI / 2, Math.min(Math.PI / 2, a));
  const x0 = Math.min(-0.6, R * Math.cos(angA), R * Math.cos(angB));
  const x1 = R * 1.02;
  const y0 = Math.min(-0.6, R * Math.sin(clampQuarter(angA)));
  const y1 = Math.max(0.6, R * Math.sin(clampQuarter(angB)));
  const zSpan = Math.max(0.4, R * Math.tan(half) * 0.72);
  const chunk = Math.sqrt(fx.look.chunk);
  fx.sim<Dust>({
    name: 'dust',
    init(rng: RngLike): Dust {
      const list: Mote[] = [];
      for (let i = 0; i < motes; i++) {
        list.push({
          x: rng.range(x0, x1), y: rng.range(y0, y1), z: rng.range(-zSpan, zSpan),
          vx: 0, vy: 0, vz: 0, ph: rng.range(0, TAU), s: rng.range(0.05, 0.09), lit: 0,
        });
      }
      return { motes: list };
    },
    step(state: Dust, dt: number, t: number, _rng: RngLike, io: SimIo): void {
      const a = aim((((t % PERIOD) + PERIOD) % PERIOD) / PERIOD);
      const ca = Math.cos(a), sa = Math.sin(a), tanH = Math.tan(half);
      for (const m of state.motes) {
        // Air currents sway each speck on its own beat; its weight sinks it at `sink` units a second (times the game's
        // gravity), and the game's wind pushes it along x.
        const ax = io.wind + drift * 1.6 * Math.sin(t * 0.9 + m.ph) - 1.5 * m.vx;
        const ay = -sink * 1.5 * io.gravity + drift * 1.2 * Math.cos(t * 0.7 + m.ph * 1.7) - 1.5 * m.vy;
        const az = drift * 1.1 * Math.sin(t * 0.8 + m.ph * 1.3) - 1.5 * m.vz;
        m.vx += ax * dt;
        m.vy += ay * dt;
        m.vz += az * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        if (m.x < x0) m.x += x1 - x0;
        else if (m.x > x1) m.x -= x1 - x0;
        if (m.y < y0) m.y += y1 - y0;
        else if (m.y > y1) m.y -= y1 - y0;
        if (m.z < -zSpan) m.z += 2 * zSpan;
        else if (m.z > zSpan) m.z -= 2 * zSpan;
        if (io.floor && m.y < io.floor.y) {
          m.y = io.floor.y;
          m.vy = -m.vy * io.floor.bounce;
          m.vx *= 1 - io.floor.friction;
          m.vz *= 1 - io.floor.friction;
        }
        const along = m.x * ca + m.y * sa;
        const perp = -m.x * sa + m.y * ca;
        const inside = along > 0.1 && along <= R && Math.hypot(perp, m.z * 0.75) <= along * tanH;
        m.lit = inside ? Math.min(1, m.lit + dt / 0.05) : Math.max(0, m.lit - dt / linger);
      }
    },
    draw(state: Dust, pen: Pen, _t: number, io: SimIo): void {
      const shown = Math.ceil(state.motes.length * Math.min(1, io.density));
      for (const m of state.motes.slice(0, shown)) {
        const k = m.lit;
        if (soft && k > 0.05) {
          pen.mark({ x: m.x, y: m.y, z: m.z, size: m.s * (2.2 + 3 * flare * k), sprite: 'glow', color: 'primary', alpha: 0.5 * k, glow: 1 });
        }
        // Resting dust is a dull, small speck; in the cone it blazes up bigger and white-hot, then cools through the
        // accent colour as it drains.
        const color = k > 0.66 ? 'core' : k > 0.2 ? 'accent' : 'secondary';
        const size = m.s * chunk * (k > 0.05 ? 0.9 + flare * 0.8 * k : soft ? 1 : 0.7);
        pen.mark({ x: m.x, y: m.y, z: m.z, size, sprite: 'mote', color, alpha: k > 0.05 ? 1 : soft ? 0.4 : 1, glow: 0.6 + 0.4 * k });
      }
    },
  });

  fx.light({ name: 'light', pos: [0.4 * R, 0], color: 'primary', intensity: (u: number) => 0.75 + 0.15 * Math.cos(TAU * sweeps * u), radius: 1.3 * R, close: { alpha: shut } });
  fx.sound('sweep', { loop: true, volume: 0.5 });
}

export default defineEffect({
  id: 'shadow.darkness',
  title: 'Flashlight sweep',
  category: 'shadow',
  kind: 'lightcast',
  objects: [],
  use: 'Someone searches a dark place with a torch: a patrol, a stairwell, a stealth level. Play it at the lamp and stop it when the search ends; dust hangs in the air and blazes up wherever the cone crosses it.',
  find: {
    en: ['flashlight', 'torch', 'searchlight', 'beam sweep', 'dark room', 'dust motes', 'torchlight', 'headlamp', 'stealth', 'search beam'],
    zh: ['手电筒', '探照灯', '光束扫射', '黑暗', '灰尘', '火把', '潜行'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 5.2,
  center: [1.8, 0],
  // At reach 8 with the widest cone the quad that holds the wedge, turned about the lamp, reaches corner to corner
  // 12.5 units from it (measured with every parameter at its top).
  extentMax: 12.6,
  source: 'darkness/flashlight-sweep',
  params: {
    beamWidth: { default: 0.3, min: 0.12, max: 0.5, about: 'Half the angle of the cone, in radians: 0.12 a narrow pencil of light, 0.5 a wide floodlight.' },
    reach: { default: 4.5, min: 2.5, max: 8, about: 'How far the cone reaches, in units: the length of the white wedge.' },
    sweepArc: { default: 0.8, min: 0.2, max: 1, about: 'How far the lamp swings to either side, in radians: 0.2 a small nod, 1 nearly side to side.' },
    sweeps: { default: 1, min: 1, max: 3, about: 'How many times the lamp swings to and fro in one three-second period; rounded to a whole number so the loop joins up.' },
    tilt: { default: 0, min: -0.4, max: 0.4, about: 'Where the sweep is centred, in radians: negative aims it down at the floor, positive up the stairs.' },
    hotCore: { default: 0.4, min: 0.15, max: 0.85, about: 'Width of the white-hot centre of the cone, as a share of the whole cone.' },
    dust: { default: 70, min: 12, max: 160, about: 'How many specks of dust hang in the air; more is a thicker, dirtier room.' },
    flare: { default: 1, min: 0.4, max: 2.2, about: 'How big a speck blazes up while the cone is on it.' },
    linger: { default: 0.35, min: 0.08, max: 1.2, about: 'Seconds a speck takes to go dark after the cone has passed: short and it snaps out, long and the sweep leaves a glowing wake.' },
    drift: { default: 0.35, min: 0.05, max: 1.2, about: 'How much the air sways the specks about.' },
    sink: { default: 0.25, min: 0.05, max: 1, about: 'Units a second the dust settles downward (the game\'s gravity scales it): small and it hangs, large and it rains down.' },
    lamp: { default: 1, min: 0.5, max: 2, about: 'Size of the lamp head and its glow.' },
  },
  variants: {
    redHalo: {
      about: 'A pale flashlight beam sweeps past, leaving a red halo of glowing dust.',
      colors: ['#ff1326', '#650219', '#ff1022'],
      params: { beamWidth: 0.22, reach: 4, sweepArc: 0.63, hotCore: 0.6, dust: 150, flare: 1.75, linger: 1.15, lamp: 1.3 },
      parts: {
        beam: { colors: ['#ffffef', '#ffcbca', '#ffffff'] },
        spot: { size: 1.85, delay: 0.085, colors: ['#ff0014', '#900014', '#ff0b15', '#fc0010'] },
        dust: { size: 1.15 },
      },
    },
    searchlight: {
      about: 'A long, narrow searchlight that sweeps slowly across a wide arc over a thin haze of dust.',
      params: { reach: 7.5, beamWidth: 0.15, sweepArc: 1, dust: 40, hotCore: 0.6 },
    },
    lantern: {
      about: 'A warm lantern: a short, wide amber cone, thick floating dust and a long glowing wake.',
      colors: ['#ffb347', '#ff7a2b', '#ffe29a'], params: { reach: 3, beamWidth: 0.5, sweepArc: 0.35, dust: 130, linger: 1 },
    },
    leaningLantern: {
      about: 'A tilted lantern that leans upward and stretches a long, warm amber beam across the room.',
      colors: ['#ffbf5e', '#ff8a2a', '#ffedb8'],
      params: { reach: 6.8, beamWidth: 0.25, sweepArc: 0.2, sweeps: 1, tilt: 0.28, hotCore: 0.32, dust: 105, flare: 1.35, linger: 0.75, lamp: 1.25 },
      parts: {
        spot: { size: 1.2 },
      },
    },
    nightVision: {
      about: 'Night-vision green: a phosphor cone with big, slow-fading specks.',
      colors: ['#58ff7d', '#1aa84a', '#d2ffd6'], params: { flare: 1.6, linger: 1.1, dust: 110, hotCore: 0.25 },
    },
    panic: {
      about: 'A frantic search: the lamp whips to and fro three times a period over a heavy cloud of dust.',
      colors: ['#7aa8ff', '#ff4d5e', '#ffffff'], params: { sweeps: 3, sweepArc: 1, dust: 150, drift: 1, linger: 0.12 },
    },
    forestSpotlight: {
      about: 'A narrow moon-green spotlight sweeps slowly through dark forest air thick with glowing pollen.',
      colors: ['#7ccf88', '#17402b', '#e2ff86', '#f0ffe4'],
      params: { reach: 6.2, beamWidth: 0.2, sweepArc: 0.95, sweeps: 1, tilt: 0.08, hotCore: 0.58, dust: 156, flare: 1.8, linger: 1, drift: 0.7, sink: 0.08, lamp: 1.1 },
      parts: {
        beam: { colors: ['#7ccf88', '#143d26', '#f0ffe4'] },
        spot: { colors: ['#8cff8c', '#e2ff86', '#f0ffe4'] },
        dust: { colors: ['#3f8650', '#e6ff7a', '#f6ffe6'], size: 1.15 },
      },
    },
    sunsetFade: {
      about: 'A short, warm sunset-orange cone that fades into the coming dark close to the lamp instead of sweeping far.',
      colors: ['#ff8a3d', '#5a1f4d', '#ffe4b0', '#ffb36b'],
      glow: 0.8,
      params: { reach: 3.5, beamWidth: 0.22, sweepArc: 0.45, sweeps: 1, tilt: -0.12, hotCore: 0.3, dust: 56, flare: 1.15, linger: 0.15, drift: 0.25, sink: 0.2, lamp: 0.8 },
      parts: {
        beam: { colors: ['#ff8a3d', '#ff5a36', '#ffe4b0'], opacity: 0.9 },
        spot: { size: 0.85, colors: ['#ffb36b', '#ffe4b0', '#ff8a3d'] },
      },
    },
    bobbingLeaves: {
      about: 'A small, fast-bobbing torch beam in warm autumn colours lights drifting yellow and red leaves scattered over dark ground.',
      colors: ['#ff9a2e', '#7a2c12', '#ffc94a', '#ffe8b0'],
      params: { reach: 4.2, beamWidth: 0.36, sweepArc: 0.22, sweeps: 3, tilt: -0.22, hotCore: 0.34, dust: 130, flare: 1.15, linger: 0.4, drift: 0.7, sink: 1, lamp: 1.1 },
      parts: {
        beam: { colors: ['#ff9a2e', '#8a3214', '#ffe3a0'] },
        spot: { colors: ['#ffd24a', '#ffe9b0', '#ff9a2e'] },
        dust: { size: 1.5, colors: ['#c4631e', '#8a3410', '#ff9a2e', '#ffcf6e'] },
      },
    },
  },
  build(fx) {
    beam(fx);
  },
});
