import { bump, defineEffect, ease, keys, pulse } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { toronBeams, toronGlints, toronShadows, toronWall } from '../../shapes/light-toron.ts';

type Params = 'beams' | 'spacing' | 'beamSize' | 'shadowLength' | 'sunAngle' | 'fold' | 'glow' | 'glints' | 'dust' | 'wallSize';

/** One slow day-end, in seconds. A multiple of 1/3 s, so the stepped styles loop exactly, and of the dust's life. */
const PERIOD = 6;
/** Half-height of the wall, in units, at wallSize 1. The wall is 1.5 times as wide as it is high. */
const HALF = 1.25;
const WIDTH = 1.5;
/** Where the row of beam ends sits on the wall, in half-height units (0 is the middle, 1 the top). */
const ROW = 0.5;

/** Both versions share one builder; `calm` is the reduced-motion one: the shadows hold still and the glints slow down. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = HALF * fx.p.wallSize;
  const n = Math.max(2, Math.min(8, Math.round(fx.p.beams)));
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  // The beam ends must not run into each other: cap their length by the gap between neighbours.
  const gap = (2 * fx.p.spacing * (WIDTH - 0.32)) / (n - 1);
  const stub = Math.min(0.2 * fx.p.beamSize * (flat ? Math.sqrt(chunk) : 1), 0.4 * gap);
  const layout = { count: n, span: fx.p.spacing, row: ROW, stub };
  // The sun sinking over one period: the shadows stretch out and fold back, and the light dims as it goes.
  const reach = (u: number): number => ease.smooth(pulse(1)(u));
  const dusk = bump(0.4);
  const len = (u: number): number => (calm ? 1 : 1 - fx.p.fold * 0.85 * (1 - reach(u))) * fx.p.shadowLength;
  const light = (u: number): number => (calm ? 0.85 : 0.6 + 0.4 * dusk(u)) * fx.p.glow;
  // A flat style has no see-through paint to fade the standing parts by, so they shut by shrinking.
  const shut = flat ? { size: keys([0, 1], [0.7, 0.8], [1, 0]) } : undefined;
  const size: [number, number] = [WIDTH * S, S];
  const at = (): [number, number] => [0, 0];

  fx.shape(toronWall, {
    name: 'wall', pos: at(), size, color: 'gold', color2: 'secondary', color3: 'accent', glow: 0.2, p: { ...layout, light, tone: 0.5 },
    close: shut,
  });
  fx.shape(toronShadows, {
    name: 'shadows', pos: at(), size, color: 'secondary', glow: 0,
    p: { ...layout, len, angle: (fx.p.sunAngle * Math.PI) / 180, dim: flat ? 0.7 : 0.8 }, close: shut,
  });
  fx.shape(toronBeams, {
    name: 'beams', pos: at(), size, color: 'gold', color2: 'core', color3: 'accent', glow: 0.5,
    p: { ...layout, bloom: fx.p.glow, bright: (u: number) => (calm ? 1 : 0.55 + 0.45 * Math.min(1, dusk(u) * 1.6)) }, close: shut,
  });
  if (fx.p.glints > 0) {
    fx.shape(toronGlints, {
      name: 'glints', pos: at(), size, color: 'accent', color2: 'core', glow: 1,
      p: { ...layout, size: fx.p.glints * (flat ? 0.8 : 1), beat: calm ? 1 : 3 }, close: shut,
    });
  }
  // Dust hanging in the low sun, drifting slowly away from it. Its longest life divides the period, so it loops.
  fx.sprites({
    name: 'dust', sprite: 'mote', rate: fx.p.dust * fx.intensity, life: [1.2, 2],
    from: { shape: 'box', w: 2 * WIDTH * S * 0.85, h: 1.6 * S, at: [0, 0.1 * S] }, dir: -0.45, spread: 1.2, speed: calm ? [0.04, 0.12] : [0.1, 0.35],
    gravity: 0.25, drag: 0.6, size: [0.035, 0.075], sizeOver: bump(0.35), alphaOver: pix ? undefined : bump(0.4),
    color: ['accent', 'core', 'gold'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
  });

  fx.light({ name: 'wall', pos: [-0.3 * S, ROW * S], color: 'gold', intensity: (u) => 0.55 * light(u), radius: 2.6 * S });
  fx.sound('sparkle', { volume: 0.35 });
  fx.sound('sweep', { when: 'stop', volume: 0.4 });
}

export default defineEffect({
  id: 'light.sahel-architecture',
  title: 'Toron beam lights',
  category: 'light',
  kind: 'shadow',
  objects: ['wall', 'beams'],
  use: 'The low sun of dusk catches a row of beam ends on an earthen wall and throws their shadows across it. Play it over a wall, a mosque front or a village gate, and stop it when night falls.',
  find: {
    en: ['dusk', 'sunset', 'low sun', 'long shadows', 'mud wall', 'adobe', 'mosque', 'earth architecture', 'beam ends', 'golden hour', 'sahel', 'wall light'],
    zh: ['黄昏', '日落', '长影', '泥墙', '土坯', '清真寺', '夕阳', '墙面光影'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.9,
  attack: 0.5,
  extent: 1.9,
  // The wall at its widest is 1.5 half-heights across, the dust's box a little more.
  extentMax: 2.9,
  params: {
    beams: { default: 6, min: 3, max: 8, about: 'Beam ends in the row. Rounded to a whole number.' },
    spacing: { default: 0.8, min: 0.4, max: 1, about: 'How much of the wall the row spans: 1 reaches almost edge to edge, 0.4 bunches the beams in the middle.' },
    beamSize: { default: 1, min: 0.6, max: 1.5, about: 'Length and thickness of each beam end; a crowded row caps it so neighbours never touch.' },
    shadowLength: { default: 1.3, min: 0.4, max: 2.2, about: 'How far the shadows run across the wall at their longest, in wall half-heights.' },
    sunAngle: { default: 26, min: 10, max: 55, about: 'How steeply the shadows fall, in degrees below level: 10 for a low sun and long, flat shadows, 55 for steep ones.' },
    fold: { default: 0.7, min: 0, max: 1, about: 'How far the shadows draw back as the light sinks each period; 0 holds them at full length.' },
    glow: { default: 1, min: 0.2, max: 2, about: 'Strength of the sunlight on the wall and the halos round the beams.' },
    glints: { default: 1, min: 0, max: 2, about: 'Size of the stars that twinkle on the beam ends; 0 for none.' },
    dust: { default: 8, min: 0, max: 30, about: 'Specks of dust drifting in the sunlight each second; 0 for none.' },
    wallSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of the lit wall in units; 1 is about 3.8 wide.' },
  },
  variants: {
    ember: {
      about: 'A fierce red sunset: deep rust wall, embers of dust and long, dark shadows.',
      colors: ['#ff6a1f', '#5a1c1c', '#ffb347', '#fff0c8'], params: { shadowLength: 1.9, sunAngle: 14, glow: 1.4, dust: 16 },
    },
    moonlit: {
      about: 'Night after the sun is gone: pale blue light on a cold wall with short, faint shadows and little dust.',
      colors: ['#9fc6ff', '#1b2a5a', '#c9d8ff', '#ffffff'], params: { shadowLength: 0.6, glow: 0.5, fold: 0.2, dust: 3 },
    },
    noon: {
      about: 'High sun: short, steep, hard shadows that hardly move, a bright wall and no dust.',
      params: { shadowLength: 0.5, sunAngle: 52, fold: 0, glow: 1.5, dust: 0 }, speed: 0.7,
    },
    mini: {
      about: 'A small gate or window ledge: a short row of three beam ends on a small wall.',
      params: { beams: 3, wallSize: 0.7, beamSize: 1.2, dust: 3 }, volume: 0.6,
    },
    bare: {
      about: 'Just the beam ends and their shadows, with no lit wall, glints or dust, for laying over the game\'s own wall.',
      params: { glow: 0.6 }, parts: { wall: { off: true }, glints: { off: true }, dust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
