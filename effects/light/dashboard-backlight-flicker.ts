import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  dashboardBacklight, dashboardBezel, dashboardHousing, gaugeFaces, gaugeFilaments, gaugeNeedles,
} from '../../shapes/dashboard-backlight-flicker.ts';

type Params = 'gaugeSize' | 'spread' | 'flicker' | 'glow' | 'sweep' | 'rate' | 'exposed' | 'dust';

// One full flicker cycle. Three seconds is an exact whole number of drawings in the stepped themes (45 at 15 fps
// toon, 36 at 12 fps pixel), and the dust lives divide it.
const DURATION = 3;
// Seconds the dashboard takes to power down when the game stops it.
const RELEASE = 0.5;
// Height of the gauge row above the floor, in effect units.
const CENTER_Y = 1;
// Panel solid (local units, centred on its own middle).
const PANEL_HALF_W = 1.9;
const PANEL_HALF_H = 0.85;
const PANEL_DEPTH = 0.18;
// Z of the panel's centre, behind the gauge bodies.
const PANEL_Z = -0.16;
// Gauge solid: a round dish of outline radius 1, scaled by the gauge radius; its thickness scales with it.
const GAUGE_Z = 0.02;
const GAUGE_DEPTH = 0.26;
const GAUGE_BEVEL = 0.035;
// Vertical cards that carry the face, filament and needle overlays are parallel to the panel face.
const CARD_W = 2.06;
const CARD_H = 0.88;

/** Closed rounded-rectangle outline for an extruded solid, centred on the origin. */
function roundedRect(halfW: number, halfH: number, r: number, steps: number): Vec2[] {
  const pts: Vec2[] = [];
  const cx = halfW - r;
  const cy = halfH - r;
  const corners: readonly [number, number, number][] = [
    [cx, cy, 0], [-cx, cy, Math.PI / 2], [-cx, -cy, Math.PI], [cx, -cy, Math.PI * 1.5],
  ];
  for (const [x, y, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Closed circle outline for an extruded solid. */
function circlePts(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

// Immutable solids shared by every play: one wide panel and one round gauge.
const PANEL_SOLID = {
  kind: 'extrude' as const, outline: roundedRect(PANEL_HALF_W, PANEL_HALF_H, 0.22, 5), depth: PANEL_DEPTH, bevel: 0.025,
};
const GAUGE_SOLID = {
  kind: 'extrude' as const, outline: circlePts(20, 1), depth: GAUGE_DEPTH, bevel: GAUGE_BEVEL,
};

/** Shared builder for the ordinary and the calm reduced-motion version. */
function makeDashboard(fx: Fx<Params>, calm: boolean): void {
  const { gaugeSize, spread, flicker, glow, sweep, rate, exposed, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  // The reduced-motion version keeps the amber light on but steady, and rests the needles.
  const depth = calm ? 0 : flicker;
  const phase = fx.rand.range(0, 1);
  const R = gaugeSize * k;
  const sp = spread * k;
  const gy = CENTER_Y * k;
  const turns = Math.max(1, Math.round(rate));
  const haloW = 2.05 * glow * k;
  const haloH = 1.28 * glow * k;
  const haloZ = -0.38 * k;
  const poolScale = 0.74 + 0.26 * glow;
  const poolW = 2.05 * poolScale * k;
  const poolH = 1.08 * poolScale * k;
  const cardW = CARD_W * k;
  const cardH = CARD_H * k;
  const faceZ = GAUGE_Z * k + (GAUGE_DEPTH * 0.5) * R + 0.012 * k;
  const filamentZ = faceZ + 0.014 * k;
  const needleZ = faceZ + 0.028 * k;

  // Standing solids and shapes shrink shut on stop; shapes also dim their light in soft themes.
  const meshClose = { size: keys([0, 1], [0.72, 0]) };
  const shapeClose = { size: keys([0, 1], [0.78, 0]), alpha: keys([0, 1], [0.5, 1], [0.82, 0]) };

  // 1. Soft amber backlight halo behind the panel, hiding its middle behind the housing.
  fx.shape(dashboardBacklight, {
    name: 'backlight', pos: [0, gy, haloZ], size: [haloW, haloH], facing: 'upright',
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.4,
    p: { halfW: haloW, halfH: haloH, phase, depth }, close: shapeClose,
  });
  // 2. The same backlight spilling onto the floor as a pool of warm light.
  fx.shape(dashboardBacklight, {
    name: 'backlight', space: 'ground', pos: [0, 0], size: [poolW, poolH],
    color: 'gold', color2: 'core', color3: 'accent', glow: 0.3,
    p: { halfW: poolW, halfH: poolH, phase, depth }, close: shapeClose,
  });
  // 3. The dashboard housing: a bevelled panel standing upright in space (ground axes: right, away, height).
  const houseW = PANEL_HALF_W * k * 1.08;
  const houseH = PANEL_HALF_H * k * 1.1;
  fx.mesh({
    name: 'panel', geometry: PANEL_SOLID, size: k, pos: [0, -PANEL_Z * k, gy],
    color: 'gold', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.05,
    variation: 0, close: meshClose,
    fallback: {
      shape: dashboardHousing,
      spec: {
        pos: [0, gy], size: [houseW, houseH],
        color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.12,
        p: { halfW: PANEL_HALF_W * k, halfH: PANEL_HALF_H * k, rc: 0.22 * k }, close: shapeClose,
      },
    },
  });
  // 4. Each gauge body: a round solid dish proud of the panel, its bezel the visible accent ring.
  const bezelQ = R * 1.12;
  for (let i = 0; i < 3; i += 1) {
    const gx = (i - 1) * sp;
    fx.mesh({
      name: 'gauges', geometry: GAUGE_SOLID, size: R, pos: [gx, -GAUGE_Z * k, gy],
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.05,
      variation: 0, close: meshClose,
      fallback: {
        shape: dashboardBezel,
        spec: {
          pos: [gx, gy], size: bezelQ,
          color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
          p: { halfW: bezelQ, halfH: bezelQ, radius: R }, close: shapeClose,
        },
      },
    });
  }
  // 5. Lit amber gauge faces with ticks, filling each dish.
  fx.shape(gaugeFaces, {
    name: 'dials', pos: [0, gy, faceZ], size: [cardW, cardH], facing: 'upright',
    color: 'gold', color2: 'core', color3: 'secondary', glow: 0.18,
    p: { halfW: cardW, halfH: cardH, spread: sp, radius: R, phase, depth }, close: shapeClose,
  });
  // 6. Exposed filament loops glowing across each face.
  fx.shape(gaugeFilaments, {
    name: 'filaments', pos: [0, gy, filamentZ], size: [cardW, cardH], facing: 'upright',
    color: 'core', color2: 'gold', color3: 'secondary', glow: 0.32,
    p: { halfW: cardW, halfH: cardH, spread: sp, radius: R, phase, depth, reveal: exposed }, close: shapeClose,
  });
  // 7. The sweeping needles riding just in front of the faces.
  fx.shape(gaugeNeedles, {
    name: 'needles', pos: [0, gy, needleZ], size: [cardW, cardH], facing: 'upright',
    color: 'core', color2: 'gold', color3: 'secondary', glow: 0.12,
    p: { halfW: cardW, halfH: cardH, spread: sp, radius: R, sweep: calm ? 0 : sweep, rate: turns, phase, depth },
    close: shapeClose,
  });
  // 8. Warm dust motes drifting in the space in front of the cluster.
  fx.field({
    name: 'motes', sprite: 'mote', rate: dust * fx.intensity, life: [0.75, 1.5],
    from3d: { shape: 'box', at: [0, 1.05 * k, 0.32 * k], w: 2.4 * k, h: 1.15 * k, d: 0.55 * k },
    speed: [0.04 * k, 0.15 * k], gravity: -0.15, drag: 0.6,
    size: [0.035 * k, 0.07 * k], sizeOver: keys([0, 1], [0.55, 1], [1, 0.35]),
    color: ['gold', 'core', 'gold'], alphaOver: keys([0, 0], [0.2, 1], [0.75, 0.82], [1, 0]), glow: 0.8,
  });
  fx.sound('hum', { loop: true, volume: 0.2, pitch: 0.86 });
}

export default defineEffect({
  id: 'light.dashboard-backlight-flicker',
  title: 'Dashboard backlight flicker',
  category: 'light',
  use: 'Place on a vehicle or cockpit dashboard to show its amber gauge backlight flickering softly while the needles sweep.',
  find: {
    en: [
      'soft amber dashboard flicker',
      'dashboard gauge backlight flickering',
      'flickering amber filament loops',
      'warm gauge cluster glow',
      'cockpit instrument backlight',
      'three amber gauges sweeping needles',
    ],
    zh: ['柔和的琥珀色仪表盘闪烁', '仪表盘背光闪烁', '琥珀色灯丝回圈闪烁', '仪表指针扫动', '驾驶舱仪表盘暖光'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  center: [0, CENTER_Y],
  extent: 2.15,
  extentMax: 3.15,
  kind: 'glow',
  objects: ['panel', 'gauges', 'dials', 'needles'],
  params: {
    gaugeSize: { default: 0.5, min: 0.42, max: 0.6, about: 'Radius of each round gauge.' },
    spread: { default: 1.06, min: 1.02, max: 1.24, about: 'Half the distance between the outer gauges and the middle one.' },
    flicker: { default: 0.55, min: 0.1, max: 1, about: 'Depth of the soft amber flicker; low is a faint waver, high a deep flutter.' },
    glow: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the amber halo behind the panel and the pool on the floor.' },
    sweep: { default: 0.55, min: 0.1, max: 1.1, about: 'How far, in radians, each needle swings around its resting angle.' },
    rate: { default: 2, min: 1, max: 3, about: 'Needle sweeps per flicker cycle.' },
    exposed: { default: 0.45, min: 0, max: 1, about: 'Brightness and thickness of the exposed filament loops; 0 for no loops.' },
    dust: { default: 16, min: 4, max: 40, about: 'How many warm dust motes drift in the glow each second.' },
  },
  variants: {
    filamentLoops: {
      about: 'Only the exposed amber filament loops flicker in the dark, with the housing and needles hidden.',
      colors: ['#ffb347', '#ff5e1a', '#ffe6a0'],
      objects: false,
      params: { exposed: 1, flicker: 0.85, glow: 0.62, gaugeSize: 0.6, dust: 10 },
    },
    dawn: {
      about: 'A steady sunrise warmth swells over the dials with slow calm needles and almost no flicker.',
      colors: ['#ffb347', '#ff7a2e', '#ffe2a8'],
      speed: 0.75,
      params: { flicker: 0.12, sweep: 0.3, rate: 1, glow: 1.2, exposed: 0.35 },
    },
    surge: {
      about: 'An overdriven dash with deep fast flicker, a wider amber halo and needles whipping across the dials.',
      colors: ['#ffd24a', '#ff4d1f', '#fff3c4'],
      speed: 1.15,
      params: { flicker: 1, sweep: 1.05, rate: 3, glow: 1.4, exposed: 0.6, gaugeSize: 0.55 },
    },
    nightWatch: {
      about: 'A dim slow ember glow for a quiet night cockpit, with sluggish needles and a smaller pool of light.',
      colors: ['#c77b22', '#7a2f12', '#ffcf7a'],
      speed: 0.8,
      params: { flicker: 0.2, glow: 0.7, sweep: 0.18, rate: 1, exposed: 0.2, gaugeSize: 0.46 },
    },
  },
  build(fx) { makeDashboard(fx, false); },
  reduced(fx) { makeDashboard(fx, true); },
});
