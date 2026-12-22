import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkBand, inkSmear, inkGloss, inkRoller, makeRollerDrumSolid, makeRollerHandleSolid } from '../../shapes/ink-roller.ts';

type Control = 'reach' | 'height' | 'roller' | 'handle' | 'streaks' | 'cover' | 'ragged' | 'gloss';

const ENTER = 0.10;
const TRAVEL_START = 0.08;
const TRAVEL_END = 0.78;
const EXIT_START = 0.82;
const EXIT_END = 0.985;

function rollerPass(fx: Fx<Control>, calm: boolean): void {
  const { reach, height, roller, handle, streaks, cover, ragged, gloss } = fx.p;
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const R = reach * k;
  const Hh = height * k;
  const drumW = roller * k;
  const hs = handle * k;
  const drumH = 0.82 * Hh + 0.08;
  const gripW = 0.07 + 0.055 * hs;
  const quad = Math.max(drumW, 0.42 * hs + gripW, 1.38 * hs + gripW, drumH) + 0.10;
  const x0 = -0.94 * R - drumW;
  const x1 = 0.94 * R + drumW + 0.18;
  const glide = (u: number) => {
    const t = clamp01((u - TRAVEL_START) / (TRAVEL_END - TRAVEL_START));
    return t * 0.65 + ease.inOut(t) * 0.35;
  };
  const restX = 0.74 * R;
  const axleAt = (u: number) => (calm ? restX : x0 + (x1 - x0) * glide(u));
  const trailing = drumW * 0.55 + 0.02;
  const inkFrontAt = (u: number) => (calm ? 99 : axleAt(u) - trailing);
  const glossFrontAt = (u: number) => (calm ? restX - trailing : axleAt(u) - trailing);
  const enter = (u: number) => ease.outCubic(clamp01(u / ENTER));
  const exit = (u: number) => 1 - ease.inOut(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));
  const show = (u: number) => enter(u) * exit(u);
  const rollerShow = (u: number) => ease.outCubic(clamp01((u - 0.01) / 0.09)) * exit(u);
  const bandSizeX = (u: number): number => R * show(u);
  const bandSizeY = (u: number): number => Hh * show(u);
  const pass = { front: inkFrontAt, streaks, cover, rough: ragged };
  const wetFront = { front: glossFrontAt, streaks, cover, rough: ragged, wet: gloss };

  const rollStart = fx.rand.range(0, 0.6);
  const drumSolid = makeRollerDrumSolid(drumW, drumH);
  const handleSolid = makeRollerHandleSolid(drumH, hs);
  const rollerScale = (u: number): number => {
    const s = rollerShow(u);
    return s < 0.02 ? 0 : s;
  };
  const rollTilt = (u: number): number => rollStart + (calm ? 1.1 : (axleAt(u) - x0) / Math.max(drumW, 0.05));

  fx.shape(inkBand, {
    name: 'band', space: 'ground', dur, size: [bandSizeX, bandSizeY], pos: [0, 0, 0],
    color: 'secondary', color2: 'core', p: { rough: ragged }, glow: 0,
  });
  fx.shape(inkSmear, {
    name: 'ink', space: 'ground', dur, size: [bandSizeX, bandSizeY], pos: [0, 0, 0.008],
    color: 'primary', color2: 'secondary', color3: 'accent', p: { ...pass }, glow: 0.12,
  });
  fx.shape(inkGloss, {
    name: 'gloss', space: 'ground', dur, size: [bandSizeX, bandSizeY], pos: [0, 0, 0.016],
    color: 'core', color2: 'accent', p: { ...wetFront }, glow: 0.35,
  });
  fx.mesh({
    name: 'roller', dur, pos: [0, 0, drumW * 0.9], radius: axleAt, size: rollerScale, tilt: rollTilt,
    geometry: drumSolid, color: 'accent', color2: 'secondary', color3: 'core',
    emissive: 0.18, rim: 0.55, fallback: 'none',
  });
  fx.mesh({
    name: 'roller', dur, pos: [0, 0, drumW * 0.9], radius: axleAt, size: rollerScale,
    geometry: handleSolid, color: 'secondary', color2: 'primary', color3: 'core',
    emissive: 0.12, rim: 0.45, fallback: 'none',
  });
  fx.shape(inkRoller, {
    name: 'roller', dur, size: (u: number) => quad * Math.max(rollerShow(u), 1e-4), pos: (u: number) => [axleAt(u), drumW * 0.9, 0],
    facing: 'upright', color: 'accent', color2: 'secondary', color3: 'core',
    p: { drumW, drumH, handle: hs, travel: (u: number) => (calm ? 1.1 : axleAt(u) - x0), grow: rollerShow }, glow: 0.18,
  });
  fx.sound('sweep', { at: dur * (calm ? 0.04 : TRAVEL_START), volume: 0.4, pitch: calm ? 0.7 : 0.78 });
}

export default defineEffect({
  id: 'ambient.ink-roller-smear',
  title: 'Ink roller smear',
  category: 'ambient',
  use: 'Roll an inked brayer across a grey test strip to leave a wet dragged smear for print-shop or paper-craft moments.',
  find: {
    en: ['ink roller smearing grey band', 'ink roller smear', 'brayer rolling ink across a strip', 'printing ink rolled across a grey band', 'roller dragging wet ink'],
    zh: ['油墨滚筒涂抹灰带', '墨辊滚过灰色条带', '滚筒刷墨拖痕', '油墨滚刷灰条'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: 2,
  extent: 3.6,
  extentMax: 4.4,
  center: [0, 0.3],
  kind: 'creep',
  objects: ['band', 'roller'],
  params: {
    reach: { default: 2.4, min: 1.7, max: 3.0, about: 'Half-length of the grey strip; larger sweeps a longer band.' },
    height: { default: 0.56, min: 0.34, max: 0.66, about: 'Half-height of the strip and the length of the roller drum.' },
    roller: { default: 0.32, min: 0.22, max: 0.42, about: 'Radius of the roller drum.' },
    handle: { default: 1.0, min: 0.6, max: 1.25, about: 'Length of the roller handle.' },
    streaks: { default: 7, min: 3, max: 12, about: 'Number of dragged ink streaks across the band.' },
    cover: { default: 0.82, min: 0.55, max: 0.96, about: 'Ink coverage; lower leaves more of the grey strip showing through.' },
    ragged: { default: 0.5, min: 0.1, max: 1.0, about: 'Raggedness of the deckled strip edges and the wet ink front.' },
    gloss: { default: 0.7, min: 0.15, max: 1.0, about: 'Strength and reach of the wet sheen behind the roller.' },
  },
  variants: {
    charcoalProof: {
      about: 'Black printing ink rolls slowly across a pale newsprint strip for a monochrome press proof.',
      colors: ['#1b1b22', '#8b8a86', '#d8d4c8', '#fff6e2'],
      speed: 0.82,
      params: { cover: 0.92, streaks: 5, ragged: 0.9, height: 0.62, gloss: 0.55 },
    },
    redProof: {
      about: 'Thin vermilion ink is dragged quickly across a slim grey strip with many dry streaks.',
      colors: ['#d3222a', '#8f9096', '#ff6a5c', '#ffe9dd'],
      speed: 1.3,
      params: { cover: 0.7, streaks: 11, ragged: 0.8, height: 0.42, roller: 0.26, gloss: 0.45 },
    },
    heavyRoller: {
      about: 'A broad heavy roller presses dense ink over a tall band and leaves a bright wet sheen.',
      speed: 0.9,
      params: { reach: 2.6, roller: 0.38, handle: 1.15, height: 0.6, streaks: 4, cover: 0.94, gloss: 1.0 },
    },
    dryBrush: {
      about: 'A light quick pass with a thin dry roller leaves broken grey gaps through sparse streaks.',
      colors: ['#2a7f62', '#8d8f88', '#8fd9a8', '#f0ffe8'],
      speed: 1.22,
      params: { cover: 0.57, streaks: 12, ragged: 1.0, height: 0.4, roller: 0.24, handle: 0.8, gloss: 0.25 },
    },
  },
  build(fx) { rollerPass(fx, false); },
  reduced(fx) { rollerPass(fx, true); },
});
