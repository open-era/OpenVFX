import { defineEffect, ease, fade, keys, pulse } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { domeFog, domeGlass } from '../../shapes/tech-dome.ts';

/** One slow breath of the fog. 2 s is a whole number of frames at 12 and 15 drawings a second, so stepped styles loop exactly. */
const PERIOD = 2;
/** Seconds the dome takes to close up after stop(). */
const RELEASE = 0.9;
/** The quad is this much larger than the dome wall, so the glass line and its glow are never cut off by the quad's edge. */
const ROOM = 1.12;
/** Where rivulets start across the glass, as shares of the dome's half-width. */
const RUNS = [-0.62, 0.3, -0.2, 0.58, -0.4, 0.1, 0.72, -0.74] as const;
/** The three windows' centres: shares of the dome's half-width and half-height. */
const WINDOWS = [
  { x: -0.42, y: 0.42, r: 0.17 },
  { x: 0.38, y: 0.62, r: 0.13 },
  { x: 0.04, y: 0.2, r: 0.1 },
] as const;

export default defineEffect({
  id: 'tech.undersea-cities',
  title: 'Fogged dome wall',
  category: 'tech',
  kind: 'fog',
  objects: ['dome'],
  use: 'The inside of a glass dome, such as an undersea city or a greenhouse, is fogging. Play it on the dome and stop it when the air clears: water beads on the curve, runs in thin trails and clears small windows.',
  find: {
    en: ['fogged dome', 'glass dome', 'condensation', 'fogged glass', 'undersea city', 'greenhouse', 'water beads', 'misted window', 'dome wall'],
    zh: ['起雾的圆顶', '玻璃穹顶', '冷凝水', '水下城市', '雾气玻璃', '水珠'],
  },
  events: ['weather.fog', 'weather.rain'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 1,
  // The quad of a dome with a half-width of two units, which is 1.12 half-widths wide, centred on the dome's middle height.
  extent: 2.3,
  center: [0, 0.8],
  // The widest, tallest dome: 3 units of half-width at 1.2 as tall, with the quad's room round it.
  extentMax: 3.7,
  source: 'undersea-cities/fogged-dome-wall',
  params: {
    airWarmth: { default: 1, min: 0.2, max: 1.6, about: 'How warm and damp the inside air is: more haze on the glass and more water beading on it.' },
    wallCurve: { default: 0.8, min: 0.5, max: 1.2, about: 'How tall the dome is against its width: 0.5 a low flat roof, 1.2 a tall steep one.' },
    dropletSize: { default: 1, min: 0.6, max: 2, about: 'Size of the water beads on the glass.' },
    radius: { default: 2, min: 1.4, max: 3, about: 'Half the width of the dome, in units.' },
    droplets: { default: 14, min: 2, max: 30, about: 'Beads of water forming along the curve per second.' },
    rivulets: { default: 5, min: 0, max: 8, about: 'Thin trails of water that run down the glass; 0 for none. Rounded to a whole number.' },
    runLength: { default: 0.8, min: 0.4, max: 1, about: 'How far each trail runs down the glass, as a share of the dome height.' },
    windows: { default: 2, min: 0, max: 3, about: 'Clear windows through the haze; 0 for none. Rounded to a whole number.' },
    windowSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each clear window as a share of the usual size.' },
  },
  variants: {
    tropic: {
      about: 'A hot, wet dome: thick haze, many large beads and trails running the whole way down.',
      colors: ['#3fe0b0', '#1a9e84', '#b8fff0', '#5fd0ff'], params: { airWarmth: 1.55, droplets: 28, dropletSize: 1.5, rivulets: 8, runLength: 1, windows: 1 },
    },
    clearing: {
      about: 'The air is drying out: thin haze with three wide clear windows and a few beads.',
      params: { airWarmth: 0.3, windows: 3, windowSize: 1.5, droplets: 5, rivulets: 2 },
    },
    frost: {
      about: 'A frosted pane: pale blue crystals on the glass in place of beads, no running water.',
      colors: ['#bfe8ff', '#6fb8ff', '#ffffff', '#9fd0ff'], shapes: { mote: 'diamond' }, params: { airWarmth: 1.2, dropletSize: 0.8, droplets: 22, rivulets: 0 },
      parts: { rivulets: { off: true } },
    },
    bellFrost: {
      about: 'A tall narrow bell jar with pale frost crystals on its curved glass and icy trails creeping slowly down it.',
      colors: ['#d8f2ff', '#7cc4e8', '#ffffff', '#a9dcff'], shapes: { mote: 'diamond' },
      params: { radius: 1.4, wallCurve: 1.2, airWarmth: 1.2, droplets: 26, dropletSize: 0.65, rivulets: 8, runLength: 1, windows: 0 },
      parts: { rivulets: { speed: 0.4, opacity: 0.95, size: 1.4, colors: ['#45b4e8', '#c8f0ff'] } },
    },
    pod: {
      about: 'A small, steep escape pod: a narrow tall dome with few beads and one trail.',
      params: { radius: 1.4, wallCurve: 1.2, droplets: 6, rivulets: 1, windows: 1 }, colors: ['#ff9a3c', '#c24d12', '#ffe0a0', '#ffc65f'],
    },
    wide: {
      about: 'A broad, low arena dome with a dense field of small beads and long thin trails.',
      params: { radius: 3, wallCurve: 0.5, dropletSize: 0.7, droplets: 28, rivulets: 8, runLength: 1 },
    },
    pollen: {
      about: 'A dusty yellow pollen haze that gathers thick along the glass edges, with no clear windows and only fine specks resting on the dome.',
      colors: ['#ffe84a', '#d4a017', '#fff7c2', '#ffe94a'],
      params: { airWarmth: 1.6, windows: 0, rivulets: 0, droplets: 30, dropletSize: 0.6 },
    },
  },
  build(fx) {
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const R = fx.p.radius;
    const H = R * fx.p.wallCurve;
    const quadW = R * ROOM;
    // The quad is only as tall as the dome and its room: the floor line sits near its bottom, so none of it is wasted.
    const margin = 0.12 * H + 0.06;
    const quadH = H / 2 + margin;
    const placing = { radius: 1 / ROOM, height: H / quadH, base: -H / (2 * quadH) };
    const quadAt: readonly [number, number] = [0, H / 2];
    const warm = fx.p.airWarmth;
    // One slow breath per period: 0 at both ends, so every loop joins up.
    const breathe = pulse(1);
    // Where a share of the dome's half-width and half-height lies, in units.
    const at = (fx2: number, fy: number): readonly [number, number] => [fx2 * R, fy * H];
    const shut = (e: number): number => 1 - ease.in(Math.min(1, e / 0.82));
    const closeShut = { size: (e: number) => (shut(e) < 0.12 ? 0 : shut(e)) };

    // ---- the haze on the glass, with clear windows cut out of it. Its windows breathe a little with the fog.
    const count = Math.round(fx.p.windows);
    const win = (i: number, u: number): { r: number } => {
      const w = WINDOWS[i];
      return { r: w && i < count ? w.r * fx.p.windowSize * (1 + 0.12 * breathe(u)) : 0 };
    };
    fx.shape(domeFog, {
      name: 'fog', pos: quadAt, size: [quadW, quadH], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.6,
      alpha: soft ? (u) => 0.85 + 0.15 * breathe(u) : undefined,
      p: {
        ...placing, fog: 0.28 + 0.26 * warm, solid: flat ? 1 : 0,
        w1x: WINDOWS[0].x, w1y: WINDOWS[0].y, w1r: (u) => win(0, u).r,
        w2x: WINDOWS[1].x, w2y: WINDOWS[1].y, w2r: (u) => win(1, u).r,
        w3x: WINDOWS[2].x, w3y: WINDOWS[2].y, w3r: (u) => win(2, u).r,
      },
      close: closeShut,
    });

    // The rim of each clear window: a thin ring of bright water where the haze stops.
    for (let i = 0; i < count; i += 1) {
      const spec = WINDOWS[i] ?? WINDOWS[0];
      const rWorld = (u: number): number => spec.r * fx.p.windowSize * R * (1 + 0.12 * breathe(u));
      const room = 1.5;
      const centre = at(spec.x, spec.y);
      const width = (u: number): number => Math.max(0.05 * chunk, 0.03 * R) / (rWorld(u) * room);
      if (flat) {
        fx.shape(solidRing, {
          name: 'windows', pos: centre, size: (u) => rWorld(u) * room, color: 'core', color2: 'primary', glow: 0,
          p: { radius: 1 / room, width: (u) => width(u) * 1.2 }, close: closeShut,
        });
      } else {
        fx.shape(ring, {
          name: 'windows', pos: centre, size: (u) => rWorld(u) * room, color: 'core', color2: 'primary', glow: 0.8, alpha: 0.8,
          p: { radius: 1 / room, width: width, bloom: 0.8 }, close: closeShut,
        });
      }
    }

    // ---- the glass itself: the curved wall, its floor line and a shine.
    fx.shape(domeGlass, {
      name: 'dome', pos: quadAt, size: [quadW, quadH], color: 'accent', color2: 'core', glow: 0.8,
      p: { ...placing, width: Math.max(0.07, 0.035 * R) * Math.sqrt(chunk), shine: 1 },
      close: { size: closeShut.size, p: { width: closeShut.size } },
    });

    // ---- beads of water forming along the curve. They swell, hang a moment and slide a little way down the glass.
    const segments = 10;
    const rate = (fx.p.droplets * (0.5 + 0.5 * warm) * fx.intensity) / segments;
    const rim = (deg: number): readonly [number, number] => [0.9 * R * Math.cos((deg * Math.PI) / 180), 0.9 * H * Math.sin((deg * Math.PI) / 180)];
    for (let k = 0; k < segments; k += 1) {
      const a0 = 10 + k * 16;
      fx.sprites({
        name: 'droplets', sprite: 'mote', rate, life: [0.9, PERIOD], from: { shape: 'line', from: rim(a0), to: rim(a0 + 16) }, speed: 0, gravity: 0.3, drag: 0.6,
        size: [0.05 * fx.p.dropletSize, 0.09 * fx.p.dropletSize], sizeOver: keys([0, 0], [0.2, 1], [0.8, 0.9], [1, 0]),
        alphaOver: soft ? fade(0.1, 0.3) : undefined, color: ['core', 'primary', 'core'], glow: 0.9, close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    // ---- thin trails: a bead gathers, runs down the glass faster and faster, and the trail behind it closes up.
    const trails = Math.round(fx.p.rivulets);
    for (let i = 0; i < trails; i += 1) {
      const xf = RUNS[i % RUNS.length] ?? 0;
      const x0 = xf * R;
      const y0 = 0.85 * H * Math.sqrt(1 - xf * xf);
      const len = Math.min(fx.p.runLength * H * 0.9, y0 - 0.05);
      const phase = (i * 0.37) % 1;
      const v = (u: number): number => (u + phase) % 1;
      fx.ribbon({
        name: 'rivulets', color: ['primary', 'core'], glow: 0.7, alpha: soft ? 0.85 : undefined,
        path: (s) => [x0 + 0.07 * R * Math.sin(s * 5 + i * 2.1), y0 - len * s],
        head: (u) => Math.min(1, v(u) / 0.62) ** 1.6, tail: (u) => Math.max(0, Math.min(1, (v(u) - 0.25) / 0.75)) ** 1.3,
        width: Math.max(0.05, 0.028 * R * chunk * Math.sqrt(chunk)), segments: 20, close: { size: keys([0, 1], [0.4, 0]), alpha: keys([0, 1], [0.4, 0]) },
      });
    }

    fx.light({ name: 'dome', pos: [0, 0.4 * H], color: 'primary', intensity: (u) => 0.35 + 0.15 * breathe(u), radius: 2.5 * R });

    fx.sound('rain', { loop: true, volume: 0.18 });
  },
});
