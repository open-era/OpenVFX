import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'smoke.rock-steam-rings',
  title: 'Steam rings between rocks',
  category: 'smoke',
  use: 'Place at the mouth of a rocky hot spring when a pocket of steam escapes in rings.',
  find: {
    en: ['steam circles between rocks', 'steam rings from a rocky vent', 'hot spring vapour hoops', 'geyser blowing smoke rings'],
    zh: ['岩石间的蒸汽圈', '石缝喷出蒸汽环', '温泉水汽圈', '间歇泉喷气'],
  },
  kind: 'vapour', objects: ['rocks'], elemental: true,
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 1.94, extentMax: 2.65, center: [0, 1.05],
  params: {
    count: { default: 24, min: 18, max: 32, about: 'Puffs around the rim of each steam ring.' },
    radius: { default: 0.57, min: 0.4, max: 0.73, about: 'Radius of the throat where a ring takes shape.' },
    thickness: { default: 0.19, min: 0.14, max: 0.24, about: 'Thickness of the rolling vapour along each rim.' },
    rise: { default: 1.85, min: 1.35, max: 2.25, about: 'Buoyant acceleration carrying the rings clear of the rocks.' },
    interval: { default: 0.38, min: 0.27, max: 0.48, about: 'Seconds between successive breaths of steam.' },
    tilt: { default: 0.48, min: 0.32, max: 0.68, about: 'Inclination of the steam rings in radians.' },
    boulder: { default: 0.46, min: 0.31, max: 0.56, about: 'Radius of the biggest stones beside the vent.' },
  },
  variants: {
    spring: { about: 'Pale blue hoops rise slowly over small river stones.', colors: ['#90d9de', '#35556e', '#caf6e6'], params: { boulder: 0.32, rise: 1.4, interval: 0.46 } },
    fumarole: { about: 'Thick sulphurous jets escape rapidly through a narrow throat.', colors: ['#ecd35b', '#754036', '#fff6c2'], params: { thickness: 0.23, interval: 0.28, radius: 0.42, rise: 2.2 } },
    openVent: { about: 'Broad rings without stones fit a vent already in the scene.', parts: { rocks: { off: true } }, params: { radius: 0.73, count: 31, tilt: 0.65 } },
    voiceRings: { about: 'Quick pale rings pulse out of bare steam, like repeated sung notes shaping a cloud.', colors: ['#e6f2ff', '#6f5be0', '#ffffff'], parts: { rocks: { off: true } }, params: { interval: 0.27, radius: 0.53, thickness: 0.17, count: 30, rise: 1.8, tilt: 0.4 } },
  },
  build(fx) {
    const { count, radius, thickness, rise, interval, tilt, boulder } = fx.p as Record<'count' | 'radius' | 'thickness' | 'rise' | 'interval' | 'tilt' | 'boulder', number>;
    const tau = 2 * Math.PI;
    const phase = fx.rand.range(0, tau);
    const flat = fx.look.solid > 0;
    const stones = [[-1, 0.25, 1], [1, 0.16, 0.86], [-1.36, -0.1, 0.46], [1.31, -0.26, 0.58], [-0.72, -0.55, 0.38], [0.64, -0.53, 0.32]];
    for (const [side, depth, scale] of stones as [number, number, number][]) {
      const r = boulder * scale;
      fx.mesh({ name: 'rocks', geometry: 'chunks', count: 1, dur: 2.35,
        pos: [side * (radius + boulder * 0.95), depth, r * 0.46], rot: fx.rand.range(0, tau),
        size: keys([0, 0], [0.06, r], [0.76, r], [0.96, 0]), speed: 0, lift: 0, gravity: 0, spin: 0,
        color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.23, fallback: 'none' });
    }
    // A tilted circular cross-section gives the front lip real depth as well as a lower silhouette.
    const breaths = fx.reduced ? 2 : 3;
    for (let j = 0; j < breaths; j++) {
      const at = 0.09 + interval * j;
      const life = 1.32 - 0.06 * j;
      const n = Math.round(count * (1 - j * 0.1));
      const ringRadius = radius * (1 - 0.11 * j);
      const angle = tilt + 0.055 * Math.sin(phase + j * 2);
      const lean = fx.rand.range(-0.11, 0.11);
      for (let i = 0; i < n; i++) {
        const a = tau * i / n + phase + j;
        const x = Math.cos(a), y = Math.sin(a) * Math.sin(angle), z = Math.sin(a) * Math.cos(angle);
        const r = ringRadius * fx.rand.range(0.95, 1.05);
        const w = thickness * fx.rand.range(0.83, 1.25) * (flat ? 0.56 : 1.38);
        fx.sprites({ name: j === 0 ? 'firstRing' : 'echoes', sprite: 'puff', at, count: fx.intensity,
          from: { shape: 'point', at: [x * r, 0.42 + y * r + x * lean] },
          flight: { from3d: { shape: 'sphere', at: [x * r, 0.42 + y * r + x * lean, z * r], r: w * 0.06 }, tilt: Math.asin(z) },
          life: life * fx.rand.range(0.84, 1), dir: Math.atan2(y, x), spread: 0, speed: 0.32 * Math.hypot(x, y),
          gravity: -rise * 1.72, drag: 1.55,
          size: w, sizeOver: keys([0, 0.12], [0.13, 1], [0.58, 1.2], [0.84, 1.5], [1, 0]),
          alphaOver: keys([0, 0], [0.12, 0.95], [0.57, 0.87], [0.84, 0.44], [1, 0]),
          material: 'steam', color: z > 0 ? ['primary', 'accent', 'core'] : ['secondary', 'primary', 'core'],
          spin: [-2, 2], glow: 0.09 });
      }
    }
    fx.sprites({ name: 'mist', sprite: 'puff', count: Math.round(count * 1.3 * fx.intensity), emit: 1.15,
      from: { shape: 'disc', at: [0, 0.14], r: radius * 0.38 },
      flight: { from3d: { shape: 'sphere', at: [0, 0.14, 0], r: radius * 0.38 } }, life: [0.55, 1],
      speed: [0.04, 0.2], gravity: -rise * 1.35, size: [thickness * 0.36, thickness * 0.8],
      sizeOver: keys([0, 0.25], [0.5, 1.25], [1, 0]), alphaOver: keys([0, 0], [0.24, 0.56], [1, 0]),
      color: ['primary', 'accent', 'core'], spin: [-3, 3] });
    fx.sound('hit', { volume: 0.18 });
  },
});
