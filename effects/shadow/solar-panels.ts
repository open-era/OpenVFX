import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { solarArray } from '../../shapes/solar-panels.ts';

type Controls = 'span' | 'rows' | 'tilt' | 'radius' | 'track' | 'depth' | 'roundness';
const duration = 3;

function draw(fx: Fx<Controls>, calm = false) {
  const { span, rows, tilt, radius, track, depth, roundness } = fx.p;
  const k = span * Math.sqrt(fx.intensity);
  const drift = fx.rand.range(-0.09, 0.09);
  const size = (u: number) => k * ease.outCubic(Math.min(1, u / 0.12))
    * ease.smooth(Math.max(0, Math.min(1, (0.97 - u) / 0.17)));
  const reach = 1.03 + radius;
  const common = {
    tilt, rows: Math.round(rows), radius, roundness,
    track: track + drift,
    sweep: (u: number) => calm ? 0 : reach * (2 * (u - 0.07) / 0.78 - 1),
  };
  // Upright solar array with solid stepped rack depth; shade rides just above the glass.
  for (const z of [-0.135, -0.1, -0.065, -0.03]) {
    fx.shape(solarArray, {
      name: 'rack', dur: duration, pos: [0, 0, z], facing: 'upright',
      size, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...common, layer: 0 },
    });
  }
  fx.shape(solarArray, {
    name: 'cells', dur: duration, pos: [0, 0, 0], facing: 'upright',
    size, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: 0, p: { ...common, layer: 1 },
  });
  fx.shape(solarArray, {
    name: 'shadow', dur: duration, pos: [0, 0, 0.02], facing: 'upright',
    size, color: fx.recoloured('shadow') ? 'secondary' : 'dark',
    color2: 'primary', color3: 'accent', glow: 0,
    p: { ...common, layer: 2, depth: calm ? (u) => depth * Math.sin(Math.PI * u) : depth },
  });
  fx.sound('whoosh', { at: 0.38, pitch: 0.56, volume: 0.34 });
  fx.sound('rise', { at: 1.83, pitch: 1.18, volume: 0.2 });
}

export default defineEffect({
  id: 'shadow.solar-panels',
  title: 'Shadow over solar panels',
  category: 'shadow',
  use: 'Place at the centre of a solar array to show why passing shade left too little power for an action.',
  find: {
    en: ['dark shadow dimming solar panels', 'sunlight blocked', 'photovoltaic cells', 'eclipse', 'solar farm power loss'],
    zh: ['太阳能板阴影', '光伏阵列变暗', '日食遮光'],
  },
  events: ['ui.error'],
  timing: 'once', duration, extent: 2.5, extentMax: 3.5,
  kind: 'shadow', objects: ['rack', 'cells'],
  params: {
    span: { default: 2.5, min: 1.6, max: 3.5, about: 'Half span of the array and the shade in world units.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of solar cell rows across the glass.' },
    tilt: { default: 0.22, min: -0.28, max: 0.32, about: 'Sideways lean of the panel frames.' },
    radius: { default: 0.71, min: 0.32, max: 1.15, about: 'Shadow radius relative to the panel span.' },
    track: { default: 0.04, min: -0.39, max: 0.39, about: 'Height of the path across the array.' },
    depth: { default: 0.83, min: 0.4, max: 1, about: 'How far the sunlight drops in the shade.' },
    roundness: { default: 0.6, min: 0, max: 1, about: 'Contour from rolling cloud edges at 0 to a circular eclipse at 1.' },
  },
  variants: {
    coolWhiteDim: {
      about: 'A cool white panel dims across its face and brightens again as the shade clears.',
      colors: { primary: '#e7f7ff', secondary: '#b0dafa', accent: '#d7efff', core: '#ffffff' },
      params: { tilt: 0, rows: 3, radius: 1.15, track: 0, depth: 0.68, roundness: 1 },
      parts: { rack: { off: true }, shadow: { colors: '#314762' } },
    },
    circularSweep: {
      about: 'A sharply circular shadow sweeps across a dense bank of solar panels during an eclipse.',
      params: { roundness: 1, radius: 0.47, tilt: 0, rows: 7, depth: 1 },
    },
    stormFront: {
      about: 'A low, broad cloud plunges the array into deep shade.',
      params: { roundness: 0, radius: 1.12, tilt: -0.23, depth: 0.98 }, speed: 0.78,
    },
    passingCloud: {
      about: 'A small cloud grazes the upper edge of a compact solar collector.',
      params: { track: 0.31, radius: 0.38, rows: 3, depth: 0.6, span: 1.9 }, speed: 1.4,
    },
    leafShade: {
      about: 'A tiny bank of fine solar cells dims under a small, ragged leaf-green shade drifting across the glass.',
      scale: 0.35, speed: 0.8,
      colors: { primary: '#e6f6ff', secondary: '#274b73', accent: '#a5d6ff', core: '#ffffff' },
      params: { rows: 7, radius: 0.9, roundness: 0.05, tilt: 0.24, track: 0.04, depth: 0.94 },
      parts: { shadow: { colors: '#448f34' } },
    },
  },
  build: (fx) => draw(fx),
  reduced: (fx) => draw(fx, true),
});
