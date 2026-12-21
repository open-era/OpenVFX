import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { barrel } from '../../shapes/water-barrel.ts';

/** One slow swell. 2 s is a whole number of drawings at both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
// Seconds the wave takes to curl over and hollow out. 0.5 / 2 is a quarter of a period, so the opening's ripples end
// exactly where the standing loop starts them.
const ATTACK = 0.5;
const RELEASE = 0.7;

export default defineEffect({
  id: 'water.water-sports',
  title: 'Surf barrel',
  category: 'water',
  kind: 'liquid',
  objects: ['rider', 'wave'],
  use: 'A rider is tucked inside a breaking wave: a glassy tube with sun through its thin lip. Play it behind the rider while the barrel lasts and stop it when the wave closes out.',
  find: {
    en: ['surf barrel', 'wave tunnel', 'tube ride', 'surfing', 'breaking wave', 'pipeline', 'curling wave', 'water tunnel', 'green room'],
    zh: ['冲浪', '浪管', '海浪隧道', '卷浪', '水下隧道', '浪桶'],
  },
  events: ['slide'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.2,
  center: [0, 0.6],
  // The tube at its widest and tallest, with the thickest walls: the wave round it is wider than it is tall.
  extentMax: 3.7,
  params: {
    tubeWidth: { default: 1, min: 0.6, max: 1.6, about: 'Half-width of the tube mouth, in units.' },
    lipHeight: { default: 1.3, min: 0.8, max: 2, about: 'Height of the tube above the water, to the underside of the lip, in units.' },
    lightDepth: { default: 0.5, min: 0.1, max: 1, about: 'How deep into the tube the sunlight reaches: 0.1 a dim glow at the far end, 1 beams all the way to the water.' },
    sun: { default: 1, min: 0.2, max: 1.2, about: 'Strength of the sunlight through the lip and down the tube.' },
    wall: { default: 0.65, min: 0.3, max: 1,  about: 'Thickness of the wave wall at the tube\'s sides, in units.' },
    rider: { default: 1, min: 0.5, max: 1.5, about: 'Size of the rider\'s silhouette inside the tube.' },
    spray: { default: 18, min: 0, max: 40, about: 'Droplets thrown off the lip per second; 0 for none.' },
    mist: { default: 4, min: 0, max: 12, about: 'Puffs of fine mist drifting in the tube per second; 0 for none.' },
    glints: { default: 6, min: 0, max: 16, about: 'Sparkles along the lip per second; 0 for none.' },
    flow: { default: 2, min: 1, max: 3, about: 'How fast the ripples stream up the wave face. Rounded to a whole number so the loop has no jump.' },
    breath: { default: 1, min: 0, max: 2.5, about: 'How much the tube swells and narrows with the swell, and the rider with it; 0 holds it steady.' },
  },
  variants: {
    glassy: {
      about: 'Clear tropical water: a thin wall, a bright lip and the sun reaching all the way down the tube.',
      colors: ['#19d3c5', '#0a6f86', '#d8fff0', '#ffffff'],
      params: { wall: 0.3, sun: 1.2, lightDepth: 0.95, spray: 10 },
    },
    sunset: {
      about: 'An evening barrel: gold light through a red-orange lip, long beams and a warm mist.',
      colors: ['#ff8a3d', '#a8321f', '#ffd36b', '#fff0c2'],
      params: { lightDepth: 0.8, sun: 1.1, mist: 10, glints: 12 },
    },
    storm: {
      about: 'A heavy grey-green swell: a narrow, dark tube, thick walls, little light and a lot of spray.',
      colors: ['#5d8a80', '#1d3b3a', '#9fc0b6'],
      params: { tubeWidth: 0.7, wall: 0.85, sun: 0.35, lightDepth: 0.2, spray: 38, breath: 2 },
      parts: { glints: { off: true } },
    },
    mini: {
      about: 'A small shore break: a low tube, a little rider and a few drops.',
      scale: 0.55, params: { lipHeight: 0.9, spray: 8, mist: 1, glints: 2 },
    },
    slow: {
      about: 'Slow motion: the swell and the ripples drag and the wave takes its time to curl.',
      speed: 0.55, params: { breath: 2, flow: 1 },
    },
    mistySurf: {
      about: 'A low blue-green swell rolls slowly under a veil of drifting sea mist.',
      colors: ['#50b6be', '#25738b', '#d4f1f0', '#f2fbff'],
      speed: 0.72,
      params: { tubeWidth: 1.35, lipHeight: 1.08, wall: 0.48, sun: 0.78, spray: 5, mist: 12, flow: 1, breath: 0.55 },
      parts: {
        rider: { off: true }, rays: { off: true }, glints: { off: true },
        mist: { size: 2.5, colors: ['#e3f8ff', '#bce6ed'] }, spray: { size: 0.65 },
      },
    },
  },
  build(fx) {
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const { tubeWidth, lipHeight, wall, flow: flowRate, breath: swell, lightDepth, sun, rider, spray, mist, glints } =
      fx.p as Record<'tubeWidth' | 'lipHeight' | 'wall' | 'flow' | 'breath' | 'lightDepth' | 'sun' | 'rider' | 'spray' | 'mist' | 'glints', number>;
    const A = tubeWidth * k;
    const H = lipHeight * k;
    const wallU = wall * k;
    const reach = Math.min(A, wallU) * fx.rand.range(0.72, 0.86);
    const lipU = 0.16 * k;
    const baseU = 0.3 * k;
    const outerW = A + 1.4 * wallU;
    const outerH = Math.hypot(H, 0.3 * A) + lipU;
    // The square that holds the wave at its widest swell, in units, and where its middle is: the waterline sits at the
    // effect's origin, the wave rises above it and goes a little way below.
    const Q = 1.25 * Math.max(outerW, (outerH + baseU) / 2);
    const cy = (outerH - baseU) / 2;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const flow = Math.round(flowRate);
    const breath = 0.05 * swell;
    // The hot light colour: white-hot core unless the game gave the wave its own colours, then the third one, so a list
    // of colours reaches the lip and the light down the tube.
    const lit: Role = fx.recoloured('wave') ? 'accent' : 'core';
    const beamEnd: Role = fx.recoloured('rays') ? 'accent' : 'good';
    const beamStart: Role = 'core';
    // The deep water: the theme's second colour only once the game gave the wave colours of its own; otherwise the
    // water's own green, darkened in the shape, since a theme's second colour (gold, violet) would not read as water.
    const deep: Role = fx.recoloured('wave') ? 'secondary' : 'good';

    /** The wave, its beams and its rider at seconds t of the play: standing parts are drawn from ATTACK on. */
    const phase = (t: number): number => (TAU * t) / PERIOD;
    const growth = (t: number): number => (t < ATTACK ? 0.12 + 0.88 * ease.outCubic(t / ATTACK) : 1);
    const open = (t: number): number => growth(t) * (1 + breath * Math.sin(phase(t)));
    const wallP = (t: number): Record<string, number> => ({
      a: A / Q, h: H / Q, fl: -cy / Q, wall: wallU / Q, lip: lipU / Q, base: baseU / Q, open: open(t), light: lightDepth,
      ph: phase(t) * flow, sun,
    });
    // `ph` runs `flow` turns a period and every ripple in the shape turns a whole number of times per `ph` turn.
    const params = (t: (u: number) => number, mode: number): Record<string, (u: number) => number> => {
      const f = (key: string) => (u: number): number => wallP(t(u))[key] ?? 0;
      const out: Record<string, (u: number) => number> = {};
      for (const key of ['a', 'h', 'fl', 'wall', 'lip', 'base', 'open', 'light', 'ph', 'sun']) out[key] = f(key);
      out.mode = () => mode;
      out.bloom = () => 1;
      out.rider = (u) => (0.8 * rider * k * Math.min(open(t(u)), 1) ** 1.3) / Q;
      return out;
    };
    // How the standing parts close over the release (0 at the stop, 1 at the end): the tube narrows, the light goes
    // first and the rider shrinks to nothing before the wave itself shrinks away. Solid all the way, no ghost.
    const closes = (extra: Record<string, (e: number) => number>): { size: (e: number) => number; p: Record<string, (e: number) => number> } => ({
      size: keys([0, 1], [0.55, 1], [0.88, 0]),
      p: { open: keys([0, 1], [0.1, 1.04], [0.6, 0]), ...extra },
    });

    const parts = (t: (u: number) => number, timing: { at?: number; dur?: number; loop?: boolean }, closing: boolean): void => {
      const tail = closing ? { close: closes({ sun: keys([0, 1], [0.5, 0]) }) } : {};
      const section = (z: number) => (u: number): [number, number, number] => [0, cy, reach * z * open(t(u))];
      fx.shape(barrel, {
        ...timing, name: 'wave', size: Q, pos: section(-0.72), facing: 'upright', color: 'good', color2: lit, color3: deep, glow: 0.15,
        p: params(t, -2), ...tail,
      });
      fx.shape(barrel, {
        ...timing, name: 'rays', size: Q, pos: section(-0.38), facing: 'upright', color: beamStart, color2: beamEnd, glow: 0.9,
        p: params(t, 1), ...(closing ? { close: closes({ sun: keys([0, 1], [0.3, 0]) }) } : {}),
      });
      fx.shape(barrel, {
        ...timing, name: 'wave', size: Q, pos: section(-0.22), facing: 'upright', color: 'good', color2: lit, color3: deep, glow: 0.15,
        p: params(t, -3), ...tail,
      });
      fx.shape(barrel, {
        ...timing, name: 'wave', size: Q, pos: section(0.28), facing: 'upright', color: 'good', color2: lit, color3: deep, glow: 0.15,
        p: params(t, -1), ...tail,
      });
      fx.shape(barrel, {
        ...timing, name: 'rider', size: Q, pos: section(0.08), facing: [0.22, 0, 1], color: 'secondary', glow: 0,
        p: params(t, 2), ...(closing ? { close: closes({ rider: keys([0, 1], [0.35, 0]) }) } : {}),
      });
    };

    // The wave curls over and hollows out, then holds and swells; the opening ends exactly where the standing loop begins.
    parts((u) => u * ATTACK, { loop: false, dur: ATTACK }, false);
    parts((u) => ATTACK + u * PERIOD, { at: ATTACK }, true);

    // ---- spray falling off the lip, mist drifting in the tube, and sparkles on the lip

    const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
    const lipBox = { shape: 'box', w: 1.3 * A, h: 0.2, at: [0, H * 0.95] } as const;
    fx.sprites({
      depthOffset: p => reach * (0.28 + (p.r[3] - 0.5) * (0.25 + 1.5 * p.u)),
      name: 'spray', sprite: 'mote', rate: spray * n, life: [0.6, 1], from: lipBox, dir: Math.PI / 2, spread: 1.6, speed: [0.5, 1.6],
      gravity: 3.5, drag: 0.3, size: [0.05, 0.1], sizeOver: keys([0, 0.6], [0.2, 1], [0.8, 0.8], [1, 0]), alphaOver: pix ? undefined : fade(0.1, 0.4),
      color: ['core', 'good'], glow: 0.8, close: shrinkOut,
    });
    fx.sprites({
      depthOffset: p => reach * (p.r[3] - 0.72 + 0.18 * p.u),
      name: 'mist', sprite: 'puff', rate: mist * n, life: [1, PERIOD], from: { shape: 'box', w: 1.2 * A, h: 0.6 * H, at: [0, 0.45 * H] },
      dir: Math.PI / 2, spread: 3, speed: [0.05, 0.2], gravity: -0.15, size: [0.16, 0.3], sizeOver: bump(0.5),
      alphaOver: pix ? undefined : keys([0, 0], [0.3, 0.3], [1, 0]), color: ['core', 'good'], glow: 0.5, close: shrinkOut,
    });
    fx.sprites({
      depthOffset: p => reach * (0.18 + 0.2 * p.r[3]),
      name: 'glints', sprite: 'flare', rate: glints * n, life: [0.4, 1], from: { shape: 'box', w: 1.5 * A, h: 0.12, at: [0, H * 0.9] },
      speed: 0, size: [0.07, 0.14], sizeOver: bump(0.4), alphaOver: pix ? undefined : bump(0.4), spin: [-2, 2], color: [lit, 'secondary'], glow: 1,
      close: shrinkOut,
    });

    if (soft) {
      fx.shape(glow, {
        name: 'wave', at: ATTACK, pos: [0, 0.4 * H], size: [1.2 * A + 0.4, 0.8 * H + 0.3], color: 'good', color2: lit, glow: 1,
        alpha: 0.12 + 0.05 * sun, p: { power: 1.8 },
      });
    }
    fx.light({ name: 'light', at: ATTACK, pos: [0, 0.5 * H], color: 'good', intensity: 0.5 + 0.5 * sun, radius: 3 * A + 2 });
    fx.light({ name: 'light', loop: false, dur: ATTACK, pos: [0, 0.5 * H], color: 'good', intensity: keys([0, 0], [1, 0.5 + 0.5 * sun]), radius: 3 * A + 2 });

    fx.sound('whoosh', { loop: true, volume: 0.45 });
    fx.sound('sweep', { when: 'stop', volume: 0.6 });
  },
});
