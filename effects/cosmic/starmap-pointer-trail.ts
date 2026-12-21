import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Closing, Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { starmapChart, starmapNeedle } from '../../shapes/starmap-pointer-trail.ts';

type Params = 'radius' | 'arc' | 'width' | 'stars' | 'turns' | 'motes' | 'lift' | 'hub';

// Three seconds per cycle: a whole number of drawings at both 15 fps (45) and 12 fps (36), and long enough for
// the trail to read as a luminous arc behind the pointer.
const PERIOD = 3;
const RELEASE = 0.6;

function build(fx: Fx<Params>) {
  const { radius, arc, width, stars, turns, motes, lift, hub } = fx.p;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const flat = fx.look.solid > 0;

  const start = fx.rand.range(0, TAU);
  const chartBase = fx.rand.range(0, TAU);
  const laps = Math.max(1, Math.round(turns));
  // Counter-turning chart and pointer: both complete whole turns per cycle so the loop closes exactly.
  const chartRot = (u: number): number => (calm ? chartBase : chartBase + TAU * u);
  const pointerAngle = (u: number): number => (calm ? start + 0.22 * Math.sin(TAU * u) : start - TAU * laps * u);

  // Closing: flat themes shrink and thin shut, soft themes fade, so nothing is left behind on any backdrop.
  const shrinkShape = keys([0, 1], [0.62, 1], [1, 0]);
  const shapeClose: Closing = flat ? { size: shrinkShape } : { size: (e) => 1 - 0.06 * e, alpha: (e) => 1 - e };
  const ribbonClose: Closing = {
    size: keys([0, 1], [0.6, 1], [1, 0]),
    alpha: keys([0, 1], [0.5, 1], [0.9, 0], [1, 0]),
  };
  const meshClose: Closing = flat ? { size: shrinkShape } : { alpha: (e) => 1 - e };

  const chartR = R * 0.82;
  const chartSize = chartR / 0.94;
  const orbit = 0.74 * chartSize;

  // ---- The star chart on the floor: a rotating disc of rings, ticks, constellation lines and twinkling stars.
  fx.shape(starmapChart, {
    name: 'chart', space: 'ground', dur: PERIOD, size: chartSize,
    rot: chartRot, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.28,
    p: { rim: 0.90, weight: 1, stars: Math.max(3, Math.round(stars)), ticks: 24 },
    close: shapeClose,
  });

  // ---- The hub: a glowing boss on the floor, a short finial rising in 3D and a soft pool of light.
  const boss = hub * k * 0.62;
  fx.shape(disc, {
    name: 'hub', space: 'ground', dur: PERIOD, size: boss,
    color: 'primary', color2: 'core', glow: 0.5, p: { radius: 0.72, hole: -0.1, bloom: 0.35 },
    close: shapeClose,
  });
  fx.mesh({
    name: 'hub', geometry: 'dome', dur: PERIOD, pos: [0, 0, 0], size: hub * k * 0.42,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.4,
    close: meshClose, fallback: 'none',
  });
  fx.light({
    name: 'hub', pos: [0, 0.1], color: 'primary', intensity: 0.55, radius: R * 2.2,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- The rotating pointer on the chart: a counterweighted needle with a compass star at its tip.
  fx.shape(starmapNeedle, {
    name: 'pointer', space: 'ground', dur: PERIOD, size: chartSize, rot: pointerAngle,
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.45,
    p: { reach: 0.74, weight: 1.15, star: 0.095, counter: 1 },
    close: shapeClose,
  });

  // ---- The luminous arc trailing behind the tip, sweeping the chart's orbit ring.
  const arcPath = (s: number, u: number): [number, number] => {
    const a = pointerAngle(u) + arc * (1 - s);
    return [orbit * Math.cos(a), orbit * Math.sin(a)];
  };
  const bandW = width * k;
  const tailTaper = (s: number): number => Math.pow(Math.max(0, s), 0.72) * (1 - 0.45 * Math.pow(Math.max(0, s), 12));
  fx.ribbon({
    name: 'arc', space: 'ground', dur: PERIOD, path: arcPath, segments: 40,
    width: bandW, taper: tailTaper, color: ['secondary', 'secondary', 'primary'], glow: 0.72,
    close: ribbonClose,
  });
  fx.ribbon({
    name: 'arc', space: 'ground', dur: PERIOD, path: arcPath, segments: 40,
    width: bandW * 0.36, taper: (s) => Math.pow(Math.max(0, s), 1.35) * (1 - 0.55 * Math.pow(Math.max(0, s), 10)),
    color: ['primary', 'accent', 'core'], glow: 0.95,
    close: ribbonClose,
  });

  // ---- Starlight motes lifting off the chart into the air: spread in 3D above the floor, projected onto a disc
  // in flat hosts; buoyancy uses negative gravity so the game's gravity option reaches it.
  fx.sprites({
    name: 'starMotes', sprite: 'mote', rate: motes * fx.intensity, life: [0.75, 1.5],
    from: { shape: 'disc', r: chartR * 0.68 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.06, 0], r: chartR * 0.68 }, tilt: 0.22, dragZ: 0.8, flowZ: 0.1 * k },
    speed: [0.03 * k, 0.22 * k], drag: 0.75, gravity: -lift * k,
    size: [0.034, 0.07], sizeOver: keys([0, 1], [0.16, 1], [0.62, 0.82], [1, 0]),
    alphaOver: fade(0.14, 0.45),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.34, 0], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, pitch: 1.05, volume: 0.22 });
}

export default defineEffect({
  id: 'cosmic.starmap-pointer-trail',
  title: 'Starmap pointer trail',
  category: 'cosmic',
  use: 'Place centred on a star chart on the floor while a target is surveyed, as a celestially poised pointer sweeps the map and leaves a fading luminous arc.',
  find: {
    en: ['rotating starmap pointer light trail', 'star chart pointer arc', 'astrolabe needle sweeping stars', 'celestial map pointer trail', 'compass pointer over constellation'],
    zh: ['旋转星图指针光迹', '星盘指针光弧', '天文星图指针扫过', '星图指针拖尾', '罗盘指针划过星图'],
  },
  events: ['ui.target'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0,
  extent: 1.95, extentMax: 2.4,
  kind: 'trail', objects: ['chart'],
  params: {
    radius: { default: 1.9, min: 1.4, max: 2.4, about: 'Outer radius of the astrolabe rim and its star chart in units.' },
    arc: { default: 1.5, min: 0.5, max: 2.5, about: 'Angular length of the luminous trail behind the pointer in radians.' },
    width: { default: 0.20, min: 0.10, max: 0.30, about: 'Width of the glowing arc band in units.' },
    stars: { default: 14, min: 7, max: 22, about: 'Number of constellation stars on the chart; rounded to a whole number.' },
    turns: { default: 1, min: 1, max: 2, about: 'Whole revolutions the pointer makes during one cycle.' },
    motes: { default: 44, min: 14, max: 110, about: 'Starlight motes drifting up off the chart per second.' },
    lift: { default: 0.30, min: 0.14, max: 0.60, about: 'Upward buoyancy of the starlight motes in units per second squared.' },
    hub: { default: 0.42, min: 0.22, max: 0.72, about: 'Size of the central pivot boss and its finial.' },
  },
  variants: {
    nightAtlas: {
      about: 'A deep blue sky chart with a long bright arc and dense stars for a calm night map.',
      colors: ['#63d2ff', '#1e2f80', '#ffd76a', '#f4fbff'],
      params: { stars: 20, arc: 2.0, width: 0.15, motes: 60, lift: 0.36 },
    },
    brassAstrolabe: {
      about: 'A warm brass astrolabe with a broad glowing arc, tall finial and slower sweep.',
      speed: 0.85, colors: ['#ffb347', '#7a3e1d', '#ffe9a8', '#fff6dd'],
      params: { radius: 2.05, arc: 1.1, width: 0.23, stars: 11, hub: 0.62, motes: 30 },
    },
    quickCompass: {
      about: 'A compact fast-sweeping compass pointer with a short bright arc for a quick scan.',
      scale: 0.74, speed: 1.35, colors: ['#ff7ad9', '#5b2a9e', '#7cf7ff', '#fff5ff'],
      params: { arc: 0.8, width: 0.20, stars: 18, turns: 2, motes: 34 },
    },
    barePointer: {
      about: 'Only the pointer, its arc and the drifting starlight over a bare floor, with the chart hidden.',
      parts: { chart: { off: true } },
      params: { arc: 1.8, width: 0.20, lift: 0.5 },
    },
  },
  build, reduced: build,
});
