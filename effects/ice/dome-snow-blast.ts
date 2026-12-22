import { clamp01, defineEffect, ease, keys, ramp, type Fx, type MeshSpec, type Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const DURATION = 2.1;
type Control = 'radius' | 'shake' | 'tempo' | 'blast' | 'clumps' | 'powder' | 'puffs' | 'ripple';
type Lathe = Extract<MeshSpec['geometry'], { kind: 'lathe' }>;
type Extrude = Extract<MeshSpec['geometry'], { kind: 'extrude' }>;

/** Domed pavilion: a tall drum, moulded cornice and a rounded crown. Relative to the dome radius. */
const DOME_SOLID: Lathe = {
  kind: 'lathe',
  profile: [
    [0.9, 0], [0.93, 0.05], [0.9, 0.1], [0.9, 0.4], [1.02, 0.44], [1.02, 0.49],
    [0.96, 0.55], [0.87, 0.7], [0.72, 0.86], [0.52, 0.99], [0.28, 1.08], [0, 1.13],
  ],
  segments: 24,
};

/** Arched doorway slab set into the front of the drum. */
const DOOR_SOLID: Extrude = {
  kind: 'extrude',
  outline: [
    [-0.21, 0.01], [0.21, 0.01], [0.21, 0.26], [0.17, 0.315], [0.09, 0.35],
    [0, 0.365], [-0.09, 0.35], [-0.17, 0.315], [-0.21, 0.26],
  ],
  depth: 0.085,
  bevel: 0.02,
};

/** The heavy snow blanket lying over the upper dome and crown. */
const CAP_SOLID: Lathe = {
  kind: 'lathe',
  profile: [[1.05, 0.5], [0.99, 0.59], [0.9, 0.75], [0.74, 0.91], [0.47, 1.07], [0, 1.19]],
  segments: 24,
};

/** Low snow drift piled around the foot of the dome. */
const DRIFT_SOLID: Lathe = {
  kind: 'lathe',
  profile: [[1.06, 0], [1.04, 0.035], [1.0, 0.075], [0.96, 0.11], [0.93, 0.14]],
  segments: 24,
};

function lay(fx: Fx<Control>, calm: boolean): void {
  const { radius, shake, tempo, blast, clumps, powder, puffs, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = 1.13 * R;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const speed = blast * k * (calm ? 0.58 : 1);
  const phase = fx.rand.range(0, Math.PI * 2);
  const lean = fx.rand.range(0.86, 1.14) * (fx.rand.sign() > 0 ? 1 : -1);
  const swing = shake * (calm ? 0.45 : 1) * lean;

  // Damped shudder: winds up quickly, dies into a settle before the dome shrinks away.
  const env = (u: number): number => {
    const t = u * DURATION;
    return ease.smooth(clamp01(t / 0.2)) * Math.exp(-2.3 * Math.max(0, t - 0.2))
      * (1 - ease.smooth(clamp01((t - 1.25) / 0.42)));
  };
  const rock = (u: number): number => Math.sin(Math.PI * 2 * tempo * u * DURATION + phase) * env(u);
  const chatter = (u: number): number => Math.sin(Math.PI * 4 * tempo * u * DURATION + phase * 1.6) * env(u);
  const shiftX = (u: number): number => R * swing * 1.0 * rock(u);
  const shiftAway = (u: number): number => R * swing * 0.45 * chatter(u);
  const hop = (u: number): number => R * swing * 0.28 * Math.abs(rock(u)) + R * swing * 0.1 * Math.abs(chatter(u));
  const pos = (u: number): Vec3 => [shiftX(u), shiftAway(u), hop(u)];
  const tilt = (u: number): number => swing * 2.2 * rock(u);
  const vanish = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - 1.62) / 0.4));
  const doorAway = -0.9 * R;

  // The shelter rocks and hops as one solid, with its door slab set into the front of the drum.
  fx.mesh({
    name: 'dome', at: 0, dur: DURATION, geometry: DOME_SOLID,
    size: (u: number) => R * (1 + 0.02 * Math.abs(rock(u))) * vanish(u),
    pos, tilt, rot: 0, spin: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.35, emissive: flat ? 0.08 : 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'dome', at: 0, dur: DURATION, geometry: DOOR_SOLID,
    size: (u: number) => R * vanish(u),
    pos: (u: number): Vec3 => [shiftX(u), shiftAway(u) + doorAway, hop(u)],
    tilt, rot: 0, spin: 0, variation: 0,
    color: 'secondary', color2: 'accent', color3: 'primary',
    rim: 0.45, emissive: flat ? 0.08 : 0.06, fallback: 'none',
  });

  // Snow blanket: erodes away under the shudder; its alpha shrink keeps the flat themes clean.
  const shedCap = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.2) / 0.86));
  fx.mesh({
    name: 'snowcap', at: 0, dur: DURATION, geometry: CAP_SOLID,
    size: (u: number) => R * (1 + 0.02 * Math.abs(rock(u))),
    pos, tilt, rot: 0, spin: 0, variation: 0,
    erode: shedCap,
    alpha: (u: number) => 1 - ease.smooth(clamp01((u * DURATION - 0.58) / 0.48)),
    color: 'core', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: flat ? 0.08 : 0.08, fallback: 'none',
  });

  // Snow drift skidding off around the base during the same shake.
  const shedDrift = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.34) / 0.86));
  fx.mesh({
    name: 'snowcap', at: 0, dur: DURATION, geometry: DRIFT_SOLID,
    size: R, pos, tilt, rot: 0, spin: 0, variation: 0,
    erode: shedDrift,
    alpha: (u: number) => 1 - ease.smooth(clamp01((u * DURATION - 0.78) / 0.42)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: flat ? 0.08 : 0.06, fallback: 'none',
  });

  // Solid snow clods torn from the upper dome, tumbling out and dropping back toward the floor.
  fx.mesh({
    name: 'clumps', at: 0.18, dur: 1.15, geometry: 'chunks',
    count: Math.max(1, Math.round(clumps * fx.intensity)),
    pos: [0, 0, 0.55 * H], radius: 0.58 * R,
    size: (u: number) => R * 0.165 * keys([0, 0.4], [0.06, 1], [0.6, 0.92], [0.88, 0.28], [1, 0])(u),
    speed: 1.9 * speed, lift: 2.65 * speed, gravity: 4.4, drag: 0.85, spin: 6.2, variation: 0.42,
    color: 'core', color2: 'accent', color3: 'secondary',
    rim: 0.55, emissive: flat ? 0.1 : 0.16, fallback: 'none',
  });

  // Loose snow grains blasted radially off the crown: spatial births, fall and spread.
  const apex = 0.64 * H;
  fx.field({
    name: 'powder', sprite: 'mote', at: 0.09, emit: 0.5,
    count: Math.max(1, Math.round(powder * fx.intensity)),
    life: [0.45, 0.92],
    from3d: { shape: 'sphere', at: [0, apex, 0], r: 0.44 * R },
    speed: [1.25 * speed, 3.2 * speed],
    gravity: 2.9, drag: 1.3,
    size: [0.03 * k, 0.075 * k],
    sizeOver: keys([0, 0.4], [0.16, 1], [0.68, 0.85], [1, 0.04]),
    alphaOver: keys([0, 0], [0.07, 1], [0.58, 0.9], [1, 0]),
    color: ['core', 'accent', 'secondary', 'primary'],
    glow: 0.4, spin: [-4.5, 4.5],
    flow: { strength: 0.14 * k, scale: 0.56 * k, z: 0.12 * k },
  });

  // Rolling powder puffs billowing out of the dome with the grains.
  fx.field({
    name: 'puffs', sprite: 'puff', at: 0.11, emit: 0.46,
    count: Math.max(1, Math.round(puffs * fx.intensity)),
    life: [0.55, 1.02],
    from3d: { shape: 'sphere', at: [0, 0.6 * H, 0], r: 0.56 * R },
    speed: [0.75 * speed, 1.95 * speed],
    gravity: 0.5, drag: 2.1,
    size: [0.19 * k, 0.42 * k],
    sizeOver: keys([0, 0.4], [0.2, 0.92], [0.58, 1], [1, 0.06]),
    alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.82], [1, 0]),
    color: ['primary', 'accent', 'core', 'secondary'],
    glow: soft ? 0.32 : 0, spin: [-1.6, 1.6],
    flow: { strength: 0.15 * k, scale: 0.6 * k, z: 0.11 * k },
  });

  // Contact marks: two snow ripples pulsing out across the floor from the dome's foot.
  const reach = R * ripple * 1.7;
  fx.shape(ring, {
    name: 'ripples', at: 0.15, dur: 0.88, space: 'ground', size: reach,
    color: 'core', color2: 'secondary', glow: soft ? 0.22 : 0,
    alpha: keys([0, 0.85], [0.5, 0.72], [1, 0]),
    p: { radius: ramp(0.42, 0.92, ease.outCubic), width: ramp(0.13, 0.02, ease.out), bloom: 1 },
  });
  fx.shape(ring, {
    name: 'ripples', at: 0.42, dur: 0.82, space: 'ground', size: reach * 0.88,
    color: 'primary', color2: 'accent', glow: soft ? 0.18 : 0,
    alpha: keys([0, 0.78], [0.5, 0.68], [1, 0]),
    p: { radius: ramp(0.36, 0.9, ease.outCubic), width: ramp(0.16, 0.025, ease.out), bloom: 1 },
  });

  fx.sound('hit', { at: 0.12, pitch: 0.58, volume: 0.38 });
  fx.sound('whoosh', { at: 0.11, pitch: 1.06, volume: 0.32 });
  fx.sound('hiss', { at: 0.4, pitch: 0.86, volume: 0.2 });
  fx.feel({ at: 0.13, shake: 0.1 });
}

export default defineEffect({
  id: 'ice.dome-snow-blast',
  title: 'Snow blasting off shaking dome',
  category: 'ice',
  use: 'Place at the centre of a snow-loaded dome when a hard tremor shakes its whole cap off in a blast of powder and clods.',
  find: {
    en: ['snow blasting off shaking dome', 'snow-covered dome shuddering', 'snow shed from a dome roof', 'trembling dome throwing powder', 'dome caked in snow shaken clean'],
    zh: ['摇晃的穹顶震落积雪', '穹顶上的雪被震飞', '圆顶积雪飞散', '雪顶抖动喷雪'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.2,
  center: [0, 0.85],
  kind: 'spray',
  objects: ['dome'],
  params: {
    radius: { default: 1.02, min: 0.8, max: 1.28, about: 'Half-span of the dome in world units.' },
    shake: { default: 0.095, min: 0.04, max: 0.14, about: 'How hard the dome rocks and shudders before the snow lets go.' },
    tempo: { default: 4.4, min: 2.6, max: 6, about: 'Shakes per second of the dome.' },
    blast: { default: 1, min: 0.55, max: 1.45, about: 'Speed the snow is thrown off the dome, as a multiplier.' },
    clumps: { default: 11, min: 5, max: 18, about: 'Number of solid snow clods flung off the dome.' },
    powder: { default: 440, min: 160, max: 820, about: 'Number of loose snow grains in the blast.' },
    puffs: { default: 36, min: 14, max: 52, about: 'Number of rolling powder puffs kicked off the dome.' },
    ripple: { default: 1, min: 0.86, max: 1.26, about: 'Reach of the snow ripples racing across the ground.' },
  },
  variants: {
    heavyDrift: {
      about: 'A thick snow load lets go in fat clods that thud down around a slow, heavy rocking dome.',
      params: { clumps: 16, powder: 300, puffs: 40, blast: 0.78, tempo: 3.2, shake: 0.115, ripple: 0.94, radius: 1.08 },
      colors: ['#dceeff', '#6f93b8', '#b9dcf4', '#f6fbff'],
    },
    powderBurst: {
      about: 'A dry fine powder explodes off the crown in a huge cloud with only a few scraps of crust.',
      params: { clumps: 5, powder: 820, puffs: 50, blast: 1.34, tempo: 5.2, shake: 0.1, ripple: 1.12, radius: 0.96 },
      colors: ['#e6f6ff', '#8ab7d6', '#b9e0f4', '#ffffff'],
    },
    quickShiver: {
      about: 'A small dome gives a fast, sharp shiver and flicks loose snow in every direction.',
      params: { radius: 0.84, tempo: 5.9, shake: 0.132, blast: 0.82, clumps: 7, powder: 300, puffs: 22, ripple: 0.88 },
      speed: 1.12,
    },
    galeBlast: {
      about: 'A wide gale tears the whole snow cap off and throws it far across the ground.',
      params: { radius: 1.12, blast: 1.42, powder: 540, clumps: 12, puffs: 44, ripple: 1.24, tempo: 4.1, shake: 0.09 },
      colors: ['#d5f4ff', '#4f8fb8', '#8fd4f0', '#ffffff'],
    },
  },
  build(fx) {
    lay(fx, false);
  },
  reduced(fx) {
    lay(fx, true);
  },
});
