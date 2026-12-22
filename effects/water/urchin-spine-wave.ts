import { defineEffect, ease, ramp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { seabed, urchinShadow } from '../../shapes/urchin-seabed.ts';

const TAU = Math.PI * 2;
type FxB = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Params = Record<'length' | 'thickness' | 'bend' | 'curl' | 'wavelength' | 'swells' | 'heading' | 'travel' | 'bubbles', number>;

// Twelve quills set around the shell: azimuth (rad) and elevation (rad) in the usual view axes,
// right and up with depth toward the viewer. Low quills ring the base, high ones crown the dome.
const SPINES: readonly (readonly [number, number])[] = [
  [0.0, 0.32], [1.66, 0.34], [3.14, 0.32], [4.63, 0.35],
  [0.79, 0.72], [2.44, 0.7], [3.98, 0.74], [5.55, 0.71],
  [0.35, 1.22], [1.95, 1.26], [3.49, 1.18], [5.1, 1.24],
];

// One builder for the full and the reduced-motion play: the sea and its swell, gentler when motion is reduced.
function sea(fx: FxB, calm: boolean) {
  const { length, thickness, bend, curl, wavelength, swells, heading, travel, bubbles } = fx.p as Params;
  const k = Math.sqrt(fx.intensity);
  const T = fx.duration;
  const cy = 0.25 * k;
  const r0 = 0.35 * k;
  const wx = Math.cos(heading);
  const wz = Math.sin(heading);
  const n = calm ? 1 : Math.max(1, Math.round(swells));
  const bendMax = bend * k * (calm ? 0.5 : 1);
  const kw = TAU / Math.max(0.5, wavelength);
  const reach = travel * k;
  const bendVec: readonly [number, number, number] = [wx * 0.94, 0.28, wz * 0.94];
  const across: readonly [number, number, number] = [-wz, 0, wx];

  // Radial quills: each a ribbon rooted in the shell, bowing sideways as the crest sweeps over it.
  for (let i = 0; i < SPINES.length; i++) {
    const [phi0, theta0] = SPINES[i]!;
    const phi = phi0 + fx.rand.range(-0.12, 0.12);
    const theta = Math.max(0.13, theta0 + fx.rand.range(-0.05, 0.05));
    const ct = Math.cos(theta);
    const dx = ct * Math.cos(phi);
    const dy = Math.sin(theta);
    const dz = ct * Math.sin(phi);
    const bx = r0 * dx;
    const by = cy + r0 * dy;
    const bz = r0 * dz;
    const L = length * k * fx.rand.range(0.84, 1.16);
    const thick = thickness * k * fx.rand.range(0.78, 1.05);
    const lag = fx.rand.range(-0.22, 0.22);
    const drift = fx.rand.range(-0.22, 0.22);
    // Keep low quills above the floor: a droop that would reach the seabed is held short.
    const drop = Math.min(curl, dy + (by - 0.13 * k) / L);
    const along = dx * wx + dz * wz;
    const ph0 = kw * along * r0 + Math.PI / 2 + lag;
    const vx = bendVec[0]! + across[0]! * drift;
    const vy = bendVec[1]!;
    const vz = bendVec[2]! + across[2]! * drift;
    fx.ribbon({
      name: 'spines',
      segments: 8,
      width: u => thick * (0.94 + 0.08 * Math.cos(TAU * n * u + ph0)),
      taper: s => (1 - s) ** 0.82 * 1.14,
      path: (s, u) => {
        const ph = ph0 - TAU * n * u;
        const c = Math.cos(ph);
        const w = c >= 0 ? c : c * 0.55;
        const f = s ** 1.55;
        const bendD = bendMax * w * f;
        const arc = 0.045 * s * Math.sin(ph - 2.1 * s);
        return [
          bx + L * s * dx + bendD * vx + L * arc * across[0]!,
          by + L * (s * dy - drop * s * s) + bendD * vy,
          bz + L * s * dz + bendD * vz + L * arc * across[2]!,
        ] as [number, number, number];
      },
      color: ['primary', 'secondary', 'accent', 'core'],
      glow: 0.3,
      close: { size: ramp(1, 0, ease.inOut), alpha: ramp(1, 0, ease.inOut) },
    });
  }

  // The urchin test: a slightly flattened dome standing on the seabed.
  fx.mesh({
    name: 'shell',
    pos: [0, 0, 0],
    size: k,
    variation: 0,
    rim: 0.55,
    emissive: 0.22,
    geometry: {
      kind: 'lathe',
      segments: 18,
      profile: [[0, 0], [0.15, 0], [0.31, 0.09], [0.41, 0.24], [0.42, 0.36], [0.36, 0.49], [0.22, 0.58], [0, 0.62]],
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    fallback: {
      shape: disc,
      spec: { name: 'shell', pos: [0, 0.3 * k], size: [0.43 * k, 0.34 * k], color: 'primary', color2: 'secondary', glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0.35 } },
    },
    close: { size: ramp(1, 0, ease.in) },
  });

  // A contact shadow keeps the urchin rooted on the seabed.
  fx.shape(urchinShadow, {
    name: 'shadow',
    space: 'ground',
    size: 0.6 * k,
    color: 'secondary',
    glow: 0,
    p: { radius: 0.84 },
    close: { size: ramp(1, 0, ease.in), alpha: ramp(1, 0, ease.in) },
  });

  // The passing swell on the seabed: one foam crest per swell, sweeping across the urchin's shadow and dissolving.
  const wavePhase = (u: number) => ((((u * n - 0.25) % 1) + 1) % 1);
  const sweep = (u: number) => {
    const g = wavePhase(u);
    return (g < 0.5 ? 2 * g : 2 * (g - 1)) * reach;
  };
  fx.shape(seabed, {
    name: 'wave',
    space: 'ground',
    pos: u => {
      const s = sweep(u);
      return [s * wx, -s * wz, 0];
    },
    rot: -heading,
    size: [0.85 * k, 1.3 * k],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.15,
    p: {
      env: u => Math.cos(Math.PI * wavePhase(u)) ** 2,
      len: 0.808,
      wid: 0.323,
      bow: 0.323,
      roll: calm ? 0.45 : 1,
    },
    close: { alpha: ramp(1, 0, ease.in), size: ramp(1, 0, ease.in), p: { env: ramp(1, 0, ease.in) } },
  });

  // Bubbles and sand specks lifted off the seabed just ahead of the crest.
  const lifted = Math.max(0, Math.round(bubbles));
  if (lifted > 0) {
    fx.field({
      name: 'bubbles',
      sprite: 'mote',
      count: lifted * fx.intensity,
      life: [0.6, 1.0],
      emit: 0.5,
      from3d: { shape: 'box', w: 1.5 * k, h: 0.22 * k, d: 1.5 * k, at: [0, 0.16 * k, 0] },
      dir: Math.PI / 2,
      spread: 1.1,
      speed: [0.18 * k, 0.52 * k],
      gravity: -0.45 * k,
      drag: 0.9,
      size: [0.03 * k, 0.064 * k],
      sizeOver: u => Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.05)) * (1 - 0.15 * u),
      color: ['core', 'primary', 'accent', 'secondary'],
      glow: 0.55,
      flow: { strength: 0.28 * k, scale: 0.6 * k, scroll: 0.8, z: 0.2 },
      close: { size: ramp(1, 0, ease.in), alpha: ramp(1, 0, ease.in) },
    });
  }

  for (let j = 0; j < n; j++) {
    fx.sound('whoosh', { at: ((0.25 + j) / n) * T - 0.1, volume: 0.11, pitch: 0.72 });
  }
  fx.sound('water', { loop: true, volume: 0.16, pitch: 0.8 });
}

export default defineEffect({
  id: 'water.urchin-spine-wave',
  title: 'Urchin spines in passing waves',
  category: 'water',
  use: 'Place on the seabed around a sea urchin when swells roll over it and its radial spines flex in turn.',
  find: {
    en: ['waves bend sea urchin spines', 'sea urchin swaying in swell', 'urchin quills bending in waves', 'underwater current bends urchin spines', 'seabed urchin swaying'],
    zh: ['海浪吹弯海胆刺', '海胆刺随浪摆动', '海底海胆波动', '海浪中的海胆'],
  },
  events: ['weather.rain'],
  timing: 'sustained',
  duration: 2,
  release: 0.6,
  extent: 1.78,
  extentMax: 2.75,
  center: [0, 0.72],
  kind: 'wave',
  objects: ['shell'],
  elemental: true,
  params: {
    length: { default: 0.86, min: 0.55, max: 1.1, about: 'Length of each quill from the shell, in effect units.' },
    thickness: { default: 0.11, min: 0.06, max: 0.16, about: 'Width of a quill at its socket.' },
    bend: { default: 0.36, min: 0.12, max: 0.55, about: 'How far a quill tip leans under a passing crest, in effect units.' },
    curl: { default: 0.22, min: 0.04, max: 0.5, about: 'Outward droop of the resting quill tips.' },
    wavelength: { default: 2.6, min: 1.1, max: 4.6, about: 'Distance between crests along the swell, in effect units; shorter values make neighbouring quills bow out of step.' },
    swells: { default: 1, min: 1, max: 3, about: 'Crests that roll over the urchin in each period.' },
    heading: { default: 0, min: -0.5, max: 0.5, about: 'Direction the swell travels, in radians from rightwards toward the viewer.' },
    travel: { default: 0.95, min: 0.7, max: 1.25, about: 'Distance each foam crest sweeps across the seabed before it dissolves.' },
    bubbles: { default: 20, min: 0, max: 36, about: 'Bubbles and sand specks the swell lifts; 0 for none.' },
  },
  variants: {
    calm: {
      about: 'A gentle ripple that barely leans the quills; use for a quiet seabed.',
      speed: 0.7,
      colors: ['#3aa6c9', '#15406b', '#9fdff0', '#f2fdff'],
      params: { bend: 0.14, wavelength: 4, bubbles: 10, travel: 0.8, curl: 0.16 },
    },
    surge: {
      about: 'A heavy fast swell that sweeps the whole crown over and lifts a cloud of bubbles.',
      speed: 1.35,
      colors: ['#39e0d0', '#103b66', '#ffe37a', '#f4fffd'],
      params: { bend: 0.5, swells: 2, bubbles: 34, travel: 1.2, thickness: 0.14, length: 1.02 },
    },
    bristle: {
      about: 'Long straight quills held tall, trembling in a short fast chop.',
      colors: ['#d9a44b', '#4a2b62', '#ffe2a8', '#fff7e0'],
      params: { length: 1.08, thickness: 0.075, curl: 0.05, bend: 0.16, wavelength: 1.3, swells: 3, bubbles: 8 },
    },
  },
  build(fx) { sea(fx, false); },
  reduced(fx) { sea(fx, true); },
});
