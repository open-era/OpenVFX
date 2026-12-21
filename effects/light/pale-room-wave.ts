import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { chamberRipple, dimChamber } from '../../shapes/pale-room-wave.ts';

type Controls = 'radius' | 'breadth' | 'depth' | 'rise' | 'pace' | 'dust' | 'tiles' | 'lag';

function illuminate(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const size = p.radius * Math.sqrt(fx.intensity);
  const front = (u: number) => calm ? 0.42 + 0.22 * u : 0.045 + 0.98 * (1 - (1 - u) ** p.pace);
  const open = keys([0, 0], [0.18, 1], [0.84, 1], [1, 0]);
  const illumination = (u: number) => front(Math.min(1, Math.max(0, (1.67 * u - 0.07) / 1.31)));
  fx.shape(dimChamber, {
    name: 'room', size, dur: 1.67, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      opening: open, front: illumination, tiles: p.tiles, depth: p.depth, rise: p.rise,
      tint: fx.recoloured('room') ? 1 : 0,
    },
  });
  const weight = keys([0, 0], [0.13, 1], [0.53, 0.93], [0.82, 0.52], [1, 0]);
  const geometry = { front, weight, depth: p.depth, rise: p.rise };
  fx.shape(chamberRipple, {
    name: 'crest', size, at: 0.07, dur: 1.31, color: 'primary', color2: 'core', color3: 'secondary',
    glow: 0.72, p: { ...geometry, breadth: p.breadth },
  });
  fx.shape(chamberRipple, {
    name: 'echo', size, at: 0.07 + p.lag, dur: 1.42 - p.lag, color: 'accent', color2: 'primary', color3: 'secondary',
    glow: 0.58, p: { ...geometry, breadth: p.breadth * 0.5 },
  });
  fx.sprites({
    name: 'dust', sprite: 'mote', at: 0.12, count: p.dust * fx.intensity, emit: 0.57,
    from: { shape: 'box', w: 0.88 * size, h: 0.4 * size, at: [0, 0.1 * size] },
    speed: [0.03, 0.25], gravity: -0.44, drag: 2, life: [0.46, 0.96],
    color: ['core', 'primary', 'accent'], size: [0.013 * size, 0.028 * size],
    sizeOver: keys([0, 0], [0.24, 1], [0.57, 0.68], [1, 0]), glow: 0.8,
  });
  fx.sound('sweep', { volume: 0.38, pitch: 0.84 });
}

export default defineEffect({
  id: 'light.pale-room-wave',
  title: 'Pale light wave',
  category: 'light',
  kind: 'rings',
  objects: ['room'],
  use: 'Play at the centre of a darkened room when a spell sends a pale wave of light over the floor and up the walls.',
  find: {
    en: ['darkened room pale light wave', 'spreading pale light wave', 'light ripple across floor', 'illuminate chamber', 'reveal pulse'],
    zh: ['暗室光波', '苍白光波扩散', '地板光环', '照亮房间', '探测脉冲'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: 1.8,
  extent: 3.6,
  extentMax: 5,
  elemental: true,
  params: {
    radius: { default: 3.6, min: 2.2, max: 5, about: 'Half the width of the chamber in units.' },
    breadth: { default: 0.072, min: 0.038, max: 0.12, about: 'Thickness of the leading wave as a share of the room radius.' },
    depth: { default: 0.46, min: 0.32, max: 0.6, about: 'Foreshortening of the wave on the floor.' },
    rise: { default: 1, min: 0, max: 1, about: 'How far light climbs the walls, with 0 for a flat ripple.' },
    pace: { default: 1.45, min: 0.85, max: 2.3, about: 'How quickly light leaves the centre before slowing at the walls.' },
    dust: { default: 25, min: 0, max: 60, about: 'Number of dust motes caught in the light, or 0 for none.' },
    tiles: { default: 5, min: 3, max: 9, about: 'Number of floor tiles across half the room at the centre.' },
    lag: { default: 0.19, min: 0.12, max: 0.31, about: 'Seconds between the first wave and its echo.' },
  },
  variants: {
    spreading: {
      about: 'A pale blue wave spreads over an existing floor without drawing the chamber.',
      colors: ['#b1ddff', '#7798d7', '#d6d9ff', '#fffffe'], parts: { room: { off: true } },
      params: { rise: 0, radius: 4.6, lag: 0.28, depth: 0.42, breadth: 0.095 },
    },
    candlelight: {
      about: 'A slow golden wave lights a dusty shrine.',
      colors: ['#ffce86', '#ab6542', '#ff9962', '#fff9dc'], speed: 0.73,
      params: { breadth: 0.11, dust: 56, tiles: 3.5 },
    },
    sonar: {
      about: 'A narrow green pulse scans the floor of a small chamber.',
      colors: ['#5bffd3', '#217889', '#a4ff84', '#defff2'], speed: 1.45,
      params: { depth: 0.36, dust: 0, radius: 2.5, breadth: 0.04, tiles: 8 },
    },
    sensorSweep: {
      about: 'A broad green pulse spreads from the centre of a sensor face with a softer trailing rim.',
      colors: ['#30ff65', '#078543', '#0ade4d', '#baffb9'],
      speed: 1.25,
      stretch: [0.86, 1.78],
      parts: { room: { off: true }, dust: { off: true }, echo: { glow: 0.7 } },
      params: { rise: 0, dust: 0, radius: 3, breadth: 0.12, depth: 0.46, pace: 0.9, lag: 0.23 },
    },
    innerPulse: {
      about: 'A soft pale white pulse expands gently from the centre without the chamber or dust.',
      colors: ['#f2f6ff', '#c9d4e8', '#e2ebff', '#ffffff'],
      speed: 0.85,
      glow: 1.15,
      stretch: [0.8, 1.35],
      parts: {
        room: { off: true },
        dust: { off: true },
        echo: {},
      },
      params: { rise: 0, dust: 0, radius: 2.3, breadth: 0.12, depth: 0.48, pace: 0.9, lag: 0.12 },
    },
    dustHaze: {
      about: 'A bright amber ring expands through a thick haze of glowing dust motes.',
      colors: ['#ffd685', '#9e6f3d', '#e8b36d', '#fff7e0'],
      speed: 0.82,
      glow: 1.2,
      parts: {
        room: { off: true },
        crest: { glow: 1.35 },
        echo: {},
        dust: { density: 2.6, glow: 0.85 },
      },
      params: { rise: 0, radius: 3.6, breadth: 0.085, depth: 0.46, dust: 60, lag: 0.24, pace: 1.25 },
    },
    faintRings: {
      about: 'Two faint pale gold light rings spread gently outward without the chamber or dust.',
      colors: ['#fff0cc', '#b8ab8e', '#efe0b8', '#fffdf2'],
      speed: 0.84,
      intensity: 0.65,
      glow: 0.5,
      parts: {
        room: { off: true },
        dust: { off: true },
        crest: {},
        echo: {},
      },
      params: { rise: 0, dust: 0, radius: 4.8, breadth: 0.042, depth: 0.48, lag: 0.3, pace: 1.15 },
    },
    bellPulse: {
      about: 'A radiant golden light pulse and resonant harmonic echo ring expand outward as if from a struck temple bell.',
      colors: ['#ffdf6e', '#b56e1e', '#fff0b3', '#ffffff'],
      speed: 1.05,
      glow: 1.35,
      stretch: [0.95, 1.85],
      parts: {
        room: { off: true },
        dust: { off: true },
        crest: { glow: 1.45 },
        echo: { glow: 1.25 },
      },
      params: { rise: 0, radius: 3.6, breadth: 0.068, depth: 0.38, pace: 0.88, dust: 0, lag: 0.25 },
    },
    gridRipple: {
      about: 'A cyan ring and a fainter echo spread across a luminous blue grid.',
      colors: ['#40cbff', '#08132b', '#141639', '#efffff'],
      speed: 0.9,
      glow: 0.55,
      stretch: [1, 1.35],
      parts: { echo: {} },
      params: { rise: 0, tiles: 9, depth: 0.32, radius: 4.2, dust: 0, breadth: 0.052, pace: 0.85, lag: 0.24 },
    },
    risingShimmer: {
      about: 'A faint pale shimmer rises slowly up the walls of a dim room with drifting motes.',
      colors: ['#d8e6ff', '#6c7c99', '#c2d4f0', '#f5f9ff'],
      speed: 0.56,
      intensity: 0.65,
      glow: 0.52,
      parts: {
        room: {},
        crest: { glow: 0.5 },
        echo: { glow: 0.45 },
        dust: { glow: 0.9, density: 1.5 },
      },
      params: { rise: 1, pace: 0.85, breadth: 0.11, dust: 60, lag: 0.28, radius: 3.6, depth: 0.46, tiles: 5 },
    },
    snowfieldHush: {
      about: 'A pale wave spreads low across the snowfield as flecks of powder fade behind it.',
      colors: ['#e1f6ff', '#769acb', '#b9daf6', '#ffffff'],
      speed: 0.68,
      glow: 0.62,
      parts: {
        room: { off: true },
        crest: { glow: 0.35 },
        echo: { off: true },
        dust: { density: 3.6, glow: 0.45 },
      },
      params: { rise: 0, radius: 4.3, depth: 0.34, breadth: 0.12, pace: 1.24, dust: 60 },
    },
    firelitRoom: {
      about: 'A warm firelit room spreads outward across a wide glass pane as if firelight were widening over a windshield.',
      colors: ['#ff8a20', '#a02810', '#ffc04a', '#fff6cc'],
      speed: 0.9,
      intensity: 1.1,
      glow: 1.2,
      brightness: 1.04,
      stretch: [1.45, 0.8],
      parts: {
        crest: { glow: 1.25 },
        echo: { glow: 0.95 },
        dust: { density: 1.4, glow: 0.85 },
      },
      params: { radius: 4.5, breadth: 0.085, depth: 0.48, rise: 0.6, pace: 1.1, dust: 24, tiles: 5, lag: 0.24 },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
