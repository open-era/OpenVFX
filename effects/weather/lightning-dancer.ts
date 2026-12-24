import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { castShadow, floorWash, stormBank, stormPuff } from '../../shapes/lightning-dancer.ts';

type Param = 'stature' | 'sway' | 'sash' | 'bank' | 'strike' | 'bolt' | 'forks' | 'jag' | 'flash' | 'rain';

/** Three seconds: a whole number of drawings at 15 and 12 fps, and a multiple of every rain life. */
const DURATION = 3;
const TAU = Math.PI * 2;

/** Two smooth flashes each period: a quick strike low in the clouds, then a broader afterglow. */
const PULSE = keys([0, 0], [0.10, 0], [0.16, 0.5], [0.22, 1], [0.29, 0.82], [0.41, 0],
  [0.60, 0], [0.66, 0.55], [0.73, 0.88], [0.81, 0.48], [0.92, 0], [1, 0]);
const BOLT = keys([0, 0], [0.11, 0], [0.16, 0.45], [0.22, 0.95], [0.28, 1], [0.34, 0.6], [0.44, 0],
  [0.61, 0], [0.66, 0.36], [0.73, 0.8], [0.81, 0.42], [0.91, 0], [1, 0]);

/**
 * A dancer in silhouette, cut from one simple outline [right, up] and extruded into a solid slab:
 * standing on a pointed toe, one leg lifted high to the right, one arm swept overhead on the left and
 * the other spread wide to the right, skirt flaring on the left.
 */
const DANCER: readonly (readonly [number, number])[] = [
  [0.02, 0.00], [0.08, 0.03], [0.07, 0.12], [0.08, 0.26], [0.09, 0.38], [0.12, 0.46],
  [0.24, 0.40], [0.36, 0.42], [0.48, 0.53], [0.60, 0.70], [0.52, 0.64], [0.43, 0.54], [0.34, 0.45], [0.26, 0.44],
  [0.22, 0.52], [0.16, 0.58], [0.12, 0.66], [0.10, 0.72],
  [0.18, 0.76], [0.30, 0.80], [0.40, 0.85], [0.45, 0.90], [0.35, 0.88], [0.21, 0.84], [0.09, 0.80],
  [0.06, 0.83], [0.10, 0.85], [0.14, 0.90], [0.11, 0.97], [0.05, 1.00], [-0.02, 0.94], [-0.02, 0.85],
  [-0.04, 0.80], [-0.10, 0.87], [-0.10, 0.97], [-0.15, 1.04], [-0.20, 0.93], [-0.12, 0.82], [-0.05, 0.74],
  [-0.08, 0.66], [-0.10, 0.58], [-0.20, 0.50], [-0.30, 0.42], [-0.14, 0.40], [-0.06, 0.42],
  [-0.04, 0.38], [-0.03, 0.26], [-0.02, 0.14], [-0.05, 0.05],
];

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
  const { stature, sway, sash, bank, strike, bolt, forks, jag, flash, rain } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pulse = (u: number): number => (calm ? 0.5 : PULSE(u));
  const boltPulse = (u: number): number => (calm ? 0.62 : BOLT(u));
  const swing = calm ? 0.35 : 1;
  const phase = fx.rand.angle();
  const beat = (u: number): number => TAU * (u + phase / TAU);

  const softClose = { alpha: keys([0, 1], [0.35, 1], [0.9, 0.01], [1, 0]) };
  const flatClose = { size: keys([0, 1], [0.3, 1], [0.9, 0.05], [1, 0]) };
  const shapeClose = flat ? flatClose : softClose;
  const meshClose = shapeClose;
  const ribbonClose = {
    size: keys([0, 1], [0.25, 1], [0.86, 0.05], [1, 0]),
    alpha: keys([0, 1], [0.25, 1], [0.9, 0.004], [1, 0]),
  };

  // ---- The storm cloud bank: a dark wall behind the dancer that flashes from within around the strike.
  const skySeed = fx.rand.next();
  fx.shape(stormBank, {
    name: 'clouds', dur: DURATION, pos: [0, 1.62 * k, -1.95 * k], facing: 'camera',
    size: [2.7 * bank * k, 1.52 * k], color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.3 : 0, alpha: 1,
    p: { focus: strike / (2.7 * bank), flash: (u) => pulse(u) * flash, seed: skySeed, spread: 1 },
    close: shapeClose,
  });

  // ---- Three rolling cloud volumes at different depths: the bank has real thickness around the flash.
  const lobes: readonly (readonly [number, number, number, number, number])[] = [
    [-1.42 * bank, 1.34, -1.05, 1.14 * bank, 1.0],
    [0.12 * bank, 1.62, -1.62, 1.36 * bank, 1.06],
    [1.38 * bank, 1.28, -1.24, 1.18 * bank, 1.02],
  ];
  for (let i = 0; i < lobes.length; i += 1) {
    const [lx, ly, lz, lw, lh] = lobes[i]!;
    const lobeSeed = fx.rand.next();
    const lag = fx.rand.range(0, 0.05);
    const near = 1 / (1 + Math.abs(lx * bank - strike) * 0.55);
    const gain = 0.52 + 0.62 * near;
    const focus = Math.max(-0.6, Math.min(0.6, (strike - lx * bank) / (lw * bank)));
    fx.volume({
      name: 'clouds', dur: DURATION, material: 'smoke', fallback: stormPuff,
      pos: [lx * k, ly * k, lz * k], size: [lw * k, lh * k], thickness: 0.85,
      density: 1.05, turbulence: 0.72, flow: 0.32,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.16 : 0.03,
      alpha: 1,
      p: { flash: (u) => pulse(Math.max(0, u - lag)) * flash * gain, seed: lobeSeed, focus, spread: 0.85 },
      close: shapeClose,
    });
  }

  // ---- The lightning inside the bank: a kinked channel and forks bending in depth behind the dancer.
  const strikeX = strike * k;
  const topX = strikeX + fx.rand.range(-0.3, 0.3) * k;
  const topY = 2.84 * k;
  const footY = 1.0 * k;
  const baseZ = -1.3 * k;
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
      const kx = flip * fx.rand.range(0.45, 1.0) + fx.rand.range(-0.24, 0.24);
      const kz = -flip * fx.rand.range(0.35, 0.8) + fx.rand.range(-0.2, 0.2);
      channel.push([
        topX + (strikeX - topX) * t + jag * k * 0.62 * env * kx,
        topY + (footY - topY) * t + 0.03 * k * Math.sin(t * 10 + i * 1.3),
        baseZ + jag * k * 0.6 * env * kz,
      ]);
    }
  }
  const mainPath = (s: number): Vec3 => samplePath(channel, s);
  const thick = soft ? 1 : 1.25;
  const boltAlpha = (u: number): number => (soft ? boltPulse(u) : 1);
  const coreWidth = (u: number): number => 0.2 * bolt * k * thick * boltPulse(u);
  const forkWidth = (u: number): number => 0.13 * bolt * k * thick * boltPulse(u);
  const forkCount = Math.max(1, Math.min(3, Math.round(forks)));
  const roots = [2, 4, 6];
  for (let i = 0; i < forkCount; i += 1) {
    const root = channel[roots[i]!]!;
    const side = i % 2 === 0 ? -1 : 1;
    const spanX = fx.rand.range(0.5, 0.98) * k * side;
    const mid: Vec3 = [root[0] + spanX * 0.48, root[1] - 0.28 * k, root[2] + fx.rand.range(-0.35, 0.35) * k];
    const tip: Vec3 = [
      root[0] + spanX, Math.max(1.12 * k, root[1] - 0.62 * k), root[2] + fx.rand.range(-0.5, 0.5) * k,
    ];
    fx.ribbon({
      name: 'bolt', dur: DURATION, path: (s) => samplePath([root, mid, tip], s), segments: 8,
      width: forkWidth, alpha: boltAlpha, taper: (s) => 1 - 0.78 * s,
      color: ['accent', 'primary'], glow: 0.7, close: ribbonClose,
    });
  }
  if (soft) {
    fx.ribbon({
      name: 'bolt', dur: DURATION, path: mainPath, segments: 26, width: (u) => coreWidth(u) * 4.6,
      alpha: (u) => 0.42 * boltPulse(u), taper: (s) => 0.25 + 0.75 * Math.min(1, s * 6, (1 - s) * 6),
      color: ['secondary', 'primary'], glow: 1, close: ribbonClose,
    });
  }
  fx.ribbon({
    name: 'bolt', dur: DURATION, path: mainPath, segments: 26, width: coreWidth, alpha: boltAlpha,
    taper: (s) => 0.25 + 0.75 * Math.min(1, s * 6, (1 - s) * 6),
    color: ['primary', 'accent', 'core'], glow: 0.85, close: ribbonClose,
  });

  // ---- Floor contact: a pool of lightning light washed over the ground, and the dancer's soft cast shadow.
  fx.shape(floorWash, {
    name: 'ground', space: 'ground', dur: DURATION, pos: [0, 0.06],
    size: [1.95 * k, 1.42 * k], color: 'accent', color2: 'primary', glow: soft ? 0.36 : 0.06,
    p: { level: (u) => pulse(u) * flash }, close: shapeClose,
  });
  const shadowX = -0.12 * stature * k;
  fx.shape(castShadow, {
    name: 'shadow', space: 'ground', dur: DURATION, pos: [shadowX, -0.52],
    size: [0.62 * k, 1.16 * k], color: 'dark', glow: 0,
    p: { level: (u) => pulse(u) * flash }, close: shapeClose,
  });

  // ---- The dancer silhouette: an extruded solid standing on a pointed toe, swaying and turning with the beat.
  const dx = -0.15 * stature * k;
  const rotAmp = swing * sway * 0.5;
  const tiltAmp = swing * sway * 0.75;
  const rot = (u: number): number => 0.06 + rotAmp * Math.sin(beat(u));
  const tilt = (u: number): number => tiltAmp * Math.sin(beat(u) + 0.55);
  const xSway = (u: number): number => swing * 0.5 * sway * Math.sin(beat(u) - 0.25);
  const away = -0.06 * k;
  fx.mesh({
    name: 'dancer', dur: DURATION,
    geometry: { kind: 'extrude', outline: DANCER, depth: 0.26 },
    size: stature * k, pos: (u) => [dx + xSway(u), away, 0], rot, tilt,
    color: 'dark', color2: 'dark', color3: 'accent',
    rim: 0.5, emissive: 0.03, fallback: 'none', close: meshClose,
  });

  // ---- A long veil streaming left from her waist, waving in depth as she turns.
  const len = 1.42 * sash * (stature / 1.78) * k;
  const hipX = dx - 0.03 * stature * k;
  const hipY = 0.62 * stature * k;
  fx.ribbon({
    name: 'dancer', dur: DURATION, segments: 22,
    path: (s, u): Vec3 => {
      const w = Math.sin(TAU * u + s * 4.6 + phase);
      const w2 = Math.sin(TAU * 2 * u - s * 6.1 + phase * 1.7);
      const coil = 0.5 + 0.5 * Math.sin(beat(u) + 0.7);
      return [
        hipX + xSway(u) - len * (0.78 * s + 0.1 * s * s),
        hipY + len * (0.36 * s - 0.46 * s * s) + 0.085 * len * s * w * swing,
        away + 0.03 * k + len * s * (0.12 + 0.3 * w2) * (0.55 + 0.45 * coil) * swing,
      ];
    },
    width: 0.09 * k * (0.55 + 0.45 * sail(sash)),
    alpha: (u) => (soft ? 0.58 + 0.42 * boltPulse(u) : 1),
    taper: (s) => 1 - 0.82 * s,
    color: ['primary', 'accent', 'core'], glow: soft ? 0.55 : 0.15, close: ribbonClose,
  });

  // ---- Rain in three dimensions: a box volume of falling streaks across the clouds and foreground.
  fx.field({
    name: 'rain', dur: DURATION, sprite: 'spark', rate: rain * fx.intensity, life: [0.12, 0.2],
    from3d: { shape: 'box', w: 5.2 * k, h: 1.2 * k, d: 2.6 * k, at: [0, 2.5 * k, 0.4 * k] },
    dir: -Math.PI / 2, spread: 0.1, speed: [3.6 * k, 6.8 * k], gravity: 3,
    size: [0.024 * k, 0.045 * k], aspect: [4, 8],
    color: ['primary', 'accent'], alphaOver: keys([0, 0.9], [0.15, 1], [0.75, 0.7], [1, 0]),
    glow: soft ? 0.72 : 0.24, close: { size: keys([0, 1], [0.35, 1], [0.9, 0.05], [1, 0]) },
  });

  // ---- Lightning light synced to the flashes, lighting the cloud volumes and the dancer in hosts with lights.
  fx.light({
    name: 'bolt', dur: DURATION, pos: [strikeX, 1.9 * k, -0.9 * k], color: 'core',
    intensity: (u) => (soft ? 2.2 : 1.6) * boltPulse(u) * flash, radius: 5.4 * k,
  });

  fx.sound('rain', { loop: true, volume: 0.15, pitch: 0.78 });
  fx.sound('thunder', { at: 1.72, volume: 0.4, pitch: 0.74 });
}

/** Small helper so the veil's width stays sensible at any literal sash length. */
function sail(length: number): number {
  return Math.max(0.6, Math.min(1.4, length));
}

export default defineEffect({
  id: 'weather.lightning-dancer',
  title: 'Dancer silhouette against storm clouds',
  category: 'weather',
  use: 'Play over an open stretch of ground during a storm: lightning flashes inside the cloud bank and picks out a dancer in silhouette.',
  find: {
    en: [
      'lightning silhouettes dancer against clouds', 'dancer silhouette in lightning', 'storm cloud flash reveals dancer',
      'backlit dancing figure in storm', 'lightning behind clouds dancer shadow', 'figure dancing against thunderclouds',
    ],
    zh: ['闪电中的舞者剪影', '雷云闪电映出舞者轮廓', '暴风雨云下的舞者黑影', '云层闪光照亮舞者剪影', '逆光起舞的身影'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: DURATION,
  release: 0.8,
  extent: 2.8,
  extentMax: 3.4,
  center: [0, 0.55],
  kind: 'shadow',
  objects: ['dancer', 'clouds'],
  params: {
    stature: { default: 1.78, min: 1.45, max: 2.08, about: 'Height of the dancer silhouette standing on the ground in units.' },
    sway: { default: 0.28, min: 0.12, max: 0.42, about: 'How wide the dancer leans, turns and shifts with the beat, in radians.' },
    sash: { default: 1, min: 0.45, max: 1.5, about: 'Length of the veil streaming from the dancer\u2019s waist.' },
    bank: { default: 1, min: 0.82, max: 1.18, about: 'Width of the storm cloud bank across the sky.' },
    strike: { default: 0.15, min: -0.85, max: 1, about: 'Horizontal position of the flash inside the cloud bank.' },
    bolt: { default: 1, min: 0.6, max: 1.45, about: 'Thickness of the lightning channel and its forks.' },
    forks: { default: 2, min: 1, max: 3, about: 'Number of branches splitting off inside the clouds.' },
    jag: { default: 0.46, min: 0.24, max: 0.74, about: 'Sideways and depth kink of each bend in the bolt.' },
    flash: { default: 1, min: 0.55, max: 1.45, about: 'Brightness of the cloud flash, bolt and floor light.' },
    rain: { default: 240, min: 90, max: 420, about: 'Rain streaks falling each second.' },
  },
  variants: {
    calmFront: {
      about: 'A calm blue storm with one thin distant flash and a gentle sway.',
      colors: ['#8fd7ff', '#25326e', '#e6f5ff', '#ffffff'], speed: 0.85,
      params: { flash: 0.7, forks: 1, rain: 110, sway: 0.14, stature: 1.7, bolt: 0.8, strike: -0.35 },
    },
    gale: {
      about: 'A hammering downpour with a thick three-forked strike and a wilder dance.',
      speed: 1.18,
      params: { rain: 400, forks: 3, jag: 0.7, bolt: 1.32, sway: 0.4, flash: 1.25, bank: 1.12 },
    },
    gilded: {
      about: 'A warm gold flash reveals a tall dancer trailing a long veil.',
      colors: ['#ffcf6a', '#6e2a14', '#fff3c4', '#ffffff'],
      params: { stature: 2.05, sash: 1.45, flash: 1.4, bank: 1.15, strike: 0.6, bolt: 1.15 },
    },
    closeStrike: {
      about: 'A narrow close bolt inside low clouds with a slow, narrow dancer.',
      colors: ['#b697ff', '#311c66', '#f4eeff', '#ffffff'], speed: 0.9,
      params: { bolt: 0.72, forks: 1, jag: 0.28, bank: 0.86, flash: 1.05, sway: 0.2, rain: 150, strike: 0.7 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
