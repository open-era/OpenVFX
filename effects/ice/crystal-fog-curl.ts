import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { frostRing } from '../../shapes/crystal-bloom.ts';
import { crystalPrism, fogWreath } from '../../shapes/crystal-fog-curl.ts';

type Param = 'radius' | 'height' | 'turns' | 'density' | 'curl' | 'puffs' | 'glints' | 'crystalSize' | 'frost';

// 3 s: 36 drawings at 12 fps and 9 at 3 fps, so the loop never stutters in the stepped themes.
const PERIOD = 3;
// Flat themes end by size: the shape reaches 0 within the first third of the release.
const END_SIZE = keys([0, 1], [0.34, 0], [1, 0]);

export default defineEffect({
  id: 'ice.crystal-fog-curl',
  title: 'Cold fog curling around a crystal',
  category: 'ice',
  use: 'Place on a standing ice crystal for a slow spiral of cold fog that curls around it and sends cold glints rising.',
  find: {
    en: ['cold fog curling around crystal', 'fog swirling around a crystal', 'frost mist wrapping a crystal', 'icy mist curling round a gem', 'cold fog wreath crystal'],
    zh: ['冷雾缠绕水晶', '寒雾围绕水晶旋转', '雾绕水晶', '冰雾环绕水晶', '水晶周围的冷雾'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.75,
  center: [0, 0.9],
  extent: 2.2,
  extentMax: 2.85,
  elemental: true,
  kind: 'fog',
  objects: ['crystal'],
  params: {
    radius: { default: 1.45, min: 1, max: 1.9, about: 'Half span of the fog wreath wrapped around the crystal.' },
    height: { default: 2, min: 1.45, max: 2.55, about: 'Height of the fog column above the crystal base.' },
    turns: { default: 2, min: 1, max: 4, about: 'Number of mist spiral arms curling around the crystal.' },
    density: { default: 1, min: 0.55, max: 1.45, about: 'How thick and filled the cold fog is.' },
    curl: { default: 0.95, min: 0.35, max: 1.45, about: 'How strongly the fog arms billow and curl.' },
    puffs: { default: 14, min: 5, max: 26, about: 'Rate of cold mist puffs curling up around the crystal.' },
    glints: { default: 8, min: 4, max: 18, about: 'Rate of cold glints drifting up through the mist.' },
    crystalSize: { default: 1, min: 0.72, max: 1.32, about: 'Height of the crystal cluster at the centre.' },
    frost: { default: 0.9, min: 0, max: 1.35, about: 'Radius of the frost spreading on the ground around the crystal; 0 for none.' },
  },
  variants: {
    rime: {
      about: 'A tight, fast-spinning spindrift of bright frost fog hugs a smaller crystal.',
      colors: ['#a9e8ff', '#3a6ec2', '#effcff'],
      params: { radius: 1.15, height: 1.7, turns: 3, curl: 1.3, density: 0.78, crystalSize: 0.82, frost: 1.1, puffs: 18, glints: 14 },
      speed: 1.25,
    },
    thick: {
      about: 'Heavy, slow banks of pale fog smother a tall crystal in a dense veil.',
      params: { radius: 1.75, height: 2.4, turns: 1, density: 1.4, curl: 0.62, puffs: 22, glints: 5, crystalSize: 1.24, frost: 0.7 },
      speed: 0.78,
    },
    gale: {
      about: 'A cold wind whips thin spiralling wisps fast around the crystal.',
      colors: ['#8fdcff', '#2f56d6', '#ffffff'],
      params: { radius: 1.85, height: 2.2, turns: 4, curl: 1.42, density: 0.66, puffs: 26, glints: 16, crystalSize: 0.92 },
      speed: 0.9,
    },
    bare: {
      about: 'The crystal alone in a faint low mist with no ground frost.',
      params: { density: 0.62, puffs: 6, glints: 4, frost: 0 },
      parts: { frost: { off: true } },
    },
  },
  build(fx) {
    const { radius, height, turns, density, curl, puffs, glints, crystalSize, frost } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const H = height * k;
    const cs = crystalSize * k;
    const armCount = Math.round(turns);
    const phase = fx.rand.next();
    const rot0 = fx.rand.next() * TAU;
    const sway = calm ? 0.3 : 1;

    // ---- 1. Ground frost: hoarfrost creeping out around the foot of the crystal, in the ground plane.
    const fR = frost * k;
    if (fR > 0.02) {
      const fQuad = fR * 1.32;
      fx.shape(frostRing, {
        name: 'frost', space: 'ground', dur: PERIOD,
        size: fQuad,
        color: 'secondary', color2: 'core', color3: 'primary',
        glow: soft ? 0.32 : 0,
        p: {
          radius: (u) => 0.78 + 0.02 * Math.sin(TAU * (u + phase)),
          width: 0.068,
          points: Math.max(6, armCount * 4 + 2),
          frost: 0.6,
          veins: 1,
          bloom: soft ? 1 : 0,
          rot: (u) => rot0 + 0.06 * Math.sin(TAU * (u + phase)),
        },
        close: { size: END_SIZE },
      });
    }

    // ---- 2. Fog body: a ray-marched upright volume of cold vapour wrapping the crystal, whose ordinary
    //         fallback is the rotating wreath of spiral mist arms seen on 2D hosts.
    fx.volume({
      name: 'fog', material: 'steam', fallback: fogWreath,
      dur: PERIOD, pos: [0, H * 0.5], size: [R, H * 0.5],
      thickness: 0.9,
      density: 1 + 0.7 * (density - 0.55),
      turbulence: 0.55 + 0.55 * curl,
      flow: 0.3 + 0.25 * sway,
      color: 'secondary', color2: 'primary', color3: 'accent',
      glow: soft ? 0.1 : 0,
      p: {
        turns: armCount,
        curl,
        density,
        holeX: 0.42 * cs,
        holeY: 0.62 * cs,
        eyeY: 1.1 * cs / H - 1,
        phase,
      },
      close: { size: END_SIZE },
    });

    // ---- 3. Crystal object: a 3D cluster of faceted ice spires standing at the origin, with a soft cold
    //         light inside it. Off with objects: false, the fog still curls around the empty centre.
    const pulse = (u: number): number => 1 + (calm ? 0.008 : 0.022) * Math.sin(TAU * (u + phase));
    fx.mesh({
      name: 'crystal', geometry: 'spikes', dur: PERIOD,
      size: (u) => cs * 1.18 * pulse(u),
      rot: rot0,
      color: 'core', color2: 'primary', color3: 'accent',
      rim: 0.5, emissive: 0.28,
      fallback: {
        shape: crystalPrism,
        spec: {
          dur: PERIOD, pos: [0, 0.58 * cs], size: [0.4 * cs, 0.64 * cs],
          color: 'core', color2: 'primary', color3: 'secondary',
          p: { phase, shine: (u) => u },
          close: { size: END_SIZE },
        },
      },
      close: { size: END_SIZE },
    });
    fx.mesh({
      name: 'crystal', geometry: 'spikes', dur: PERIOD,
      count: Math.max(1, Math.round(5 * fx.intensity)),
      radius: (u) => 0.22 * cs * pulse(u),
      size: (u) => 0.62 * cs * pulse(u),
      variation: 0.42, tilt: 0.32, rot: rot0 + 0.4,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.55, emissive: 0.22, fallback: 'none',
      close: { size: END_SIZE },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'crystal', dur: PERIOD, pos: [0, 0.5 * cs],
        size: [0.62 * cs, 0.82 * cs],
        color: 'primary', color2: 'core',
        p: { radius: 1, power: 2.3 },
        alpha: (u) => 0.36 + 0.08 * Math.sin(TAU * (u + phase)),
        glow: 0.8,
        close: { size: END_SIZE },
      });
    }

    // ---- 4. Mist puffs: cold vapour rising from the cloud around the crystal and curling in 3D.
    const puffSize = k * (0.8 + 0.2 * density);
    fx.field({
      name: 'wisps', sprite: 'puff',
      rate: puffs * 0.85 * fx.intensity * (calm ? 0.5 : 1),
      life: [0.75, 1.5],
      from: { shape: 'disc', r: R * 0.42, at: [0, H * 0.42] },
      from3d: { shape: 'sphere', r: R * 0.42, at: [0, H * 0.42, 0] },
      dir: Math.PI / 2, spread: 2.1,
      speed: [R * 0.12, R * 0.3],
      gravity: -0.14, drag: 0.9, dragZ: 0.7,
      size: [0.14 * puffSize, 0.3 * puffSize],
      sizeOver: keys([0, 0.12], [0.15, 0.58], [0.55, 1], [0.86, 0.9], [1, 0]),
      alpha: soft ? 0.52 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.88], [0.93, 0], [1, 0]),
      flow: { strength: 0.55 * curl * sway, scale: 0.8, scroll: 0.8, z: 0.24 * sway },
      color: ['secondary', 'primary', 'core'],
      glow: soft ? 0.2 : 0,
      close: { size: END_SIZE },
    });

    // ---- 5. Glints: small cold ice motes drifting up through the spiral and glinting.
    fx.field({
      name: 'glints', sprite: 'mote',
      rate: glints * 0.75 * fx.intensity * (calm ? 0.55 : 1),
      life: [0.75, 1.5],
      from: { shape: 'disc', r: R * 0.55, at: [0, H * 0.48] },
      from3d: { shape: 'sphere', r: R * 0.55, at: [0, H * 0.48, 0] },
      dir: Math.PI / 2, spread: 2.4,
      speed: [R * 0.18, R * 0.45],
      gravity: -0.32, drag: 0.55, dragZ: 0.5,
      size: [0.036 * k, 0.082 * k],
      sizeOver: keys([0, 0.15], [0.15, 0.65], [0.6, 1], [0.86, 0.75], [1, 0]),
      alpha: soft ? 0.85 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.74, 0.85], [0.94, 0], [1, 0]),
      flow: { strength: 0.42 * curl * sway, scale: 0.55, scroll: 1.1, z: 0.22 * sway },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.7 : 0,
      close: { size: END_SIZE },
    });

    fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.72 });
  },
});
