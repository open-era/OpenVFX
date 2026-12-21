import { defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { glassSlab, spiralCracks } from '../../shapes/spiral-cracks.ts';

type Params = 'reach' | 'arms' | 'twist' | 'width' | 'jag' | 'forks' | 'shards' | 'burst' | 'dust';

export default defineEffect({
  id: 'destruction.spiral-glass-cracks',
  title: 'Spiral cracks in black glass',
  category: 'destruction',
  use: 'Play at the strike point on a dark glass pane, mirror or shield when a heavy blow cracks it in a spiral winding around the impact.',
  find: {
    en: ['spiral cracks in black glass', 'spiral glass fracture', 'twisting crack across dark glass', 'swirling glass crack', 'vortex fracture in obsidian glass', 'spiral fissure in a pane'],
    zh: ['黑玻璃上的螺旋裂纹', '玻璃螺旋裂纹', '旋转的玻璃裂纹', '黑曜石裂纹', '螺旋碎裂'],
  },
  events: ['hit.heavy', 'hit.crit', 'shield.break'],
  kind: 'branch',
  objects: ['glass'],
  timing: 'once',
  duration: 1.6,
  extent: 2,
  extentMax: 2.75,
  params: {
    reach: { default: 1.65, min: 1.1, max: 2.15, about: 'Radius the spiral cracks wind out to, in glass units.' },
    arms: { default: 4, min: 3, max: 6, about: 'Number of spiral crack arms winding around the impact.' },
    twist: { default: 1.15, min: 0.55, max: 1.85, about: 'Full turns each arm winds from the impact to its tip.' },
    width: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the crack lines.' },
    jag: { default: 1, min: 0.35, max: 1.6, about: 'How sharply the cracks kink along their spiral.' },
    forks: { default: 2.4, min: 0, max: 4, about: 'Short forked cracks peeling off each arm; 0 leaves plain spirals.' },
    shards: { default: 12, min: 4, max: 22, about: 'Glass shards flung out of the pane at the strike.' },
    burst: { default: 4.2, min: 2.4, max: 6, about: 'Launch speed of the flung glass and splinters.' },
    dust: { default: 46, min: 14, max: 80, about: 'Fine glass glints spraying up from the strike.' },
  },
  variants: {
    hairline: {
      about: 'A fine tight hairline swirl that barely disturbs the pane, for a light tap.',
      params: { arms: 5, twist: 1.65, width: 0.6, jag: 0.45, forks: 1, shards: 5, burst: 3, dust: 22 },
    },
    shatter: {
      about: 'A violent shatter with thick jagged cracks and a wide spray of glass.',
      params: { twist: 0.8, width: 1.45, jag: 1.5, forks: 3.2, shards: 22, burst: 5.7, dust: 80 },
    },
    vortex: {
      about: 'A wide, slow spiral that winds nearly twice around the impact.',
      speed: 0.82,
      params: { arms: 3, twist: 1.85, reach: 2.05, width: 1.15, forks: 2.6, burst: 3.6, shards: 9, dust: 52 },
    },
    coldglass: {
      about: 'Cold blue-white glass split by a deep, tight swirl.',
      colors: ['#8fe2ff', '#20386e', '#dff8ff'],
      params: { twist: 1.45, width: 0.9, forks: 1.6, shards: 8, dust: 34 },
    },
    burning: {
      about: 'A burning mirror splitting: fire-orange cracks, white-hot seams and a sudden searing flash.',
      colors: ['#ff4d12', '#2a0a04', '#ffa62e', '#fff6d8'],
      speed: 1.3,
      glow: 1.55,
      intensity: 1.15,
      particleSize: 1.2,
      parts: { flash: { size: 1.4, glow: 1.5, brightness: 1.1 }, dust: { glow: 1.3, size: 1.15 } },
      params: { reach: 1.85, twist: 1.25, width: 1.18, jag: 1.3, forks: 3.2, shards: 18, burst: 5.4, dust: 68 },
    },
  },
  build(fx) {
    const { reach, arms, twist, width, jag, forks, shards, burst, dust } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const rr = reach * k;
    const flat = fx.look.solid > 0;
    const chip = 0.13 * k;
    const turn = fx.rand.range(0, Math.PI * 2);
    const salt = fx.rand.range(1, 15);
    const baseFront = keys([0, 0.05], [0.05, 0.3], [0.13, 0.36], [0.18, 0.64], [0.27, 0.72], [0.33, 1], [1, 1]);

    // 1. Dark glass slab the fracture runs through (the object a game can leave out).
    fx.shape(glassSlab, {
      name: 'glass',
      space: 'ground',
      size: rr * 1.19,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0.06,
      alpha: keys([0, 1], [0.76, 1], [0.92, 0], [1, 0]),
      p: {
        sheen: (u) => 0.12 + 0.78 * u,
        flash: keys([0, 0.2], [0.04, 0.95], [0.16, 0.35], [0.45, 0.1], [1, 0]),
        round: 0.2,
        rim: 0.68,
        solid: flat ? 1 : 0,
      },
    });

    // 2. The spiral fractures winding around the impact point.
    fx.shape(spiralCracks, {
      name: 'cracks',
      space: 'ground',
      size: rr / 0.84,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.6,
      alpha: keys([0, 1], [0.74, 1], [0.9, 0], [1, 0]),
      p: {
        radius: 0.84,
        arms: Math.round(arms),
        twist,
        front: baseFront,
        width: (u) => 0.025 * width * keys([0, 1], [0.78, 1], [0.92, 0], [1, 0])(u),
        jag,
        forks: Math.round(forks),
        peel: 0.85,
        star: 0.075,
        hot: keys([0, 0.95], [0.06, 0.85], [0.3, 0.52], [0.72, 0.4], [0.9, 0.2], [1, 0.1]),
        turn,
        salt,
        solid: flat ? 1 : 0,
      },
    });

    // 3. Impact flash: a brief bloom on the glass and a point light.
    fx.shape(glow, {
      name: 'flash',
      space: 'ground',
      dur: 0.3,
      size: (u) => rr * (0.16 + 0.34 * ease.outCubic(u)),
      color: 'core',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0.95], [0.45, 0.55], [1, 0]),
      p: { radius: 1, power: 2.2 },
    });
    fx.light({
      name: 'flash',
      dur: 0.3,
      color: 'accent',
      radius: rr * 2.4,
      intensity: keys([0, 1.8], [0.25, 1], [1, 0]),
    });

    // 4. Tumbling glass shards in 3D: fired outward and up from the strike, arcing back under gravity.
    fx.mesh({
      name: 'shards',
      geometry: 'shards',
      at: 0.025,
      dur: 0.58,
      count: Math.round(shards * fx.intensity),
      radius: rr * 0.14,
      size: (u) => chip * (1 - u * u * u),
      speed: burst * 0.78,
      lift: burst * 0.95,
      gravity: 9.5,
      drag: 1.8,
      spin: 8.5,
      variation: 0.45,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.85,
      emissive: 0.18,
      fallback: 'none',
    });

    // 5. Bright splinters streaking out of the crack tips.
    fx.sprites({
      name: 'splinters',
      sprite: 'shard',
      at: 0.015,
      emit: 0.07,
      count: Math.round(shards * 1.6 * fx.intensity),
      from: { shape: 'disc', r: rr * 0.04 },
      life: [0.3, 0.62],
      speed: [burst * 0.4, burst * 0.95],
      drag: 2.6,
      gravity: 6,
      size: [0.032 * k, 0.07 * k],
      aspect: [1.5, 2.6],
      sizeOver: (u) => 1 - u * u,
      color: ['core', 'accent', 'primary'],
      glow: 0.45,
    });

    // 6. Cold glass dust: a field of motes spraying up out of the strike in 3D, curling as they fade.
    fx.field({
      name: 'dust',
      sprite: 'mote',
      space: 'ground',
      at: 0.02,
      emit: 0.08,
      count: Math.round(dust * fx.intensity),
      life: [0.32, 0.72],
      from3d: { shape: 'sphere', at: [0, 0, 0.015], r: rr * 0.05 },
      tilt: 1.0,
      speed: [burst * 0.35, burst * 1.05],
      drag: 3.4,
      dragZ: 2.4,
      gravity: 0,
      gravityZ: -5.5,
      flow: { strength: 0.35, scale: 0.6, scroll: 0.8, z: 0.18 },
      size: [0.028 * k, 0.066 * k],
      sizeOver: (u) => 1 - 0.65 * u * u,
      alphaOver: (u) => 1 - u * u,
      color: ['core', 'accent', 'primary'],
      glow: 0.7,
    });

    fx.feel({ shake: 0.09, hitstop: 18, zoom: 0.02 });
    fx.sound('hit', { at: 0.01, volume: 0.65 });
    fx.sound('chime', { at: 0.05, volume: 0.4, pitch: 0.85 });
  },
});
