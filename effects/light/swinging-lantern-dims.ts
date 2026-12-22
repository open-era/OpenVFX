import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role, Vec2, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { lampHalo } from '../../shapes/swinging-lantern-dims.ts';

// Solid lantern parts hang from the local origin at the top of the carrying loop: local x right, y away, z up.
const BASE_PROFILE: readonly Vec2[] = [
  [0.08, -1.0], [0.2, -0.975], [0.235, -0.935], [0.24, -0.89], [0.215, -0.85], [0.185, -0.825], [0.178, -0.80],
];
const GLASS_PROFILE: readonly Vec2[] = [
  [0.175, -0.835], [0.22, -0.79], [0.258, -0.72], [0.278, -0.62], [0.282, -0.52], [0.264, -0.41], [0.228, -0.34], [0.19, -0.30],
];
const GLASS_INNER: readonly Vec2[] = GLASS_PROFILE.map(([r, z]) => [r * 0.95, z + 0.004] as Vec2);
const ROOF_PROFILE: readonly Vec2[] = [
  [0.215, -0.335], [0.30, -0.30], [0.322, -0.26], [0.285, -0.215], [0.22, -0.155], [0.155, -0.10],
  [0.105, -0.065], [0.085, -0.045], [0.095, -0.03], [0.075, -0.015], [0.055, -0.005],
];
const CORD_PROFILE: readonly Vec2[] = [
  [0.028, -1.0], [0.048, -0.945], [0.05, -0.905], [0.026, -0.855], [0.022, -0.35], [0.024, -0.04], [0.026, 0.0],
];

/** A closed hoop outline (outer arc, a hairline slit, then the inner arc back) for the hanging eye of the lantern. */
function ringOutline(outer: number, inner: number, n: number, cz: number): Vec2[] {
  const pts: Vec2[] = [];
  const gap = 0.035;
  const a0 = -Math.PI / 2 + gap / 2;
  const sweep = TAU - gap;
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * outer, Math.sin(a) * outer + cz]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * inner, Math.sin(a) * inner + cz]);
  }
  return pts;
}

const EYE_GEO = { kind: 'extrude', outline: ringOutline(0.062, 0.034, 7, -0.062), depth: 0.056 } as const;
const BASE_GEO = { kind: 'lathe', profile: BASE_PROFILE, segments: 12 } as const;
const GLASS_GEO = { kind: 'lathe', profile: GLASS_PROFILE, segments: 12 } as const;
const GLASS_INNER_GEO = { kind: 'lathe', profile: GLASS_INNER, segments: 12 } as const;
const ROOF_GEO = { kind: 'lathe', profile: ROOF_PROFILE, segments: 12 } as const;
const CORD_GEO = { kind: 'lathe', profile: CORD_PROFILE, segments: 8 } as const;

export default defineEffect({
  id: 'light.swinging-lantern-dims',
  title: 'Swinging lantern dims out',
  category: 'light',
  use: 'Hang it under a beam or hook where a lantern swings on its cord and its light slowly dies down to darkness.',
  find: {
    en: ['swinging lantern slowly goes dark', 'pendulum lantern fades to black', 'hanging lamp dims while swaying', 'dying lantern swinging on its cord'],
    zh: ['摇摆的灯笼渐渐熄灭', '吊灯来回摆动慢慢变暗', '悬挂提灯摇曳中熄灭', '摇曳的灯逐渐暗淡'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once', duration: 4.8, center: [0, 1], extent: 2.1, extentMax: 3,
  kind: 'glow', objects: ['lantern', 'cord'], elemental: true,
  params: {
    swing: { default: 0.6, min: 0.36, max: 0.82, about: 'Starting angle of the swing in radians.' },
    cycles: { default: 2.1, min: 1.2, max: 3.4, about: 'Number of full pendulum swings before the light is out.' },
    lampSize: { default: 0.86, min: 0.64, max: 1.02, about: 'Height of the hanging lantern in units.' },
    cordLength: { default: 1.5, min: 1.1, max: 1.85, about: 'Length of the hanging cord from its hook.' },
    decay: { default: 0.82, min: 0.5, max: 0.86, about: 'Share of the play over which the light fades away; lower goes dark sooner while still swinging.' },
    radius: { default: 0.95, min: 0.62, max: 1.32, about: 'Half-size of the soft halo around the lantern.' },
    pool: { default: 0.92, min: 0.62, max: 1.42, about: 'Radius of the light pool on the floor beneath the lantern.' },
    motes: { default: 34, min: 12, max: 64, about: 'Number of glowing motes shaken loose around the lantern.' },
    flicker: { default: 0.14, min: 0, max: 0.38, about: 'How much the dying flame flickers; 0 for a steady light.' },
  },
  variants: {
    storm: {
      about: 'A cold blue lantern swings wide and fast in a gale, its light snuffed out early.',
      colors: ['#7fd0ff', '#2b4a8a', '#e8f7ff'],
      params: { swing: 0.78, cycles: 3.2, decay: 0.58, radius: 1.15, pool: 1.25, flicker: 0.3 },
    },
    hearth: {
      about: 'A warm amber lamp sways gently and lingers long before it goes dark.',
      colors: ['#ffb347', '#7a3d1e', '#ffe9b8'],
      params: { swing: 0.42, cycles: 1.4, decay: 0.86, radius: 1.2, pool: 1.2, flicker: 0.08 },
    },
    watchPost: {
      about: 'A compact green signal lamp makes quick short swings by a watch post.',
      colors: ['#8dff9a', '#1e6b3d', '#e6ffe8'],
      params: { swing: 0.38, cycles: 3.3, lampSize: 0.68, cordLength: 1.15, pool: 0.82, motes: 18 },
      scale: 0.92,
    },
    emberHush: {
      about: 'A crimson ember lamp throws a big flickering pool of light as it dies.',
      colors: ['#ff5c3a', '#571a24', '#ffd0a0'],
      params: { swing: 0.68, cycles: 1.7, decay: 0.66, radius: 1.32, pool: 1.42, motes: 60, flicker: 0.36 },
    },
  },
  build(fx) {
    const { swing, cycles, lampSize, cordLength, decay, radius, pool, motes, flicker } = fx.p as Record<
      'swing' | 'cycles' | 'lampSize' | 'cordLength' | 'decay' | 'radius' | 'pool' | 'motes' | 'flicker', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const yaw = fx.rand.range(0.15, 0.3) * fx.rand.sign();
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    // The hook sits above the floor; the swung lantern hangs clear of it at the rest point.
    const pivotY = cordLength + lampSize + 0.55;
    const sweep = calm ? 0.16 : 1;
    const armGain = (u: number) => 1 - 0.2 * u;

    // Pendulum angle out of the vertical, in a plane turned by `yaw` so the swing goes back as well as across.
    const phi = (u: number): number => swing * armGain(u) * sweep * Math.cos(TAU * cycles * u + phase);
    // The dark lantern and its cord dwindle up into the hook once the light has gone.
    const dwindle = (u: number): number => 1 - ease.smooth(clamp01((u - 0.87) / 0.11));
    const arm = (u: number): number => cordLength * dwindle(u);
    // The hanging point of the lantern in world axes: [right, height, depth toward the viewer].
    const bob = (u: number): Vec3 => {
      const a = phi(u);
      const L = arm(u);
      const s = L * Math.sin(a);
      return [s * cy, pivotY - L * Math.cos(a), -s * sy];
    };
    // fx.mesh places solid parts in the floor's own axes: [right, away, height].
    const bobMesh = (u: number): Vec3 => {
      const [x, y, z] = bob(u);
      return [x, -z, y];
    };
    // Brightness of the flame: rises at once, then fades steadily to nothing well before the lantern dwindles.
    const light = (u: number): number => {
      const die = clamp01((u - 0.025) / Math.max(0.08, decay - 0.025));
      const base = (1 - die) ** 1.3;
      const up = ease.out(clamp01(u / 0.045));
      const fl = 1 + flicker * Math.sin(phase + 19 * u) * Math.sin(phase * 0.7 + 7.3 * u);
      return clamp01(base * up * fl);
    };
    const tilt = (u: number): number => -phi(u);
    const lampAt = (u: number): number => lampSize * dwindle(u);

    // ---- 1. Motes shaken loose around the swing, drifting up and thinning out as the light dies. ----
    const count = Math.round(motes * fx.intensity);
    if (count > 0) {
      const arcW = 1.5 * cordLength * Math.sin(swing) + 0.35;
      const moteY = pivotY - cordLength - 0.45 * lampSize;
      fx.field({
        name: 'motes', sprite: 'mote', count, at: 0.12, emit: fx.duration * decay * 0.55,
        from3d: { shape: 'box', at: [0, moteY, 0], w: arcW, h: 0.72 * lampSize, d: 0.6 },
        life: [0.85, 1.5], speed: [0.04, 0.24], gravity: -0.34, drag: 0.9,
        flow: { strength: calm ? 0.04 : 0.16, scale: 0.55, scroll: 1.1, z: 0.1 },
        size: [0.032, 0.08], sizeOver: keys([0, 0.2], [0.2, 1], [0.68, 0.85], [1, 0]),
        alphaOver: keys([0, 0], [0.14, 0.95], [0.62, 0.78], [1, 0]),
        spin: calm ? [0, 0] : [-1.4, 1.4],
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.78,
      });
    }

    // ---- 2. Light pool on the floor, sweeping under the lantern and shrinking away as the light dies. ----
    const poolAt = (u: number): [number, number] => {
      const [x, , z] = bob(u);
      return [x, -z];
    };
    if (flat) {
      fx.shape(lampHalo, {
        name: 'pool', space: 'ground', pos: poolAt, size: u => 0.8 * pool * k * light(u) ** 0.55 * dwindle(u),
        color: 'accent', color2: 'primary', alpha: 1, glow: 0, p: { radius: 0.92 },
      });
    } else {
      fx.shape(glow, {
        name: 'pool', space: 'ground', pos: poolAt, size: u => pool * k * (0.4 + 0.6 * light(u)) * dwindle(u),
        color: 'secondary', color2: 'primary', alpha: u => 0.72 * light(u), glow: 0.72, p: { radius: 0.96, power: 2.2 },
      });
    }

    // ---- 3. Soft halo around the glowing glass chamber, and the lantern's real light. ----
    const haloAt = (u: number): Vec3 => {
      const [x, y, z] = bob(u);
      const a = phi(u);
      const d = 0.575 * lampAt(u);
      return [x + d * Math.sin(a) * cy, y - d * Math.cos(a), z - d * Math.sin(a) * sy];
    };
    if (flat) {
      fx.shape(lampHalo, {
        name: 'halo', pos: haloAt, size: u => 0.62 * radius * k * light(u) ** 0.55 * dwindle(u),
        color: 'primary', color2: 'core', alpha: 1, glow: 0, p: { radius: 0.92 },
      });
    } else {
      fx.shape(glow, {
        name: 'halo', pos: haloAt, size: u => radius * k * (0.5 + 0.5 * light(u)) * dwindle(u),
        color: 'accent', color2: 'core', alpha: u => 0.8 * light(u), glow: 0.86, p: { radius: 1, power: 2.2 },
      });
    }
    fx.light({
      name: 'halo', color: 'primary', radius: 3.3 * k * (radius / 0.95),
      pos: [0, pivotY - cordLength - 0.5 * lampSize, 0],
      intensity: u => 1.5 * light(u) * dwindle(u),
    });

    // ---- 4. Hanging cord from the hook down to the top of the lantern. ----
    fx.mesh({
      name: 'cord', geometry: CORD_GEO, pos: [0, 0, pivotY], size: u => cordLength * dwindle(u),
      rot: yaw, tilt, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.04, fallback: 'none',
    });

    // ---- 5. Solid hanging lantern: brass foot, dark glass, glowing glass shell, peaked roof and carrying loop. ----
    const lantern = { name: 'lantern', pos: bobMesh, size: lampAt, rot: yaw, tilt, variation: 0, fallback: 'none' as const };
    const brass: Role = 'primary';
    fx.mesh({ ...lantern, geometry: BASE_GEO, color: brass, color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05 });
    fx.mesh({ ...lantern, geometry: GLASS_INNER_GEO, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.08 });
    fx.mesh({
      ...lantern, geometry: GLASS_GEO, color: 'core', color2: 'primary', color3: 'accent',
      rim: 0.75, emissive: 0.95, erode: u => 1 - clamp01(light(u)),
    });
    fx.mesh({ ...lantern, geometry: ROOF_GEO, color: brass, color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.05 });
    fx.mesh({ ...lantern, geometry: EYE_GEO, color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.5, emissive: 0.05 });

    // ---- 6. Sound: a low night breeze, and a soft snuff as the flame finally gives out. ----
    fx.sound('wind', { volume: 0.16, pitch: 0.72 });
    fx.sound('hiss', { at: fx.duration * decay, volume: 0.12, pitch: 0.85 });
  },
});
