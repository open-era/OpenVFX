import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { buildSkiffSolid, frostSkiff, iceNeedle, packIce } from '../../shapes/hull-frost.ts';

type Control = 'radius' | 'beam' | 'rim' | 'count' | 'reach' | 'fork' | 'freezeTime' | 'shine';
const duration = 2.8;

export default defineEffect({
  id: 'ice.hull-frost', title: 'Frost spreading around a boat hull', category: 'ice',
  use: 'Place at the centre of a top-down boat facing right as the water freezes from bow to stern, hiding the skiff over existing art.',
  find: {
    en: ['frost spreading around boat hull', 'water freezing around a boat', 'ice creeping along the gunwales', 'skiff trapped in ice', 'rime along ship waterline'],
    zh: ['冰霜沿船身蔓延', '船体周围结冰', '船舷结霜', '小船被冰封', '水线冰晶'],
  },
  events: ['water.splash'], timing: 'once', duration, elemental: true,
  extent: 2.8, extentMax: 3.85, kind: 'creep', objects: ['hull'],
  params: {
    radius: { default: 2.8, min: 2, max: 3.5, about: 'Scale of the boat and surrounding ice in world units.' },
    beam: { default: 0.23, min: 0.17, max: 0.3, about: 'Half the width of the boat as a fraction of the radius.' },
    rim: { default: 0.145, min: 0.075, max: 0.21, about: 'Thickness of the frozen water next to the hull.' },
    count: { default: 5, min: 3, max: 6, about: 'Number of frost ferns growing along each side.' },
    reach: { default: 0.31, min: 0.19, max: 0.4, about: 'Length of the longest ice fronds relative to the radius.' },
    fork: { default: 0.59, min: 0.33, max: 0.8, about: 'Spread of paired needles on each frond.' },
    freezeTime: { default: 1.26, min: 0.78, max: 1.57, about: 'Seconds for the front to reach the stern.' },
    shine: { default: 0.098, min: 0.055, max: 0.15, about: 'Radius of the glints at newly frozen tips.' },
  },
  variants: {
    skim: { about: 'A quick thin crust forms around a narrow canoe.', speed: 1.3, params: { beam: 0.17, rim: 0.078, count: 3, reach: 0.2 } },
    icebound: { about: 'A slow, thick field of ice closes over a broad tender.', speed: 0.8, params: { beam: 0.29, rim: 0.21, reach: 0.39, count: 6, fork: 0.74 } },
    moonlit: { about: 'Violet ice catches large silver glints in a night crossing.', colors: ['#88cffa', '#323469', '#bf99fe', '#f1fbff'], params: { shine: 0.15, fork: 0.4, count: 6 } },
    turquoiseCanoe: {
      about: 'Water turns turquoise around a narrow canoe from bow to stern.',
      colors: ['#13dacc', '#05aca8', '#39e5d3', '#45ebda'], glow: 0,
      params: { beam: 0.17, rim: 0.19, freezeTime: 1.12 },
      parts: {
        ice: { opacity: 0.7 },
        hull: { colors: ['#dc9351', '#582e24', '#ffd595', '#fff1cb'] },
        ferns: { off: true }, glints: { off: true },
      },
    },
  },
  build(fx) {
    const { radius, beam, rim, count, reach, fork, freezeTime, shine } = fx.p as Record<Control, number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const grain = fx.rand.range(0.05, 0.95);
    const n = Math.round(count);
    const light = fx.look.edge > 0.2 ? 0.22 : 0;
    const envelope = (u: number) => r * ease.smooth(clamp01(Math.min(u / 0.085, (0.97 - u) / 0.16)));
    const skiffSolid = buildSkiffSolid(beam);
    fx.mesh({
      name: 'hull', dur: duration, pos: [0, 0, 0], geometry: skiffSolid,
      size: envelope, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.45, emissive: fx.look.solid ? 0.04 : 0.14, fallback: 'none',
    });
    fx.shape(frostSkiff, {
      name: 'hull', space: 'ground', pos: u => [0, 0, 0.145 * envelope(u)], size: envelope, dur: duration,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { beam }, glow: 0,
    });
    fx.shape(packIce, {
      name: 'ice', space: 'ground', pos: [0, 0, 0.025], size: envelope, dur: duration,
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { beam, rim, grain, front: u => Math.min((u * duration - 0.12) / freezeTime, (2.42 - u * duration) / 0.46, 1.34) },
      glow: light * 0.45,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const transom = i === n - 1;
        const x = transom ? -0.57 : 0.59 - 1.14 * (i + fx.rand.range(0.18, 0.82)) / n;
        const keel = x / 0.62;
        const y = transom ? beam * 0.31 : beam * (1 - 0.26 * keel - 0.74 * keel * keel);
        const angle = Math.atan2(y, x * 0.52) / Math.PI;
        const tilt = transom ? -1.34 : Math.atan(beam * (0.26 + 1.48 * keel) / 0.62) + fx.rand.range(-0.27, 0.27);
        const nx = Math.sin(tilt), ny = side * Math.cos(tilt);
        const root = rim * 0.13;
        const len = reach * fx.rand.range(0.72, 1) + rim * 0.24;
        const at = 0.15 + angle * freezeTime;
        const end = 2.35 - angle * 0.31;
        const grow = (u: number) => ease.smooth(clamp01(Math.min(u * (end - at) / (0.26 + 0.32 * len), (1 - u) * (end - at) / 0.36)));
        const size = (u: number) => r * len * 0.56 * grow(u);
        fx.shape(iceNeedle, {
          name: 'ferns', space: 'ground', at, dur: end - at, size: u => 1.25 * size(u),
          pos: u => [r * x + nx * (root * r + 0.93 * size(u)), r * side * y + ny * (root * r + 0.93 * size(u)), 0.04 + 0.06 * grow(u)],
          rot: Math.atan2(ny, nx) - Math.PI / 2, color: 'primary', color2: 'accent', color3: 'core',
          glow: light, p: { growth: u => 0.68 + 0.32 * grow(u), weight: fx.rand.range(0.15, 0.207), fork },
        });
        if (i === (side > 0 ? 0 : n - 2)) {
          const peak = r * shine * (calm ? 0.52 : 1);
          const flash = Math.min(0.42, (end - at) * 0.57);
          const delay = Math.min(0.22, (end - at) * 0.27);
          fx.shape(burst, {
            name: 'glints', space: 'ground', facing: 'camera', at: at + delay, dur: flash,
            pos: u => {
              const t = (delay + flash * u) / (end - at);
              const tip = root * r + size(t) * 1.78 * (0.68 + 0.32 * grow(t));
              return [r * x + nx * tip, r * side * y + ny * tip, 0.14];
            },
            size: keys([0, 0], [0.34, peak], [1, 0]), color: 'accent', color2: 'core', glow: light * 2,
            p: { spikes: 4, jitter: 0, inner: 0.18, sharp: 2.8 },
          });
        }
      }
    }
    fx.sound('charge', { at: 0.12, pitch: 1.35, volume: 0.19 });
    fx.sound('sparkle', { at: 0.21 + freezeTime, pitch: 1.53, volume: 0.32 });
  },
});
