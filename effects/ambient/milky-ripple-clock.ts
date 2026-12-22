import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clockBezel, clockDial, clockHands, clockMarks, milkyPool, milkyRing } from '../../shapes/milky-ripple-clock.ts';

type Params = 'radius' | 'reach' | 'waves' | 'width' | 'cloud' | 'warp' | 'length' | 'weight' | 'droplets';

/** One looping cycle of milky ripples: a whole number of drawings at 12 and 15 a second. */
const DURATION = 3;
const RELEASE = 0.6;
/** Height of the clock's centre above the lit floor in the three-dimensional view. */
const LIFT = 2.15;
/** Dial rim in the shared clock frame; the painted dial, marks, hands and ripples all use this frame. */
const RIM = 0.8;
/** Extra room around the marks and hands quads so the bent geometry never meets a quad edge. */
const FRAME = 1.18;
const BODY_FRAC = 0.97;
const BODY_DEPTH = 0.5;
const BODY_BEVEL = 0.06;
const HUB_FRAC = 0.085;
const HUB_DEPTH = 2;
const HUB_BEVEL = 0.08;

function discOutline(n: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

const CASE_BODY = { kind: 'extrude' as const, outline: discOutline(26, 1), depth: BODY_DEPTH, bevel: BODY_BEVEL };
const CASE_AXLE = { kind: 'extrude' as const, outline: discOutline(16, 1), depth: HUB_DEPTH, bevel: HUB_BEVEL };

/** Both builds share one maker; `calm` is the reduced-motion one: gentler bending and fewer droplets. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const reach = p.reach * k;
  // The ratio of reach to radius is invariant under intensity and scale, so the wave field can live
  // in one dial frame shared by the ripples, the hour marks and the hands.
  const reachRatio = p.reach / p.radius;
  const warp = calm ? p.warp * 0.45 : p.warp;
  const nWaves = Math.max(1, Math.min(3, Math.round(p.waves)));
  const clockSize = R / RIM;
  const ringScale = (RIM * (1 + reachRatio) + 1.7 * p.width + 0.1) / 0.94;
  const ringSize = clockSize * ringScale;
  const bodyR = BODY_FRAC * clockSize;
  const bodyHalf = 0.5 * BODY_DEPTH * bodyR;
  const faceZ = bodyHalf + 0.004;
  const bezelZ = faceZ + 0.006;
  const marksZ = faceZ + 0.014;
  const handsZ = faceZ + 0.032;
  const rippleZ = faceZ + 0.054;
  const hubR = HUB_FRAC * p.weight * clockSize;
  const hubHalf = 0.5 * HUB_DEPTH * hubR;
  const axleAway = -(handsZ - 0.004) + hubHalf;
  const close = { size: keys([0, 1], [0.14, 1.03], [0.62, 0], [1, 0]) };
  // Seeded details: the time on the dial and a slightly different hand length on every play.
  const hourAngle = fx.rand.range(-1.45, -0.45);
  const minuteAngle = fx.rand.range(0.6, 2.1);

  // 0. The clock case: a solid extruded barrel upright in space with a raised axle the hands are pinned to.
  fx.mesh({
    name: 'case', dur: DURATION, size: bodyR, pos: [0, 0, LIFT], geometry: CASE_BODY,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.5, emissive: calm ? 0.18 : 0.26, close, fallback: 'none',
  });
  fx.mesh({
    name: 'case', dur: DURATION, size: hubR, pos: [0, axleAway, LIFT], geometry: CASE_AXLE,
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.62, emissive: 0.34, close, fallback: 'none',
  });

  // 1. The intact dial: painted face, minute track and raised bezel in parallel planes on its front.
  fx.shape(clockDial, {
    name: 'dial', dur: DURATION, size: clockSize, pos: [0, LIFT, faceZ] as [number, number, number], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.08, close,
    p: { weight: p.weight, cloud: p.cloud },
  });
  fx.shape(clockBezel, {
    name: 'dial', dur: DURATION, size: clockSize * 1.3, pos: [0, LIFT, bezelZ] as [number, number, number], facing: 'upright',
    color: 'secondary', color2: 'accent', color3: 'core',
    glow: 0.12, close,
    p: { frame: 1.3, weight: p.weight, waves: nWaves },
  });

  // 2. The hour marks and hands in front of the dial, bent wherever a milky crest passes over them.
  fx.shape(clockMarks, {
    name: 'marks', dur: DURATION, size: clockSize * FRAME, pos: [0, LIFT, marksZ] as [number, number, number], facing: 'upright',
    color: 'secondary', color2: 'core', color3: 'accent',
    glow: 0.06, close,
    p: { frame: FRAME, reach: reachRatio, waves: nWaves, width: p.width, cloud: p.cloud, warp, weight: p.weight },
  });
  fx.shape(clockHands, {
    name: 'hands', dur: DURATION, size: clockSize * FRAME, pos: [0, LIFT, handsZ] as [number, number, number], facing: 'upright',
    color: 'core', color2: 'accent', color3: 'primary',
    glow: 0.06, close,
    p: {
      frame: FRAME, reach: reachRatio, waves: nWaves, width: p.width, cloud: p.cloud, warp,
      weight: p.weight, length: p.length, hour: hourAngle, minute: minuteAngle,
    },
  });

  // 3. The milky ripples: cloudy bands swelling from the hub, over the marks and past the dial rim.
  fx.shape(milkyRing, {
    name: 'ripples', dur: DURATION, size: ringSize, pos: [0, LIFT, rippleZ] as [number, number, number], facing: 'upright',
    color: 'primary', color2: 'core', color3: 'accent',
    glow: fx.look.solid > 0 ? 0.25 : 0.52, close,
    p: { ratio: ringScale, reach: reachRatio, waves: nWaves, width: p.width, cloud: p.cloud },
  });

  // 4. Milky droplets shed from the rim, fanning out in depth as they drift.
  fx.sprites({
    name: 'drops', sprite: 'mote', rate: p.droplets * fx.intensity * (calm ? 0.5 : 1), life: [0.6, 1.0],
    from: { shape: 'ring', r: R, at: [0, LIFT] },
    speed: [0.3 * k, 0.8 * k], gravity: 0.7, drag: 1.1,
    size: [0.035 * k, 0.08 * k], sizeOver: fall(0.3),
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.12, 0.4), glow: 0.75,
    depthOffset: (q) => faceZ + 0.10 + (q.r[3] - 0.5) * 0.42 * q.u,
    close: { size: keys([0, 1], [0.4, 0], [1, 0]) },
  });

  // 5. The spill on the floor beneath the clock, echoing each crest as it passes the rim.
  fx.shape(milkyPool, {
    name: 'pool', dur: DURATION, space: 'ground', size: R * 0.8, pos: [0, 0, 0.02] as [number, number, number],
    color: 'primary', color2: 'secondary', color3: 'core',
    glow: fx.look.solid > 0 ? 0.2 : 0.55, close,
    p: { waves: nWaves, width: p.width, cloud: p.cloud },
  });

  // 6. A soft drip as each wave leaves the hub and a faint shimmer while the milk moves.
  for (let i = 0; i < nWaves; i++) {
    fx.sound('drip', { at: DURATION * 0.21 * i, pitch: 0.92 + 0.12 * i, volume: 0.17 });
  }
  fx.sound('shimmer', { loop: true, volume: calm ? 0.18 : 0.24 });
}

export default defineEffect({
  id: 'ambient.milky-ripple-clock',
  title: 'Milky ripple clock face',
  category: 'ambient',
  use: 'Place over an upright clock face to send cloudy milky ripples outward across its hour marks and hands and past its rim.',
  find: {
    en: ['milky ripples distort clock face', 'cloudy ripples bend clock hands', 'white ripple over clock dial', 'milk ripple clock face', 'clock face bending under ripples'],
    zh: ['乳白波纹扭曲钟面', '奶白涟漪弯曲时钟指针', '时钟表盘上的乳白波纹', '云雾波纹扭曲刻度', '钟面在乳白涟漪下弯曲'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.02,
  extent: 2.45,
  extentMax: 3.65,
  center: [0, LIFT],
  kind: 'rings',
  objects: ['case', 'dial', 'marks', 'hands'],
  params: {
    radius: { default: 1.15, min: 0.85, max: 1.45, about: 'Radius of the clock dial in units.' },
    reach: { default: 1.0, min: 0.5, max: 1.6, about: 'How far the milky ripples travel past the dial rim in units.' },
    waves: { default: 2, min: 1, max: 3, about: 'Milky ripple crests launched in each loop.' },
    width: { default: 0.12, min: 0.06, max: 0.2, about: 'Thickness of each milky crest as a fraction of the dial radius.' },
    cloud: { default: 0.65, min: 0.15, max: 1.0, about: 'How cloudy and broken the milk looks along each crest.' },
    warp: { default: 0.13, min: 0, max: 0.24, about: 'How strongly the ripples bend the hour marks and hands; 0 leaves them straight.' },
    length: { default: 0.86, min: 0.55, max: 1.0, about: 'Length of the hands relative to the dial radius.' },
    weight: { default: 1.0, min: 0.7, max: 1.4, about: 'Thickness of the bezel, hour marks and hands.' },
    droplets: { default: 12, min: 0, max: 32, about: 'Milky droplets shed from the rim per second; 0 for none.' },
  },
  variants: {
    skim: {
      about: 'One thin pale wave glides out over the dial with only a few droplets.',
      colors: ['#cdeeff', '#5c9ac2', '#8fe3ff', '#ffffff'],
      params: { waves: 1, width: 0.06, cloud: 0.28, warp: 0.07, droplets: 6, reach: 1.15, weight: 0.92 },
    },
    curdle: {
      about: 'Thick cloudy milk in three heavy crests that bend the hands hard and shed many drops.',
      colors: ['#f7e8c9', '#8a5a36', '#ffd27a', '#fffdf2'],
      params: { waves: 3, width: 0.165, cloud: 0.95, warp: 0.19, droplets: 26, reach: 1.35, weight: 1.18 },
    },
    pocket: {
      about: 'A compact enamel pocket clock with shorter reach and fine hands for a small prop.',
      scale: 0.74,
      colors: ['#a9c2ff', '#2f3f8a', '#7ef1e6', '#f6f9ff'],
      params: { radius: 1.3, reach: 0.7, waves: 2, width: 0.075, cloud: 0.5, warp: 0.09, length: 0.7, weight: 0.85, droplets: 10 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
