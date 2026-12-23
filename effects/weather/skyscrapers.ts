import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { glassFacade, glassFrame, glassGlints } from '../../shapes/weather-glasstower.ts';

/** Seconds the whole play takes: the tower goes up floor by floor, the sun sweeps down it, the tower comes down. */
const DURATION = 3.6;
const RISE_TO = 0.18;
const SWEEP_FROM = 0.22;
const GONE_FROM = 0.87;
const GONE_TO = 0.975;

/** A share of the way from `a` to `b`, held at 0 before and at 1 after. */
const between = (a: number, b: number) => (u: number): number => clamp01((u - a) / (b - a));

export default defineEffect({
  id: 'weather.skyscrapers',
  title: 'Sunrise band sweep',
  category: 'weather',
  kind: 'sweep',
  objects: ['facade', 'frame'],
  use: 'A glass tower at dawn: a band of low sun rolls down its face floor by floor, each panel flaring white before it settles back to sky blue. Place it on a tower or a city backdrop.',
  find: {
    en: ['skyscraper', 'glass tower', 'sunrise', 'sun glare', 'glass facade', 'curtain wall', 'sun band', 'office tower', 'city dawn', 'reflection sweep'],
    zh: ['摩天大楼', '玻璃幕墙', '日出', '阳光扫过', '写字楼', '反光', '城市清晨'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.4,
  params: {
    floors: { default: 10, min: 6, max: 16, about: 'How many floors the tower has. Rounded to a whole number.' },
    cols: { default: 5, min: 3, max: 8, about: 'How many panels wide each floor is. Rounded to a whole number.' },
    bandWidth: { default: 2.5, min: 1, max: 6, about: 'How many floors are lit at once: a thin line of sun at 1, a broad blaze at 6.' },
    pace: { default: 1, min: 0.6, max: 1.8, about: 'How fast the band rolls down the tower; at 0.6 it takes most of the play, at 1.8 under a second.' },
    tilt: { default: 0.6, min: 0, max: 1.5, about: 'How far the sunward side leads the rest of each floor: 0 lights a floor all at once.' },
    flare: { default: 1, min: 0.4, max: 1.6, about: 'How white the panels flare: low keeps them sky blue, high burns them out.' },
    sheen: { default: 1, min: 0, max: 1.5, about: 'How much sky and cloud shows in the glass at rest; 0 for plain deep glass.' },
    glints: { default: 1, min: 0, max: 1.6, about: 'Size of the cross-shaped glints on the flaring panels; 0 for none.' },
    flecks: { default: 14, min: 0, max: 40, about: 'Flecks of light drifting off the sunward edge as the band passes; 0 for none.' },
    span: { default: 0.85, min: 0.5, max: 1.4, about: 'Half the width of the tower, in units.' },
    height: { default: 2, min: 1.4, max: 3, about: 'Half the height of the tower, in units.' },
  },
  variants: {
    dusk: {
      about: 'A red evening sun on a violet tower, with warm panels and pink floor slabs.',
      colors: ['#ff9a4a', '#3a2a6b', '#ff4f7a', '#fff2d0'],
    },
    slender: {
      about: 'A tall narrow tower, sixteen floors and three panels wide, with a thin line of sun.',
      params: { span: 0.5, height: 3, floors: 16, cols: 3, bandWidth: 1.5 },
    },
    block: {
      about: 'A wide low office block whose whole floors flash at once.',
      params: { span: 1.4, height: 1.4, floors: 7, cols: 8, tilt: 0, bandWidth: 1.5 },
    },
    blazing: {
      about: 'A fierce sun that burns the panels out, with a broad band, big glints and a spray of flecks.',
      params: { flare: 1.6, bandWidth: 5, glints: 1.6, flecks: 36, sheen: 0.4 },
    },
    scan: {
      about: 'A quick thin scan line of light that crosses the tower in a moment.',
      params: { pace: 1.8, bandWidth: 1, glints: 0.6, flecks: 4 },
    },
    solarTint: {
      about: 'A band of sunlight tints the pale glass panes smoky blue as it crosses the window grid.',
      colors: ['#355376', '#b5e4f1', '#ffe3a1', '#183655'],
      speed: 0.75,
      params: { floors: 6, cols: 4, height: 1.8, span: 1.4, bandWidth: 2.8, tilt: 1.4, pace: 0.75, flare: 1, sheen: 0.7, glints: 0.22, flecks: 3 },
      parts: { sun: { size: 1.4 }, glow: { off: true }, light: { off: true } },
    },
    harbourSweep: {
      about: 'A thin teal band sweeps down with a line of gold harbour lights and a brighter beacon at one end.',
      colors: ['#087885', '#010916', '#ffbf57', '#fff1bc'],
      speed: 0.85,
      params: { span: 1.4, height: 1.4, floors: 16, cols: 8, bandWidth: 1.1, pace: 0.8, tilt: 0, sheen: 0, flare: 0.4, glints: 1.6, flecks: 0 },
      parts: { frame: { off: true }, sun: { size: 0.8 }, light: { off: true } },
    },
    lightsOut: {
      about: 'Office windows light up amber and fade to black floor by floor from the roof down.',
      colors: ['#ffab40', '#030713', '#263758', '#ffda84'],
      speed: 0.75,
      params: { floors: 6, cols: 5, height: 1.5, span: 1, bandWidth: 5, tilt: 0, pace: 0.6, sheen: 0, glints: 0, flecks: 0 },
      parts: { sun: { off: true }, glow: { off: true }, light: { off: true } },
    },
    frostedSun: {
      about: 'Warm sunlight glints diagonally across a grid of frosted blue glass panels.',
      colors: ['#ffb64d', '#9ec6d5', '#759bab', '#fffdeb'],
      scale: 1.2,
      params: { floors: 6, cols: 5, span: 1.4, height: 1.55, bandWidth: 1.45, pace: 0.8, tilt: 1.5, flare: 1.15, sheen: 0.38, glints: 1.6, flecks: 5 },
      parts: { glints: { colors: ['#fff6cf', '#fffefa'] }, sun: { off: true }, glow: { off: true }, light: { off: true } },
    },
    satellitePanel: {
      about: 'A sharp flash of sunlight sweeps diagonally across the blue cells of a satellite solar panel.',
      colors: ['#ffce72', '#102d78', '#6484ab', '#fffefa'],
      speed: 1.5,
      params: { floors: 14, cols: 6, span: 0.98, height: 2.15, bandWidth: 1.6, tilt: 1.5, pace: 0.8, flare: 1.5, sheen: 0, glints: 1, flecks: 0 },
      parts: { sun: { size: 0.85 }, glow: { off: true }, light: { off: true } },
    },
    dawnClimb: {
      about: 'One orange stripe of dawn light climbs a single dark glass pane like a reflection rising up a windshield.',
      colors: ['#ff7a1a', '#3a1c0c', '#ffa23c', '#ffe9c4'],
      reverse: true,
      speed: 0.85,
      params: { floors: 6, cols: 3, span: 1.4, height: 1.5, bandWidth: 2.3, tilt: 0, pace: 0.7, flare: 1.35, sheen: 0.12, glints: 0.35, flecks: 3 },
      parts: { frame: { off: true }, sun: { size: 0.65 } },
    },
    sailDawn: {
      about: 'A warm sunrise tint spreads from the top down over pale sailcloth panels like dawn light crossing a sail.',
      colors: ['#ff8a3d', '#f3e4c6', '#d79c55', '#ffc47a'],
      speed: 0.85,
      params: { floors: 7, cols: 5, span: 1.05, height: 2.1, bandWidth: 4.2, tilt: 0, pace: 0.7, flare: 0.92, sheen: 0.28, glints: 0.25, flecks: 8 },
      parts: { glow: { off: true }, sun: { size: 0.8 } },
    },
  },
  build(fx) {
    const rows = Math.round(fx.p.floors);
    const cols = Math.round(fx.p.cols);
    const bw = fx.p.bandWidth;
    const W = fx.p.span;
    const H = fx.p.height;
    const D = fx.duration;
    const n = fx.intensity;
    const size: [number, number] = [W / 0.94, H / 0.94];
    // The band starts above the first floor and runs on until the last floor has settled back (three band widths).
    const total = rows + 0.6 + 3 * bw;
    const sweepTo = Math.min(SWEEP_FROM + 0.46 / fx.p.pace, GONE_FROM - 0.05);
    const progress = between(SWEEP_FROM, sweepTo);
    const front = (u: number): number => -0.3 + total * progress(u);
    const born = (u: number): number => ease.outCubic(between(0, RISE_TO)(u));
    const gone = (u: number): number => ease.in(between(GONE_FROM, GONE_TO)(u));
    // Layers that follow the band run for the sweep alone, so they see their own 0..1.
    const sweepAt = SWEEP_FROM * D;
    const sweepLen = (sweepTo - SWEEP_FROM) * D;
    const frontIn = (v: number): number => -0.3 + total * v;
    // Where the middle of the band is on the tower, in units.
    const bandY = (v: number): number => H - clamp01((frontIn(v) + 0.5) / rows) * 2 * H;
    const alpha = keys([0, 0], [0.01, 1], [0.985, 1], [1, 0]);
    const shared = { floors: rows, cols, born, gone };
    const band = { front, bandw: bw, tilt: fx.p.tilt };

    fx.shape(glassFacade, {
      name: 'facade', size, color: 'secondary', color2: 'primary', color3: 'core', alpha, glow: 0,
      p: { ...shared, ...band, flare: fx.p.flare, sheen: fx.p.sheen },
    });
    fx.shape(glassFrame, {
      name: 'frame', size, color: 'accent', color2: 'core', alpha, glow: 0, p: { ...shared },
    });
    fx.shape(glassGlints, {
      name: 'glints', size, color: 'accent', color2: 'secondary', alpha, glow: 1, p: { ...shared, ...band, glint: fx.p.glints },
    });

    // The sun itself, a star of light riding the sunward edge down beside the band.
    const sunSize = keys([0, 0], [0.06, 1], [0.9, 1], [1, 0]);
    fx.shape(burst, {
      name: 'sun', at: sweepAt, dur: sweepLen, pos: (v) => [-W - 0.15, bandY(v)], size: (v) => 0.45 * (0.5 + 0.5 * Math.sqrt(W)) * sunSize(v),
      rot: (v) => 0.9 * v, color: 'accent', color2: 'core', glow: 1,
      p: { radius: 0.9, spikes: 4, sharp: 2, inner: 0.15, jitter: 0 },
    });
    if (fx.look.edge > 0.2) {
      fx.shape(glow, {
        name: 'glow', at: sweepAt, dur: sweepLen, pos: (v) => [0, bandY(v)], size: [1.3 * W + 0.2, 0.5 + 0.35 * bw],
        color: 'primary', color2: 'core', glow: 1, alpha: keys([0, 0], [0.1, 0.4], [0.9, 0.4], [1, 0]), p: { power: 1.6 },
      });
    }

    // Flecks of light off the sunward edge. They are buoyant, so a game's gravity and wind reach them.
    fx.sprites({
      name: 'flecks', sprite: 'mote', count: fx.p.flecks * n, at: sweepAt, emit: sweepLen, life: [0.4, 0.8],
      from: { shape: 'line', from: [-W, H], to: [-W, -H] }, dir: Math.PI, spread: 1.4, speed: [0.3, 1.1], gravity: -0.6, drag: 0.8,
      size: [0.04, 0.08], sizeOver: keys([0, 0.4], [0.2, 1], [0.7, 0.8], [1, 0]), color: ['core', 'accent'], glow: 1,
    });

    fx.light({
      name: 'light', at: sweepAt, dur: sweepLen, pos: [-W, 0], color: 'core',
      intensity: keys([0, 0], [0.1, 0.9], [0.9, 0.9], [1, 0]), radius: 1.5 + 1.2 * H,
    });

    fx.sound('rise', { at: 0.05, volume: 0.35 });
    fx.sound('sweep', { at: sweepAt, volume: 0.6 });
    fx.sound('sparkle', { at: sweepAt + 0.5 * sweepLen, volume: 0.4 });
  },
});
