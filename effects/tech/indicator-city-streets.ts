import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  indicatorLights,
  indicatorPanel,
  streetGrid,
  streetLamps,
  trafficFlow,
} from '../../shapes/tech-indicator-city-streets.ts';

type Params = 'lights' | 'spacing' | 'rows' | 'roadWidth' | 'lampSize' | 'traffic' | 'trafficSpeed' | 'grow';

/** Whole play, seconds. Exact whole drawings in toon (51 at 15 fps) and pixel (40.8, stopped at 3.4 s). */
const DUR = 3.4;
/** Share window over which the whole map shrinks to a point and goes out. */
const EXIT_START = 2.86;
const EXIT_END = 3.24;

/** Clean shrink-to-nothing exit over the end of the play, so flat themes leave no ghost or checker. */
function exitScale(u: number): number {
  const k = clamp01((u * DUR - EXIT_START) / (EXIT_END - EXIT_START));
  return 1 - ease.inCubic(k);
}

/** One builder for the full-motion and reduced-motion versions: `calm` wakes the map at once and stills the traffic. */
function make(fx: Fx<Params>, calm: boolean): void {
  const lights = Math.max(3, Math.min(7, Math.round(fx.p.lights)));
  const rows = Math.max(1, Math.min(4, Math.round(fx.p.rows)));
  const spacing = fx.p.spacing;
  const road = fx.p.roadWidth;
  const strength = Math.max(0.25, Math.min(3, fx.intensity));
  const lamp = fx.p.lampSize * (0.85 + 0.15 * strength);
  const traffic = fx.p.traffic * (0.7 + 0.3 * strength);
  const growth = fx.p.grow;
  const seed = fx.rand.next();

  // Half-size of a square quad that holds the whole drawing with room for lamp glows and the panel.
  const compact = lamp * 2.5 + 0.02;
  const padX = lamp * 2.4 + 0.08;
  const panelHalf = (lights - 1) * 0.5 * compact + padX;
  const halfX = (lights - 1) * 0.5 * spacing;
  const halfY = rows * spacing;
  const margin = lamp * 2.6 + road * 0.5 + 0.09;
  const E = Math.max(halfX, halfY, panelHalf) + margin;

  const layout = {
    lights, spacing, rows, road, lamp, traffic, tfspeed: fx.p.trafficSpeed, grow: growth, seed, calm: calm ? 1 : 0,
  };
  const size = (u: number): number => E * exitScale(u);

  // The indicator housing rests on the floor; streets, traffic, indicators and lamps layer just above it.
  fx.shape(indicatorPanel, {
    name: 'panel', space: 'ground', pos: (u) => [0, 0, 0.01 * exitScale(u)], dur: DUR, size, color: 'secondary', color2: 'accent', color3: 'primary', p: layout, glow: 0.25,
  });
  fx.shape(indicatorLights, {
    name: 'indicators', space: 'ground', pos: (u) => [0, 0, 0.08 * exitScale(u)], dur: DUR, size, color: 'primary', color2: 'secondary', color3: 'core', p: layout, glow: 0.6,
  });
  fx.shape(streetGrid, {
    name: 'streets', space: 'ground', pos: (u) => [0, 0, 0.03 * exitScale(u)], dur: DUR, size, color: 'primary', color2: 'accent', color3: 'secondary', p: layout, glow: 0.5,
  });
  fx.shape(streetLamps, {
    name: 'lamps', space: 'ground', pos: (u) => [0, 0, 0.12 * exitScale(u)], dur: DUR, size, color: 'core', color2: 'primary', color3: 'accent', p: layout, glow: 0.7,
  });
  fx.shape(trafficFlow, {
    name: 'traffic', space: 'ground', pos: (u) => [0, 0, 0.06 * exitScale(u)], dur: DUR, size, color: 'core', color2: 'accent', p: layout, glow: 0.7,
  });

  // A soft pool of light for hosts that have lighting, coming up with the streets and going out at the end.
  fx.light({
    name: 'lamps',
    space: 'ground',
    color: 'primary',
    radius: Math.max(1.4, E * 0.9),
    intensity: (u) => {
      const lit = clamp01((u * DUR - 1.05) / 0.55) * exitScale(u);
      return 1.1 * lit * (0.8 + 0.2 * strength);
    },
  });

  fx.sound('click', { at: calm ? 0.06 : 0.18, volume: 0.7 });
  fx.sound('rise', { at: calm ? 0.2 : 0.84, volume: 0.75 });
}

export default defineEffect({
  id: 'tech.indicator-city-streets',
  title: 'Indicator lights to city streets',
  category: 'tech',
  use: 'Play on a control panel or device display when status lights wake up and unfold into a glowing city street map.',
  find: {
    en: ['indicator lights become city streets', 'status lights city map', 'leds grow into streets', 'city street network from dots'],
    zh: ['指示灯变成城市街道', '指示灯 城市路网', '状态灯 街道', '城市街道生长'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DUR,
  extent: 1.64,
  extentMax: 3.76,
  kind: 'trace',
  objects: ['panel'],
  params: {
    lights: { default: 5, min: 3, max: 7, about: 'Number of indicator lights, and the avenue columns they turn into.' },
    spacing: { default: 0.62, min: 0.46, max: 0.78, about: 'Spacing between parallel streets in the finished map.' },
    rows: { default: 2, min: 1, max: 4, about: 'Cross streets on each side of the main avenue.' },
    roadWidth: { default: 0.1, min: 0.055, max: 0.16, about: 'Width of the streets.' },
    lampSize: { default: 0.1, min: 0.06, max: 0.18, about: 'Size of the indicator lights and of the street lamps.' },
    traffic: { default: 1, min: 0.35, max: 2.4, about: 'Density of the traffic light streaks along the streets.' },
    trafficSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the traffic streams along the streets.' },
    grow: { default: 1, min: 0.8, max: 1.5, about: 'How fast the streets extend out from the indicator lights.' },
  },
  variants: {
    mini: {
      about: 'A small compact map with three lights, big lamps and sparse traffic.',
      params: { lights: 3, spacing: 0.5, rows: 1, roadWidth: 0.13, lampSize: 0.16, traffic: 0.5, grow: 1.2 },
      scale: 0.85,
    },
    rushHour: {
      about: 'A dense seven-avenue grid packed with fast amber traffic.',
      params: { lights: 7, spacing: 0.6, rows: 3, roadWidth: 0.14, lampSize: 0.09, traffic: 2.3, trafficSpeed: 1.8, grow: 0.9 },
      colors: ['#ffb347', '#d8483e', '#ffe0a3'],
    },
    blueprint: {
      about: 'A cool cyan-and-white street plan showing only the line work and indicator lights, with no panel, lamps or traffic.',
      params: { roadWidth: 0.07, lampSize: 0.12, grow: 1.3 },
      colors: ['#7fe9ff', '#1d6fa8', '#eafcff'],
      parts: { panel: { off: true }, lamps: { off: true }, traffic: { off: true } },
      speed: 1.15,
    },
    slowScan: {
      about: 'A wide slow green map whose streets reveal steadily with still lamps and no traffic.',
      params: { spacing: 0.7, rows: 3, lampSize: 0.13, trafficSpeed: 0.5, grow: 0.82 },
      colors: ['#8bff9c', '#1f7a5c', '#e8ffe9'],
      parts: { traffic: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
