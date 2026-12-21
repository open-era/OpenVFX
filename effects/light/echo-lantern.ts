import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
function smooth(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

const LANTERN_FOOT = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0, -0.52],
    [0.4, -0.52],
    [0.4, -0.42],
    [0.31, -0.34],
    [0.28, -0.3],
    [0, -0.3],
  ] as const,
};

const LANTERN_HOOD = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0, 0.3],
    [0.4, 0.3],
    [0.4, 0.37],
    [0.24, 0.5],
    [0.16, 0.57],
    [0, 0.57],
  ] as const,
};

// A knock travels back towards the lens. The searchlight catches up a beat later in 3D space.
function listen(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { reach, spread, sweep, lag, housing, echoes, ripple } = fx.p as Record<
      'reach' | 'spread' | 'sweep' | 'lag' | 'housing' | 'echoes' | 'ripple', number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const turn = sweep * side * fx.rand.range(0.86, 1.04) * (calm ? 0.3 : 1);
    const length = reach * k;
    const body = housing * k;
    // Lift the lantern and its sweeps above the floor grid; align the 30°-down flat mesh silhouette with height.
    const height = 1.65;
    const back = height * (2 - Math.sqrt(3));
    const midZ = -back;
    const depthSpan = 0.85 * k * side * (calm ? 0.45 : 1);
    const shutter = (u: number) => smooth((0.96 - u) / 0.075);
    const open = (u: number) => smooth(u / 0.085) * smooth((0.96 - u) / 0.16);
    const aim = (u: number) => turn * (-0.36 + 1.36 * smooth((u - 0.025) / lag) - 2 * smooth((u - 0.46) / lag));
    const aimZ = (u: number) => depthSpan * (smooth((u - 0.025) / lag) - 2 * smooth((u - 0.46) / lag));
    const catchLight = (u: number) => Math.exp(-75 * (u - lag - 0.025) ** 2) + Math.exp(-75 * (u - lag - 0.46) ** 2);
    const project = (a: number, x: number, y: number, z: number): Vec3 =>
      [Math.cos(a) * x - Math.sin(a) * y, height + Math.sin(a) * x + Math.cos(a) * y, midZ + z];
    const focus = (u: number) => smooth((u - 0.03) / lag) * smooth((0.91 - u) / 0.15);

    // Split the cone into a coloured penumbra, a bright shaft and two edge rays fanning across 3D depth.
    for (const [offset, weight, opacity] of [[0, 1, 0.34], [0, 0.63, 0.58], [-0.39, 0.061, 0.87], [0.39, 0.061, 0.87]] as const) {
      fx.ribbon({
        name: offset ? 'rays' : 'beam', segments: 24, head: shutter, tail: 0,
        path: (s, u) => project(
          aim(u),
          length * s * (0.44 + 0.56 * focus(u)),
          offset * spread * k * s * focus(u),
          aimZ(u) * s + offset * spread * k * 0.28 * s * focus(u),
        ),
        width: u => weight * spread * k * focus(u) * (0.88 + 0.12 * catchLight(u)),
        taper: s => (0.08 + s) * smooth((1 - s) / (offset ? 0.15 : 0.075)),
        color: offset ? ['core', 'accent'] : weight === 1 ? ['primary', 'secondary'] : ['core', 'primary', 'accent'],
        alpha: soft ? opacity : 1, glow: soft ? 0.66 : 0,
      });
    }

    for (const i of [0, 1]) {
      const at = i === 0 ? 0.025 : 0.46;
      const angle = i === 0 ? turn : -turn;
      const kz = i === 0 ? depthSpan : -depthSpan;
      const distance = length + 0.06 * k;
      fx.sound('hit', { at: at * 2.2 });
      const pulse = (u: number) => smooth((u - at) / 0.035) * smooth((at + 0.43 - u) / 0.13);
      for (let j = 0; j < Math.round(echoes); j++) {
        const phase = (u: number) => clamp((u - at - j * 0.045) / 0.27);
        fx.ribbon({
          name: 'echoes', segments: 18, head: shutter, tail: 0,
          path: (s, u) => {
            const r = ripple * k * (0.22 + (calm ? 0.55 : 1) * phase(u));
            const a = (s - 0.5) * 1.95;
            return project(angle, distance - r * Math.cos(a), r * Math.sin(a), kz + r * Math.sin(a) * 0.42 * (i === 0 ? 1 : -1));
          },
          width: u => 0.106 * k * smooth(phase(u) / 0.13) * smooth((1 - phase(u)) / 0.45),
          taper: s => 0.56 + 0.44 * Math.sin(Math.PI * s),
          color: ['secondary', 'core', 'secondary'], glow: soft ? 0.42 : 0,
        });
      }
      // A small waveform marks the sound's 3D origin, not the current aim of the beam.
      for (const j of [-1, 0, 1]) {
        fx.ribbon({
          name: 'knock', segments: 6, head: shutter, tail: 0,
          path: (s, u) => project(angle, distance + j * 0.15 * k, (s - 0.5) * k * (j ? 0.34 : 0.64) * pulse(u), kz + j * 0.12 * k * (i === 0 ? 1 : -1)),
          width: u => 0.107 * k * pulse(u), taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s),
          color: j ? 'accent' : 'core', glow: 0.48,
        });
      }
    }

    // Bent 3D bail, glass chamber, turned lathe hood and stepped foot of the hand lantern.
    const lamp = (u: number) => body * open(u);
    fx.mesh({
      name: 'lantern', pos: [0, back, height], geometry: LANTERN_FOOT, size: lamp, variation: 0,
      color: 'secondary', color2: 'accent', color3: 'secondary', rim: 0.48, emissive: soft ? 0.16 : 0.04, fallback: 'none',
    });
    fx.mesh({
      name: 'lantern', pos: [0, back, height], geometry: LANTERN_HOOD, size: lamp, variation: 0,
      color: 'secondary', color2: 'accent', color3: 'secondary', rim: 0.48, emissive: soft ? 0.16 : 0.04, fallback: 'none',
    });
    fx.ribbon({ name: 'lantern', segments: 22, head: shutter, tail: 0,
      path: (s, u): Vec3 => [lamp(u) * 0.255 * Math.cos(Math.PI * s), height + lamp(u) * (0.46 + 0.36 * Math.sin(Math.PI * s)), midZ + lamp(u) * 0.1 * Math.sin(Math.PI * s)],
      width: u => 0.075 * lamp(u), color: ['secondary', 'accent', 'secondary'] });
    fx.ribbon({ name: 'lantern', segments: 14, head: shutter, tail: 0,
      path: (s, u): Vec3 => [0, height + (s - 0.5) * 0.64 * lamp(u), midZ], width: u => 0.62 * lamp(u),
      taper: s => 0.76 + 0.24 * Math.sin(Math.PI * s), color: 'secondary' });
    fx.ribbon({ name: 'wick', segments: 14, head: shutter, tail: 0,
      path: (s, u): Vec3 => [0, height + (s - 0.5) * 0.6 * lamp(u), midZ + lamp(u) * 0.06], width: u => 0.45 * lamp(u),
      taper: s => 0.74 + 0.26 * Math.sin(Math.PI * s), color: ['accent', 'core', 'primary'], glow: 0.41 });
    fx.ribbon({ name: 'wick', segments: 10, head: shutter, tail: 0,
      path: (s, u): Vec3 => [lamp(u) * 0.07 * s * Math.sin(aim(u)), height + lamp(u) * (s - 0.55) * 0.5, midZ + lamp(u) * 0.1 + lamp(u) * 0.04 * s],
      width: u => lamp(u) * (0.15 + 0.09 * catchLight(u)), taper: s => 4 * s * (1 - s) ** 2 + 0.15,
      color: ['primary', 'core'], glow: 0.72 });
  };
}

export default defineEffect({
  id: 'light.echo-lantern',
  title: 'Sound-seeking lantern',
  category: 'light',
  use: 'Place at the lantern lens when a sentry hears two knocks and swings the beam to each sound in turn.',
  find: {
    en: ['lantern beam follows sound', 'searchlight tracks noise', 'guard hears footsteps', 'light turns toward a knock', 'echo lantern'],
    zh: ['提灯光束追踪声音', '循声探照灯', '守卫听见脚步', '灯光转向声源', '回声提灯'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.2,
  center: [1.35, 1.65], extent: 2.16, extentMax: 3.34,
  kind: 'sweep', objects: ['lantern'], elemental: true,
  params: {
    reach: { default: 3.15, min: 2.4, max: 4.1, about: 'Distance from the lantern to the far end of the beam.' },
    spread: { default: 1.08, min: 0.58, max: 1.65, about: 'Width of the cone as it reaches the sound.' },
    sweep: { default: 0.43, min: 0.22, max: 0.62, about: 'Angle in radians to either side of the resting direction.' },
    lag: { default: 0.18, min: 0.1, max: 0.31, about: 'Fraction of the play spent turning after each knock.' },
    housing: { default: 0.95, min: 0.68, max: 1.35, about: 'Size of the hanging lantern and its lit glass.' },
    echoes: { default: 3, min: 2, max: 5, about: 'Number of returning sound fronts per knock.' },
    ripple: { default: 1.05, min: 0.65, max: 1.45, about: 'Radius reached by each returning wave.' },
  },
  variants: {
    sentry: { about: 'A long narrow patrol beam snaps to each distant noise.', params: { reach: 4, spread: 0.62, lag: 0.11, sweep: 0.56 }, colors: ['#98ddff', '#3859af', '#45ffff'] },
    oilLamp: { about: 'A large warm lamp fans out slowly to catch nearby knocks.', params: { reach: 2.55, housing: 1.28, spread: 1.55, lag: 0.29, echoes: 2 }, colors: ['#ffac32', '#a74821', '#ffe079'] },
    cavern: { about: 'Long violet echoes stack up around the sound in a deep cave.', params: { echoes: 5, ripple: 1.42, sweep: 0.3, housing: 0.72 }, colors: ['#b398ff', '#6047b5', '#f980ff'], parts: { rays: { off: true } } },
  },
  build: listen(false),
  reduced: listen(true),
});
