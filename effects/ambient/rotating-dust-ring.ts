import { defineEffect, keys } from '../../core/index.ts';
import { dustOrbit, dustVeil } from '../../shapes/dust-orbit.ts';

const period = 4;
const tau = Math.PI * 2;

function spin(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, spread, count, grain, bloom, order, turns } = fx.p as Record<'radius' | 'spread' | 'count' | 'grain' | 'bloom' | 'order' | 'turns', number>;
  const k = Math.sqrt(fx.intensity);
  const frame = radius + spread * 1.45 + grain * 3;
  const flat = fx.look.solid > 0;
  const close = { size: keys([0, 1], [0.18, 1.025], [0.68, 0.14], [0.82, 0]) };
  const phase = (u: number) => tau * u;
  const turn = (u: number) => calm ? 0.035 * Math.sin(phase(u)) : phase(u) * Math.round(turns);
  const belt = { radius: radius / frame, spread: spread / frame, bloom, phase };
  const size = frame * k;

  fx.shape(dustVeil, {
    name: 'haze', dur: period, size, close,
    color: 'secondary', color2: 'primary', glow: 0.55, p: { ...belt, turn },
  });
  fx.shape(dustOrbit, {
    name: 'dust', dur: period, size, close,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.55,
    p: { ...belt, count: Math.round(count), grain: grain / frame, order, bloom: flat ? 0 : bloom,
      turn: (u) => turn(u) + (calm ? 0 : 0.12 * Math.sin(phase(u))) },
  });
  fx.shape(dustOrbit, {
    name: 'lights', dur: period, size, close,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.78,
    p: { ...belt, turn: (u) => turn(u) + 0.38, count: Math.round(count * 0.31), spread: spread * (0.82 + 0.32 * order) / frame,
      grain: (1.38 + order * 0.55) * grain / frame, order, bloom: flat ? 0 : bloom },
  });
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
}

export default defineEffect({
  id: 'ambient.rotating-dust-ring',
  title: 'Rotating dust ring glow',
  category: 'ambient',
  use: 'Centre this glowing orbit of dust on a magical focus or an active waypoint until it powers down.',
  find: {
    en: ['rotating dust ring glow', 'orbiting luminous dust', 'spinning particle halo', 'swirling powder ring'],
    zh: ['旋转尘埃光环', '发光粉尘环', '环绕粒子光晕'],
  },
  events: [],
  timing: 'loop', duration: period, release: 0.5,
  extent: 1.91, extentMax: 2.72,
  kind: 'orbit', objects: [], elemental: true,
  params: {
    radius: { default: 1.36, min: 0.95, max: 1.9, about: 'Distance from the centre to the dust belt in units.' },
    spread: { default: 0.26, min: 0.13, max: 0.4, about: 'How far the individual grains stray from the orbit.' },
    count: { default: 38, min: 20, max: 62, about: 'Number of grains along each lane of dust.' },
    grain: { default: 0.051, min: 0.032, max: 0.079, about: 'Radius of a grain and its accompanying light.' },
    bloom: { default: 0.78, min: 0.22, max: 1.16, about: 'Reach of the soft light spilling out of the powder.' },
    order: { default: 0.12, min: 0, max: 1, about: 'Arrange loose grains into evenly spaced rows of lights.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions per four-second cycle, rounded to the nearest turn.' },
  },
  variants: {
    festival: {
      about: 'Even rows of rose, amber and turquoise bulbs circle a festival decoration.',
      colors: ['#ff496f', '#23cfc1', '#ffc337', '#fff4bb'],
      params: { order: 1, grain: 0.064, spread: 0.23, count: 39, bloom: 0.5 }, speed: 0.7,
    },
    sandstorm: {
      about: 'A broad belt of fine ochre dust spins quickly around a desert shrine.',
      colors: ['#ffc478', '#b45224', '#ffe8ab'],
      params: { turns: 2, count: 60, grain: 0.038, spread: 0.4, bloom: 0.48 },
    },
    planetaryBands: {
      about: 'A narrow inner band of pale dust drifts against a wider copper belt around a planet.',
      colors: ['#e3ab78', '#96604b', '#c8bcac', '#efe0c5'], speed: 0.32, glow: 0.26,
      params: { radius: 1.76, spread: 0.14, grain: 0.032, count: 62, order: 0.12, bloom: 0.66 },
      parts: { lights: { size: 0.82 }, haze: { size: 0.83, colors: ['#9f8b7e', '#e1d0b6'] } },
    },
    iceHalo: {
      about: 'A small slow orbit of separated ice crystals marks a frozen target.',
      colors: ['#64dffa', '#5c6de6', '#e3fcff'], speed: 0.55,
      params: { count: 22, radius: 1.03, grain: 0.06, spread: 0.18 }, parts: { haze: { off: true } },
    },
    bridgingFilament: {
      about: 'A thin dust filament spans the dark gap between two separate planetary rings.',
      colors: ['#f0d2a6', '#a87455', '#d9cdbb', '#fff3dd'], speed: 0.28, glow: 0.28,
      params: { radius: 1.5, spread: 0.15, count: 62, grain: 0.032, order: 0.12, bloom: 0.6 },
      parts: {
        dust: { size: 0.66, colors: ['#f0d2a6', '#9c6b4f', '#d9cdbb'] },
        lights: { size: 1.12, colors: ['#f2e4c8', '#c9a06f', '#fff4e2'], brightness: 0.9 },
        haze: { size: 0.86, stretch: [0.055, 1.3], rotation: 0.38, colors: ['#b58a5e', '#e8cda1'], brightness: 0.85 },
      },
    },
  },
  build(fx) { spin(fx, false); },
  reduced(fx) { spin(fx, true); },
});
