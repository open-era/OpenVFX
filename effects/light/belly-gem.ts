import { defineEffect, keys, TAU } from '../../core/index.ts';
import { bellyRadiance, bellyStone, jellyBelly } from '../../shapes/belly-gem.ts';

export default defineEffect({
  id: 'light.belly-gem',
  title: 'Gem shining through a translucent belly',
  category: 'light',
  use: 'Place at the foot of a slime carrying treasure to show a swallowed jewel lighting up its belly from inside.',
  find: {
    en: ['gem shining through translucent belly', 'slime with swallowed treasure', 'glowing crystal inside jelly', 'diamond visible through stomach', 'loot slime'],
    zh: ['半透明肚子里发光的宝石', '史莱姆吞下宝石', '果冻体内的水晶', '宝藏史莱姆'],
  },
  events: ['buff.defense'],
  timing: 'sustained', duration: 2, release: 0.55,
  center: [0, 1.071], extent: 1.32, extentMax: 2.25,
  elemental: true, kind: 'glow', objects: ['belly', 'gem'],
  params: {
    radius: { default: 1.26, min: 0.8, max: 1.72, about: 'Overall half-size of the jelly and its contents in units.' },
    plump: { default: 1, min: 0.8, max: 1.14, about: 'Width of the soft belly relative to its height.' },
    gemSize: { default: 0.407, min: 0.28, max: 0.5, about: 'Size of the cut stone relative to the body.' },
    rays: { default: 8, min: 4, max: 13, about: 'Number of light shafts scattered by the jewel.' },
    spread: { default: 0.78, min: 0.58, max: 0.92, about: 'Reach of the glow through the jelly.' },
    breath: { default: 0.056, min: 0.015, max: 0.096, about: 'Amount the slime stretches as the gem brightens.' },
    glint: { default: 0.155, min: 0.08, max: 0.24, about: 'Length of the sparkle on the crown of the stone.' },
    beats: { default: 2, min: 1, max: 4, about: 'Light pulses in each two-second cycle, rounded to whole beats.' },
  },
  variants: {
    ruby: { about: 'A large ruby beats quickly inside a round blue slime.', colors: ['#50dbed', '#284897', '#ff345c', '#fff2ce'], params: { gemSize: 0.49, plump: 1.13, beats: 3, rays: 6 } },
    firefly: { about: 'A tiny golden stone casts long spokes through a tall green body.', colors: ['#86edba', '#136267', '#ffbd34', '#fff9b5'], params: { plump: 0.83, gemSize: 0.29, rays: 12, spread: 0.91 } },
    sleepy: { about: 'A lavender jelly breathes slowly around a softly lit opal.', colors: ['#b089eb', '#543f95', '#76f6db', '#fff4fb'], params: { beats: 1, breath: 0.026, glint: 0.09, spread: 0.6 }, speed: 0.75 },
  },
  build(fx) {
    const { radius, plump, gemSize, rays, spread, breath, glint, beats } = fx.p as Record<
      'radius' | 'plump' | 'gemSize' | 'rays' | 'spread' | 'breath' | 'glint' | 'beats', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const phase = TAU * fx.rand.next();
    const lean = (fx.rand.next() - 0.5) * 0.25;
    const calm = fx.reduced;
    const wave = (u: number) => Math.sin(TAU * u + phase);
    const beat = (u: number) => calm ? 0.61 : (0.5 - 0.5 * Math.cos(TAU * u * Math.round(beats))) ** 2;
    const tilt = (u: number) => lean + (calm ? 0 : 0.106 * wave(u));
    const belly = { plump, breath: (u: number) => breath * wave(u) * (calm ? 0.18 : 1), beat, gaze: lean * 0.08 };
    const rise = size * 0.85;
    const gemHeight = rise - 0.176 * size;
    // The flat mesh projects away at 1/2 and height at cos(30°). Align its girdle with the drawn facets.
    const away = (2 - Math.sqrt(3)) * gemHeight;
    const center = (u: number): [number, number] => [0, gemHeight + size * (calm ? 0 : 0.032 * wave(u))];
    const close = { size: keys([0, 1], [0.15, 1.022], [0.55, 0.29], [0.79, 0]) };
    const recede = { size: keys([0, 1], [0.12, 1.025], [0.38, 0.33], [0.51, 0]) };
    fx.shape(jellyBelly, { name: 'belly', facing: 'upright', pos: [0, rise, -away - size * 0.035], size, color: 'primary', color2: 'secondary', color3: 'accent', p: belly, close, glow: 0 });
    const fan = (u: number) => size * spread * (0.79 + 0.21 * beat(u));
    fx.shape(bellyRadiance, {
      name: 'rays', facing: 'upright', pos: u => [...center(u), -away - 0.02 * size], size: [u => fan(u) * (0.55 + 0.45 * plump), u => fan(u) * (0.76 + belly.breath(u))],
      color: 'core', color2: 'accent', glow: 0.45, close: recede,
      p: { rays: Math.round(rays), phase: u => phase + tilt(u) * 8, beat },
    });
    const cut = (u: number) => size * gemSize * (0.94 + 0.09 * beat(u));
    const jewel = {
      name: 'gem', pos: [0, away, gemHeight] as const, size: cut, close: recede,
      tilt: (u: number) => -tilt(u), rot: (u: number) => TAU / 16 + tilt(u) * 1.6,
    };
    // A shared girdle joins the two solids. The original travelling sheen and facet lines sit across it.
    fx.mesh({ ...jewel, color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.21,
      geometry: { kind: 'lathe', segments: 8, profile: [[0, -0.82], [0.825, 0.12]] }, fallback: 'none',
    });
    fx.mesh({ ...jewel, color: 'core', color2: 'accent', color3: 'core', rim: 0.42, emissive: 0.21,
      geometry: { kind: 'lathe', segments: 8, profile: [[0.825, 0.12], [0.452, 0.59]] }, fallback: 'none',
    });
    fx.shape(bellyStone, {
      name: 'gem', facing: 'upright', pos: u => [...center(u), -away + 0.13 * cut(u)], size: cut, rot: tilt,
      color: 'accent', color2: 'secondary', color3: 'core', p: { beat, lean }, close: recede, glow: 0.055,
    });
    fx.shape(jellyBelly, { name: 'belly', facing: 'upright', pos: [0, rise, -away + size * 0.044], size, color: 'primary', color2: 'core', color3: 'accent', p: { ...belly, film: 1 }, close, glow: 0 });
    fx.shape(bellyRadiance, {
      name: 'glint', pos: u => [cut(u) * (0.49 - 0.48 * tilt(u)), center(u)[1] + cut(u) * (0.46 + 0.49 * tilt(u)), -away + cut(u) * 0.24],
      size: u => size * glint * (0.29 + 0.95 * beat(u)), rot: tilt, color: 'primary', color2: 'core',
      glow: 0.72, p: { star: 1 }, close: { size: keys([0, 1], [0.24, 0]) },
    });
    fx.sound('pop', { volume: 0.37 });
  },
});
