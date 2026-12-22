import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { beastEye, groundFlash, stormSky } from '../../shapes/lightning-monster.ts';

type Param = 'stature' | 'horns' | 'reach' | 'hill' | 'strike' | 'bolt' | 'forks' | 'jag' | 'flash' | 'rain';

/** Three seconds: a whole number of drawings at 15 and 12 fps, and a multiple of every rain life. */
const DURATION = 3;

/**
 * Two flashes each period: a quick distant flicker, then the main strike and its afterglow.
 * The sky, bolt, ground light and eyes all follow these curves.
 */
const PULSE = keys([0, 0], [0.17, 0], [0.21, 0.55], [0.24, 0.95], [0.30, 1], [0.35, 0.72], [0.43, 0],
  [0.66, 0], [0.70, 0.35], [0.745, 0.66], [0.79, 0.55], [0.87, 0], [1, 0]);
const BOLT = keys([0, 0], [0.18, 0], [0.21, 0.5], [0.235, 0.2], [0.25, 0.9], [0.30, 1], [0.34, 0.8], [0.42, 0],
  [0.67, 0], [0.71, 0.45], [0.75, 0.68], [0.80, 0.5], [0.87, 0], [1, 0]);
const EYE = keys([0, 0], [0.19, 0], [0.215, 0.5], [0.235, 0.15], [0.255, 0.9], [0.30, 1], [0.37, 0.55], [0.45, 0],
  [0.68, 0], [0.705, 0.5], [0.745, 0.85], [0.81, 0.4], [0.88, 0], [1, 0]);

/**
 * The hill as a profile revolved around the up axis: [radius, height] bottom to top, reaching a rounded
 * crest. It is the same on every side, so the 45 degree view shows the same hill as the front.
 */
const HILL_PROFILE: readonly (readonly [number, number])[] = [
  [1, 0], [0.96, 0.09], [0.89, 0.19], [0.78, 0.31], [0.63, 0.42], [0.45, 0.51], [0.25, 0.57], [0.10, 0.60], [0, 0.62],
];

/**
 * The hunched horned beast in side profile, cut from one simple outline [right, up] and extruded into a solid
 * slab. It faces right with a raised claw arm, open jaws, a swept horn, spikes down its back and a curling tail.
 */
const BEAST: readonly (readonly [number, number])[] = [
  [-0.44, 0.00], [-0.08, 0.00], [-0.07, 0.12], [0.02, 0.20], [0.10, 0.08], [0.12, 0.00],
  [0.50, 0.00], [0.48, 0.14], [0.40, 0.28], [0.46, 0.40], [0.48, 0.50],
  [0.52, 0.38], [0.55, 0.24], [0.56, 0.18], [0.62, 0.09], [0.58, 0.17], [0.70, 0.13],
  [0.62, 0.21], [0.76, 0.24], [0.64, 0.29], [0.61, 0.39], [0.60, 0.50], [0.52, 0.56],
  [0.46, 0.59], [0.50, 0.63], [0.73, 0.59], [0.65, 0.66], [0.80, 0.70], [0.72, 0.76],
  [0.72, 0.86], [0.64, 1.04], [0.42, 1.16], [0.50, 0.94], [0.46, 0.86], [0.40, 0.94],
  [0.34, 0.82], [0.26, 0.92], [0.18, 0.78], [0.12, 0.90], [0.02, 0.74], [-0.06, 0.90],
  [-0.16, 0.74], [-0.28, 0.86], [-0.36, 0.68], [-0.48, 0.74], [-0.52, 0.54], [-0.68, 0.48],
  [-0.82, 0.36], [-0.90, 0.22], [-0.74, 0.28], [-0.58, 0.34], [-0.46, 0.30], [-0.40, 0.16],
];

/** Rebuild the beast outline from its horn length and arm reach, keeping it a simple polygon. */
function beastOutline(horns: number, reach: number): [number, number][] {
  const hs = horns - 1;
  return BEAST.map(([x, y], i) => {
    if (i >= 10 && i <= 22) return [0.48 + (x - 0.48) * reach, y];
    if (i === 30) return [0.64 - 0.04 * hs, 0.86 + 0.18 * horns];
    if (i === 31) return [0.42 - 0.13 * hs, 0.86 + 0.30 * horns];
    if (i === 32) return [0.50 - 0.05 * hs, 0.86 + 0.08 * horns];
    if (i === 34) return [0.40 - 0.05 * hs, 0.86 + 0.08 * horns];
    return [x, y];
  });
}

/** Linear sample along a polyline in space. */
function samplePath(points: readonly Vec3[], s: number): Vec3 {
  const f = Math.max(0, Math.min(1, s)) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(f));
  const a = points[i]!;
  const b = points[i + 1]!;
  const t = f - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Shared builder for the stormy loop and its calm reduced-motion version. */
function compose(fx: Fx<Param>, calm: boolean): void {
  const { stature, horns, reach, hill, strike, bolt, forks, jag, flash, rain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pulse = (u: number): number => (calm ? 0.34 : PULSE(u));
  const boltPulse = (u: number): number => (calm ? 0.55 : BOLT(u));
  const eyePulse = (u: number): number => (calm ? 0.55 : EYE(u));
  const strikeX = strike * k;

  // ---- The storm sky: a solid bank of clouds behind the hill, its wavy edges inside its own quad, which
  // breaks into bright glare around the strike when the flash burns.
  const skySeed = fx.rand.next();
  const softClose = { alpha: keys([0, 1], [0.35, 1], [0.9, 0.01], [1, 0]) };
  const flatClose = { size: keys([0, 1], [0.3, 1], [0.9, 0.05], [1, 0]) };
  const shapeClose = flat ? flatClose : softClose;
  fx.shape(stormSky, {
    name: 'sky', dur: DURATION, pos: [0, 1.6 * k, -2.0 * k], facing: 'upright',
    size: [2.65 * k, 1.64 * k], color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.3 : 0, alpha: 1,
    p: { focus: strike / 2.65, flash: (u) => pulse(u) * flash, seed: skySeed, spread: 1 },
    close: shapeClose,
  });

  // ---- Pool of lightning light washed across the floor around the foot of the hill (a contact mark).
  fx.shape(groundFlash, {
    name: 'ground', space: 'ground', dur: DURATION, pos: [strike * 0.2, 0.05],
    size: [2.35 * k, 1.9 * k], color: 'accent', color2: 'primary',
    glow: soft ? 0.4 : 0.08,
    p: { glow: (u) => boltPulse(u) * flash },
    close: shapeClose,
  });

  // ---- The lightning bolt: a kinked channel and forks, each a ribbon bending in depth behind the hill.
  const topX = strikeX + fx.rand.range(-0.32, 0.32) * k;
  const topY = 3.2 * k;
  const footY = 0.02 * k;
  const baseZ = -1.05 * k;
  const channel: Vec3[] = [];
  const N = 9;
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    if (i === 0) {
      channel.push([topX, topY, baseZ]);
    } else if (i === N) {
      channel.push([strikeX, footY, baseZ]);
    } else {
      const env = Math.sin(Math.PI * t);
      const flip = i % 2 === 0 ? 1 : -1;
      const kx = flip * fx.rand.range(0.5, 1.1) + fx.rand.range(-0.28, 0.28);
      const kz = -flip * fx.rand.range(0.4, 0.85) + fx.rand.range(-0.22, 0.22);
      channel.push([
        topX + (strikeX - topX) * t + jag * k * 0.6 * env * kx,
        topY + (footY - topY) * t + 0.02 * k * Math.sin(t * 11 + i),
        baseZ + jag * k * 0.55 * env * kz,
      ]);
    }
  }
  const mainPath = (s: number): Vec3 => samplePath(channel, s);
  const thick = soft ? 1 : 1.25;
  const boltAlpha = (u: number): number => (soft ? boltPulse(u) : 1);
  const coreWidth = (u: number): number => 0.21 * bolt * k * thick * boltPulse(u);
  const forkWidth = (u: number): number => 0.105 * bolt * k * thick * boltPulse(u);
  const ribbonClose = {
    size: keys([0, 1], [0.25, 1], [0.86, 0.05], [1, 0]),
    alpha: keys([0, 1], [0.25, 1], [0.9, 0.004], [1, 0]),
  };
  const forkCount = Math.max(1, Math.min(3, Math.round(forks)));
  const roots = [2, 4, 6];
  for (let i = 0; i < forkCount; i += 1) {
    const root = channel[roots[i]!]!;
    const side = i % 2 === 0 ? -1 : 1;
    const spanX = fx.rand.range(0.42, 0.88) * k * side;
    const mid: Vec3 = [root[0] + spanX * 0.48, root[1] - 0.34 * k, root[2] + fx.rand.range(-0.3, 0.3) * k];
    const tip: Vec3 = [
      root[0] + spanX, Math.max(0.12 * k, root[1] - 0.82 * k), root[2] + fx.rand.range(-0.45, 0.45) * k,
    ];
    fx.ribbon({
      name: 'bolt', dur: DURATION, path: (s) => samplePath([root, mid, tip], s), segments: 8,
      width: forkWidth, alpha: boltAlpha, taper: (s) => 1 - 0.78 * s,
      color: ['accent', 'primary'], glow: 0.7, close: ribbonClose,
    });
  }
  if (soft) {
    fx.ribbon({
      name: 'bolt', dur: DURATION, path: mainPath, segments: 26, width: (u) => coreWidth(u) * 5.0,
      alpha: (u) => 0.45 * boltPulse(u), taper: (s) => 0.25 + 0.75 * Math.min(1, s * 6, (1 - s) * 6),
      color: ['secondary', 'primary'], glow: 1, close: ribbonClose,
    });
  }
  fx.ribbon({
    name: 'bolt', dur: DURATION, path: mainPath, segments: 26, width: coreWidth, alpha: boltAlpha,
    taper: (s) => 0.25 + 0.75 * Math.min(1, s * 6, (1 - s) * 6),
    color: ['primary', 'accent', 'core'], glow: 0.85, close: ribbonClose,
  });

  // ---- The hill: a solid revolved mound on the floor, with a low shoulder behind it.
  const meshClose = flat ? flatClose : softClose;
  fx.mesh({
    name: 'hill', dur: DURATION, geometry: { kind: 'lathe', profile: HILL_PROFILE, segments: 18 },
    size: hill * k, pos: [0, 0, 0], color: 'secondary', color2: 'secondary', color3: 'accent',
    rim: 0.16, emissive: soft ? 0.05 : 0.02, fallback: 'none', close: meshClose,
  });
  fx.mesh({
    name: 'hill', dur: DURATION, geometry: { kind: 'lathe', profile: HILL_PROFILE, segments: 14 },
    size: hill * 0.5 * k, pos: [1.28 * (hill / 2.1) * k, 0.55 * k, 0],
    color: 'secondary', color2: 'secondary', color3: 'accent',
    rim: 0.14, emissive: soft ? 0.04 : 0.02, fallback: 'none', close: meshClose,
  });

  // ---- The beast: a solid extruded slab standing on the crest, its glowing rim and eye set alight by the flash.
  const baseY = (0.62 * hill - 0.05) * k;
  const mScale = (stature / 1.16) * k;
  const mx = 0.1 * k;
  const away = 0.18 * k;
  const halfDepth = 0.09 * mScale;
  const lean = fx.rand.range(-0.06, 0.06);
  fx.mesh({
    name: 'monster', dur: DURATION,
    geometry: { kind: 'extrude', outline: beastOutline(horns, reach), depth: 0.18 },
    size: mScale, pos: [mx, away, baseY], rot: lean,
    color: 'secondary', color2: 'primary', color3: 'core',
    rim: 0.62, emissive: soft ? 0.12 : 0.05, fallback: 'none', close: meshClose,
  });
  fx.shape(beastEye, {
    name: 'monster', dur: DURATION,
    pos: [mx + 0.63 * mScale, baseY + 0.80 * mScale, -(away - halfDepth) - 0.02 * k], facing: 'upright',
    size: [0.18 * mScale, 0.105 * mScale], color: 'core', color2: 'accent', glow: soft ? 0.9 : 0.2,
    p: { glow: (u) => eyePulse(u) * flash, slant: 0.26 },
    close: shapeClose,
  });

  // ---- Rain in three dimensions: a box volume of falling streaks across the hill and the foreground.
  fx.field({
    name: 'rain', dur: DURATION, sprite: 'spark', rate: rain * fx.intensity, life: [0.15, 0.2],
    from3d: { shape: 'box', w: 4.9 * k, h: 1.25 * k, d: 2.4 * k, at: [0, 2.55 * k, 0.3 * k] },
    dir: -Math.PI / 2, spread: 0.1, speed: [3.5 * k, 6.5 * k], gravity: 3,
    size: [0.02 * k, 0.04 * k], aspect: [4, 8],
    color: ['primary', 'accent'], alphaOver: keys([0, 0.9], [0.15, 1], [0.75, 0.7], [1, 0]),
    glow: soft ? 0.75 : 0.25, close: { size: keys([0, 1], [0.35, 1], [0.9, 0.05], [1, 0]) },
  });

  // ---- Lightning light synced to the flash, lighting the hill and the beast in hosts that have lighting.
  fx.light({
    name: 'sky', dur: DURATION, pos: [strikeX, 1.7 * k, -0.7 * k], color: 'core',
    intensity: (u) => (soft ? 1.9 : 1.4) * boltPulse(u) * flash, radius: 5.6 * k,
  });

  fx.sound('rain', { loop: true, volume: 0.15, pitch: 0.78 });
  fx.sound('thunder', { at: 1.72, volume: 0.42, pitch: 0.74 });
}

export default defineEffect({
  id: 'weather.lightning-monster',
  title: 'Monster silhouette in lightning',
  category: 'weather',
  use: 'Play over a hilltop during a storm: lightning flashes across the sky and reveals the horned monster hunched on the hill.',
  find: {
    en: ['monster silhouette during lightning', 'lightning reveals monster on hill', 'thunder flash monster silhouette', 'beast on hill in storm flash', 'giant monster in lightning', 'storm cloud silhouette beast'],
    zh: ['闪电中的怪物剪影', '雷光下的怪物轮廓', '山顶闪电巨兽剪影', '闪电照亮怪兽剪影', '暴风雨中的巨兽黑影'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: DURATION,
  release: 0.8,
  extent: 2.75,
  extentMax: 3.2,
  center: [0, 0.5],
  kind: 'shadow',
  objects: ['monster', 'hill'],
  params: {
    stature: { default: 1.72, min: 1.35, max: 2.05, about: 'Height of the monster standing on the hill in units.' },
    horns: { default: 1, min: 0.55, max: 1.4, about: 'Length of the swept horn above the brow.' },
    reach: { default: 1, min: 0.72, max: 1.28, about: 'Reach of the clawed arm out from the chest.' },
    hill: { default: 2.1, min: 1.75, max: 2.45, about: 'Radius of the hill and its shoulder.' },
    strike: { default: -1.15, min: -1.7, max: -0.45, about: 'Horizontal position of the lightning strike behind the hill.' },
    bolt: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the lightning channel and its forks.' },
    forks: { default: 2, min: 1, max: 3, about: 'Number of branches that split from the main bolt.' },
    jag: { default: 0.45, min: 0.22, max: 0.75, about: 'Sideways and depth kink of each bend in the bolt.' },
    flash: { default: 1, min: 0.55, max: 1.45, about: 'Brightness of the sky flash, ground light and eye.' },
    rain: { default: 300, min: 120, max: 480, about: 'Rain streaks falling each second.' },
  },
  variants: {
    clearNight: { about: 'A calm, distant flash over a taller horned giant in thin rain.', colors: ['#7fd3ff', '#26306e', '#d9f4ff', '#ffffff'], speed: 0.82, params: { flash: 0.8, rain: 120, horns: 1.28, reach: 0.85, stature: 1.95, forks: 1 } },
    downpour: { about: 'A hammering storm with a thick three-forked strike over a low hill.', speed: 1.2, params: { rain: 470, forks: 3, jag: 0.7, bolt: 1.35, hill: 2.42, stature: 1.5, horns: 0.72, reach: 1.22 } },
    colossus: { about: 'A colossal horned beast looms over the hill in a blinding double flash.', colors: ['#ffd76a', '#7a2d12', '#fff4c2', '#ffffff'], params: { stature: 2.05, horns: 1.4, reach: 1.28, hill: 1.9, flash: 1.45, strike: -1.68, bolt: 1.2 } },
    closeBolt: { about: 'A narrow bolt cracks down right behind the crouching beast in steady rain.', colors: ['#b8a6ff', '#3b1f78', '#f2ecff', '#ffffff'], params: { strike: -0.48, forks: 1, jag: 0.3, flash: 1.18, rain: 220, stature: 1.8, reach: 1.05 } },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
