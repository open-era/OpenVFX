import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { cloudyStreaks, milkyPool, sinkBasin } from '../../shapes/cloudy-faucet-streaks.ts';

type Params = 'basinRadius' | 'faucetHeight' | 'streamWidth' | 'streakCount' | 'flow' | 'cloudiness' | 'splash' | 'whip';

// Faucet model in effect units: local x is right, y is depth across the tap, z is height above the floor.
// The stem rises at x 0.92, the gooseneck arches over the basin and ends in a flared aerator near x 0.04, z 0.74.
const TAP_H = 1.45;
const TAP_AWAY = 0.5;

function tapPath(): [number, number, number][] {
  const pts: [number, number, number][] = [
    [0.92, 0.0, 0.13],
    [0.92, 0.05, 0.115],
    [0.92, 0.15, 0.078],
    [0.92, 0.88, 0.074],
  ];
  const steps = 8;
  for (let i = 1; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI;
    pts.push([0.48 + 0.44 * Math.cos(t), 0.88 + 0.57 * Math.sin(t), 0.074]);
  }
  pts.push([0.04, 0.83, 0.084]);
  pts.push([0.04, 0.74, 0.105]);
  return pts;
}

/** A closed pipe silhouette: both sides of the centreline, offset by the local radius. */
function pipeOutline(pts: readonly [number, number, number][]): [number, number][] {
  const sideA: [number, number][] = [];
  const sideB: [number, number][] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i]!;
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    const tx = b[0] - a[0];
    const tz = b[1] - a[1];
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    sideA.push([p[0] + nx * p[2], p[1] + nz * p[2]]);
    sideB.push([p[0] - nx * p[2], p[1] - nz * p[2]]);
  }
  return [...sideA, ...sideB.reverse()];
}

/** A tapered bar silhouette with rounded ends, for the lever handle. */
function barOutline(ax: number, az: number, bx: number, bz: number, ra: number, rb: number): [number, number][] {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const nx = -uz;
  const nz = ux;
  const out: [number, number][] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI;
    out.push([bx + rb * (nx * Math.cos(t) + ux * Math.sin(t)), bz + rb * (nz * Math.cos(t) + uz * Math.sin(t))]);
  }
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * Math.PI;
    out.push([ax + ra * (-nx * Math.cos(t) - ux * Math.sin(t)), az + ra * (-nz * Math.cos(t) - uz * Math.sin(t))]);
  }
  return out;
}

const TAP_OUTLINE = pipeOutline(tapPath());
const LEVER_OUTLINE = barOutline(0.94, 0.64, 1.09, 0.88, 0.04, 0.065);
const tapGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: TAP_OUTLINE, depth: 0.16, bevel: 0.014 };
const leverGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: LEVER_OUTLINE, depth: 0.085, bevel: 0.012 };

function build(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const R = p.basinRadius * k;
  const scale = (p.faucetHeight * k) / TAP_H;
  const away = TAP_AWAY * k;
  const streamW = p.streamWidth * k;
  const cloudK = p.cloudiness;
  const flow = p.flow;
  const cycles = calm ? 1 : Math.max(1, Math.round(flow * 2));
  const whip = p.whip * (calm ? 0.45 : 1);
  const motion = calm ? 0.35 : 1;
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const phase3 = fx.rand.range(0, TAU);
  const lanes = Math.max(2, Math.round(p.streakCount));
  const landX = 0.02 * k;
  const landY = 0.07 * k;
  const landZ = -0.1 * k;

  // The nozzle on the gooseneck: true height in 3D, and the stream starts inside the pipe where the
  // 2D silhouette draws the aerator tip (the ground mesh is lifted by the 2D floor view).
  const nozX = 0.04 * scale;
  const nozY3 = 0.74 * scale;
  const nozY = 0.5 * away + 0.866 * nozY3;
  const nozZ = -away;

  const closeShrink = { size: keys([0, 1], [0.3, 0.94], [0.78, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.24, 0.9], [0.44, 0]), alpha: keys([0, 1], [0.2, 1], [0.4, 0]) };

  // The porcelain basin lies on the floor: rim ring, dished bowl and drain eye.
  const basinSize = R / 0.95;
  fx.shape(sinkBasin, {
    name: 'basin', space: 'ground', pos: [0, 0, 0.01 * k], size: basinSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0.03 : 0.08,
    close: closeShrink,
  });

  // Milky cloudy streaks running inward across the bowl toward the drain.
  fx.shape(cloudyStreaks, {
    name: 'streaks', space: 'ground', pos: [0, 0, 0.04 * k], size: basinSize,
    color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0.14 : 0.24,
    p: { count: lanes, flow: u => (u + phase / TAU) % 1, rate: cycles, curl: whip, cloud: cloudK },
    close: closeShrink,
  });

  // Two lifted ribbons of cloudy water that arc down the bowl into the drain, giving the streaks real height.
  for (let i = 0; i < 2; i += 1) {
    const a0 = i === 0 ? phase3 : phase3 + 2.1 + 0.5 * fx.rand.next();
    const spin = i === 0 ? 1 : -1;
    const widthBase = (i === 0 ? 0.17 : 0.115) * (R + 0.35) * (0.78 + 0.22 * flow);
    fx.ribbon({
      name: 'streaks', space: 'ground',
      path: (s, u) => {
        const rr = R * (0.86 - 0.74 * Math.pow(s, 0.86));
        const ang = a0 + spin * (0.32 + 0.42 * whip) * s * s
          + 0.1 * whip * Math.sin(s * 5 + TAU * u * 2 + phase + i * 2.1) * s;
        const h = R * (0.03 + 0.16 * Math.pow(1 - s, 1.5));
        return [rr * Math.cos(ang), rr * Math.sin(ang), h];
      },
      width: u => widthBase * (0.86 + 0.14 * Math.sin(TAU * u * 2 + phase2 + i * 1.7)),
      taper: s => Math.min(1, s * 9) * (1 - 0.5 * s),
      color: i === 0 ? ['primary', 'core', 'accent'] : ['accent', 'core', 'primary'],
      glow: flat ? 0.18 : 0.42,
      close: ribbonClose,
    });
  }

  // The milky cloud pool swirling around the drain.
  fx.shape(milkyPool, {
    name: 'cloud', space: 'ground', pos: [0, 0, 0.06 * k], size: R * (0.72 + 0.14 * cloudK),
    color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0.16 : 0.26,
    p: { spin: u => (u + phase / TAU) % 1, rate: cycles, cloud: cloudK },
    close: closeShrink,
  });

  // Milky puffs drifting up and around the basin in three dimensions.
  const puffSize = k * (0.12 + 0.09 * cloudK);
  fx.field({
    name: 'cloud', sprite: 'puff', space: 'ground',
    rate: (16 + 10 * cloudK) * fx.intensity,
    life: [0.45, 0.8],
    from3d: { shape: 'box', w: 1.2 * R, h: 0.95 * R, d: 0.3 * k, at: [0, 0, 0.26 * k] },
    speed: [0.03 * R, 0.12 * R], drag: 1.1,
    orbit: [0.5 * motion, 1.2 * motion],
    gravityZ: 0.45 * k, dragZ: 0.8,
    flow: { strength: 0.15 * R, scale: 0.55, scroll: 0.7 * flow, z: 0.07 },
    size: [puffSize * 0.6, puffSize * 1.45],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.7, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.2, 0.78], [0.68, 0.55], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.14 : 0.3,
    close: { size: keys([0, 1], [0.3, 0.8], [0.75, 0]) },
  });

  // The falling tap stream: a broad band and a bright core down its centre, in space between the tap and basin.
  const drop = nozY - landY;
  const streamPath = (s: number, u: number): [number, number, number] => {
    const fall = 0.4 * s + 0.6 * s * s;
    const wob = 0.012 * k * motion * s * s * Math.sin(TAU * u * 2 + s * 8 + phase2);
    return [
      nozX + (landX - nozX) * s + wob,
      nozY - drop * fall,
      nozZ + (landZ - nozZ) * s + 0.5 * wob,
    ];
  };
  fx.ribbon({
    name: 'stream',
    path: streamPath,
    width: u => streamW * (1 + 0.06 * motion * Math.sin(TAU * u * 2 + phase2)),
    taper: s => 0.42 + 0.72 * s,
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.25 : 0.5,
    close: ribbonClose,
  });
  fx.ribbon({
    name: 'stream',
    path: streamPath,
    width: u => streamW * 0.36 * (1 + 0.08 * motion * Math.sin(TAU * u * 2 + phase + 1.4)),
    taper: s => 0.45 + 0.7 * s,
    color: ['core', 'core', 'primary'],
    glow: flat ? 0.2 : 0.7,
    close: ribbonClose,
  });

  // Splash droplets kicked up in space where the stream lands in the basin.
  fx.field({
    name: 'splash', sprite: 'drop',
    rate: p.splash * fx.intensity,
    life: [0.3, 0.55],
    from3d: { shape: 'box', w: 0.26 * k, h: 0.14 * k, d: 0.1 * k, at: [landX, landY + 0.04 * k, landZ] },
    dir: Math.PI / 2, spread: 1.15, tilt: 0.22,
    speed: [0.55 * k, 1.5 * k], gravity: 4.8 * k, drag: 0.35,
    size: [0.036 * k, 0.07 * k], aspect: [1.15, 2.1], rot: 'velocity',
    sizeOver: keys([0, 0.6], [0.16, 1], [0.75, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.2 : 0.5,
    close: { size: keys([0, 1], [0.25, 0.82], [0.6, 0]) },
  });

  // The gooseneck tap itself: a solid extruded pipe arch and its lever, drawn last so the nozzle meets the stream.
  const tapClose = { size: keys([0, 1], [0.35, 0.9], [0.75, 0]) };
  fx.mesh({
    name: 'faucet', geometry: tapGeometry, size: scale, pos: [0, away, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.62, emissive: 0.08, fallback: 'none', close: tapClose,
  });
  fx.mesh({
    name: 'faucet', geometry: leverGeometry, size: scale, pos: [0, away, 0],
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.72, emissive: 0.1, fallback: 'none', close: tapClose,
  });

  fx.sound('rain', { loop: true, volume: 0.26, pitch: 0.9 });
  fx.sound('bubble', { at: 0.45, volume: 0.1, pitch: 1.15 });
  fx.sound('drip', { at: 1.55, volume: 0.09, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.cloudy-faucet-streaks',
  title: 'Cloudy faucet streaks in sink',
  category: 'water',
  use: 'Place at the basin of a running tap to pour cloudy milky streaks down the sink toward a cloud-swirled drain while the faucet runs.',
  find: {
    en: [
      'cloudy faucet water streaks sink',
      'milky streaks running down sink basin',
      'turbid tap water swirling in a sink',
      'cloudy water flowing down basin walls',
      'faucet pouring cloudy streaks into a basin',
    ],
    zh: ['水龙头流出浑浊水痕进入水槽', '水槽里浑浊的水流条纹', '自来水冲下乳白色水痕', '浑浊水流旋入下水口'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'loop',
  duration: 8 / 3,
  release: 0.7,
  attack: 0.2,
  center: [0, 0.22],
  extent: 1.3,
  extentMax: 1.6,
  kind: 'liquid',
  objects: ['faucet', 'basin'],
  params: {
    basinRadius: { default: 1, min: 0.78, max: 1.25, about: 'Half-width of the sink basin rim on the floor.' },
    faucetHeight: { default: 1.35, min: 0.95, max: 1.5, about: 'Height and reach of the gooseneck tap above the basin.' },
    streamWidth: { default: 0.2, min: 0.12, max: 0.3, about: 'Full width of the water column falling from the nozzle.' },
    streakCount: { default: 7, min: 4, max: 10, about: 'Number of cloudy streaks running inward across the basin.' },
    flow: { default: 1, min: 0.55, max: 1.5, about: 'How fast the streak and cloud swirl travel around the loop.' },
    cloudiness: { default: 1, min: 0.4, max: 1.6, about: 'How dense, milky and billowy the cloud in the water reads.' },
    splash: { default: 32, min: 12, max: 48, about: 'Splash droplets per second kicked up where the stream lands.' },
    whip: { default: 1, min: 0.3, max: 1.8, about: 'How far the cloudy streaks bend and curl as they run in.' },
  },
  variants: {
    heavyCloud: {
      about: 'A thick overcast pour with broad milky streaks and a dense swirling cloud over the drain.',
      speed: 0.85,
      params: { cloudiness: 1.5, streakCount: 10, flow: 0.72, streamWidth: 0.26, splash: 16 },
    },
    thinTrickle: {
      about: 'A thin cold trickle with only a few narrow streaks and a small pale cloud in a compact basin.',
      colors: ['#5fd6ff', '#1f5f9c', '#c8f4ff', '#f2fdff'],
      speed: 1.15,
      params: { basinRadius: 0.84, faucetHeight: 1.02, streamWidth: 0.13, streakCount: 4, flow: 1.35, cloudiness: 0.48, splash: 14 },
    },
    sudsyChurn: {
      about: 'A bright sudsy churn with fast curling streaks and heavy cloud splashing around the drain.',
      colors: ['#e9f7ff', '#7fb6d8', '#ffffff', '#9fe6ff'],
      speed: 1.1,
      params: { cloudiness: 1.45, flow: 1.3, splash: 46, streakCount: 9, whip: 1.55, streamWidth: 0.24 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
