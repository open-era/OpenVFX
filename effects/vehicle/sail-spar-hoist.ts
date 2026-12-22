import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { gaffCanvas } from '../../shapes/sail-spar-hoist.ts';

type Control = 'length' | 'rise' | 'angle' | 'haul' | 'thickness' | 'panels' | 'belly';
const duration = 2.4;

function build(fx: Fx<Control>) {
  const { length, rise, angle, haul, thickness, panels, belly } = fx.p as Record<Control, number>;
  const calm = fx.reduced;
  const phase = fx.rand.int(65536) * TAU / 65536;
  const k = Math.sqrt(fx.intensity);
  const scale = (u: number) => k * (1 - ease.smooth(clamp01((u - 0.745) / 0.19)));
  const pull = (u: number) => {
    const t = clamp01((u - 0.045) / haul);
    return calm ? 0.72 + 0.28 * ease.smooth(t) : ease.smooth(t) + 0.035 * Math.sin(2 * TAU * t) * Math.sin(Math.PI * t);
  };
  const tilt = (u: number) => {
    const t = pull(u);
    return 0.035 + (angle - 0.035) * t + (calm ? 0 : 0.065 * Math.sin(Math.PI * t));
  };
  const jaw = (u: number) => 0.37 + rise * pull(u);
  const run = (u: number) => length * Math.cos(tilt(u));
  const climb = (u: number) => length * Math.sin(tilt(u));
  const top = (u: number) => jaw(u) + climb(u);
  const mast = rise + Math.max(2.1, 0.64 + 0.8 * length * Math.sin(angle));
  const wave = (u: number) => phase - u * TAU * (calm ? 0.25 : 2.5);
  const yaw = 0.28;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const zSlope = sy / cy;
  type Path = (s: number, u: number) => [number, number] | [number, number, number];
  function band(name: string, path: Path, width: number, color: Role, taper = 0) {
    fx.ribbon({ name, path: (s, u) => {
      const [x, y, z = 0] = path(s, u);
      return [x * scale(u), y * scale(u), z * scale(u)];
    }, width: u => width * scale(u), alpha: u => ease.smooth(clamp01((0.935 - u) / 0.09)),
    segments: 8, taper: s => 1 - taper * s, color, glow: 0 });
  }

  // The peak halyard runs over the masthead and is hauled down the far side.
  band('mast', s => [0, -0.14 + (mast + 0.24) * s, -0.055], 0.16, 'secondary', 0.34);
  band('mast', s => [0, -0.14 + (mast + 0.24) * s, 0], 0.17, 'secondary', 0.34);
  band('mast', s => [-0.036, -0.1 + (mast + 0.17) * s, 0.055], 0.04, 'primary', 0.4);
  band('halyard', s => [-0.16, 0.15 + s * (mast - 0.15), -0.09], 0.055, 'primary');
  for (const tie of [0.29, 0.8]) {
    band('halyard', (s, u) => {
      const x = tie * run(u) * s;
      return [x, mast + (jaw(u) + tie * climb(u) - mast) * s
        - 0.12 * (1 - pull(u)) * Math.sin(Math.PI * s), -x * zSlope];
    }, 0.066, 'accent');
  }
  fx.shape(disc, { name: 'mast', facing: [1, 0, 0], pos: u => [0, mast * scale(u), 0], size: u => 0.17 * scale(u),
    color: 'accent', color2: 'core', p: { hole: -0.1, bloom: 0 } });
  fx.shape(disc, { name: 'mast', facing: 'upright', pos: u => [0, mast * scale(u), 0], size: u => 0.17 * scale(u),
    color: 'accent', color2: 'core', p: { hole: -0.1, bloom: 0 } });

  const sailWidth = (u: number) => run(u) * 0.94;
  const sailHeight = (u: number) => top(u) - 0.04 * climb(u);
  fx.shape(gaffCanvas, {
    name: 'sail', facing: [sy, 0, cy],
    pos: u => [0.49 * run(u) * scale(u), 0.5 * sailHeight(u) * scale(u), -0.49 * run(u) * zSlope * scale(u)],
    size: [u => sailWidth(u) * scale(u) / 1.72, u => sailHeight(u) * scale(u) / 1.72],
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
    p: { throat: u => (jaw(u) + 0.02 * climb(u)) / sailHeight(u), rake: 0.075,
      belly: u => belly * (0.32 + 0.68 * pull(u)), panels: Math.round(panels), phase: wave },
  });

  // Project every fitting in the spar's rotating frame, including the lashings across its grain.
  function sparPoint(s: number, offset: number, u: number, zOff = 0): [number, number, number] {
    const a = tilt(u);
    const x = s * run(u) - offset * Math.sin(a);
    return [x, jaw(u) + s * climb(u) + offset * Math.cos(a), -x * zSlope + zOff];
  }
  band('spar', (s, u) => sparPoint(1.09 * s - 0.065, 0, u, -0.025), thickness * 1.32, 'secondary', 0.19);
  band('spar', (s, u) => sparPoint(1.09 * s - 0.065, 0.09 * thickness, u, 0.025), thickness, 'accent', 0.21);
  band('spar', (s, u) => sparPoint(1.04 * s - 0.04, 0.38 * thickness, u, 0.065), thickness * 0.17, 'core', 0.34);
  for (const tie of [0, 0.29, 0.8, 0.985]) {
    band('bindings', (s, u) => sparPoint(tie, (s - 0.5) * thickness * 1.55, u, -0.04 * Math.cos((s - 0.5) * Math.PI)), 0.108, 'secondary');
    band('bindings', (s, u) => sparPoint(tie + 0.008, (s - 0.5) * thickness * 1.41, u, 0.065 * Math.cos((s - 0.5) * Math.PI)), 0.041, 'core');
  }
  fx.sound('whoosh', { at: 0.12, pitch: 0.77, volume: 0.32 });
  fx.sound('hit', { at: (0.045 + haul) * duration, pitch: 0.78, volume: 0.18 });
}

export default defineEffect({
  id: 'vehicle.sail-spar-hoist', title: 'Diagonal sail spar hoist', category: 'vehicle',
  use: 'Place at the foot of a sailing boat’s mast when the crew hauls the gaff up and raises its outer end to set sail.',
  find: {
    en: ['sail spar rises diagonally', 'raise the gaff', 'hoist a sail', 'tilting yardarm', 'peak halyard lifting a spar'],
    zh: ['帆桁斜向升起', '升帆', '斜桁升起', '拉起帆杆', '帆船扬帆'],
  },
  events: ['spawn'], timing: 'once', duration, center: [1.52, 1.7], extent: 2.25, extentMax: 3.32,
  kind: 'sweep', objects: ['mast'],
  params: {
    length: { default: 3.38, min: 2.55, max: 3.95, about: 'Spar length from the mast to the peak in units.' },
    rise: { default: 1.35, min: 0.86, max: 1.65, about: 'Travel of the sliding jaw up the mast in units.' },
    angle: { default: 0.58, min: 0.34, max: 0.78, about: 'Final angle of the spar above horizontal in radians.' },
    haul: { default: 0.53, min: 0.32, max: 0.67, about: 'Fraction of the play spent raising the spar.' },
    thickness: { default: 0.17, min: 0.12, max: 0.25, about: 'Thickness of the spar at its inboard end.' },
    panels: { default: 5, min: 3, max: 8, about: 'Number of stitched panels across the sail, rounded to an integer.' },
    belly: { default: 0.105, min: 0.04, max: 0.18, about: 'Depth of the wind bow along the trailing edge.' },
  },
  variants: {
    cutter: { about: 'A short, high-peaked cream sail snaps up on a small cutter.', colors: ['#fbe0a6', '#643326', '#db6d2b', '#fff9df'],
      params: { length: 2.65, angle: 0.77, panels: 3, haul: 0.34 } },
    barge: { about: 'A broad russet sail climbs slowly on a heavy, low-angled spar.', colors: ['#c34b36', '#422140', '#efa047', '#fee5bc'],
      params: { length: 3.91, angle: 0.35, thickness: 0.24, haul: 0.66, panels: 8 } },
    bareSpar: { about: 'Hoist the rig without canvas to show the ropes taking the load.', parts: { sail: { off: true } },
      params: { thickness: 0.22, angle: 0.66, rise: 1.57 } },
  },
  build, reduced: build,
});
