import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { specimenPaper, sporeScatter, sporeVeins } from '../../shapes/mushroom-spore-print.ts';

export default defineEffect({
  id: 'nature.mushroom-spore-print',
  title: 'Mushroom spore print',
  category: 'nature',
  use: 'Play at the centre of a specimen card when mushroom spores settle and darken the paper in a radial gill print.',
  find: {
    en: ['mushroom imprint darkens paper', 'mushroom spore print', 'fungus gill impression', 'spore deposit on a specimen card', 'mycology identification'],
    zh: ['蘑菇孢子印', '菌褶在纸上留下印记', '孢子沉积使纸张变暗', '真菌鉴定', '蘑菇拓印'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2.4,
  extent: 2.4,
  extentMax: 2.9,
  kind: 'creep',
  objects: ['paper'],
  params: {
    size: { default: 2.25, min: 1.6, max: 2.7, about: 'Half-size of the specimen sheet and its print in world units.' },
    radius: { default: 0.8, min: 0.54, max: 0.88, about: 'Cap radius relative to the specimen sheet.' },
    count: { default: 32, min: 14, max: 52, about: 'Number of full-length mushroom gills.' },
    stalk: { default: 0.17, min: 0.08, max: 0.32, about: 'Radius of the unprinted centre left by the stem.' },
    curl: { default: 0.12, min: -0.5, max: 0.52, about: 'Bend of each gill from stalk to cap edge in radians.' },
    load: { default: 0.95, min: 0.48, max: 1.38, about: 'Thickness of the spore lines between the pale furrows.' },
    bleed: { default: 0.45, min: 0.08, max: 0.88, about: 'Amount of powder that stains the spaces between gills.' },
    settle: { default: 0.52, min: 0.28, max: 0.69, about: 'Fraction of the play spent building the print to full darkness.' },
    scatter: { default: 1.1, min: 0.62, max: 1.85, about: 'Size of the loose flecks around the cap margin.' },
    fold: { default: 0.28, min: 0.14, max: 0.44, about: 'Width of the folded paper corner.' },
  },
  variants: {
    chestnut: { about: 'Wide russet gills leave a coarse field specimen on warm cream paper.', colors: ['#edb680', '#603728', '#ffdda0'], params: { count: 18, load: 1.24, stalk: 0.24, curl: -0.19 } },
    violet: { about: 'Fine violet spokes curl into a dense print on a lavender specimen sheet.', colors: ['#bc9ae9', '#4d2c84', '#c6bdff'], params: { count: 46, bleed: 0.68, curl: 0.45, radius: 0.86 } },
    button: { about: 'A small, quickly developing cap leaves a sparse ring of stray spores.', speed: 1.25, params: { radius: 0.56, count: 23, scatter: 0.72, bleed: 0.15, settle: 0.32 } },
    crowded: { about: 'Tightly packed sage gills bunch right around a tiny stalk scar on a pale specimen sheet.', colors: ['#e4e6da', '#2b3530', '#c2b98a'], params: { stalk: 0.08, count: 52, load: 1.3, bleed: 0.16, curl: 0.32, scatter: 0.68 } },
    fadingDark: { about: 'A near-black gill imprint on dim grey paper lifts off the surface and the card fades away as the play rewinds.', colors: ['#463c47', '#0e0b12', '#7a6679'], reverse: true, speed: 0.9, params: { settle: 0.69, load: 1.3, bleed: 0.62 } },
  },
  build(fx) {
    const { size, radius, count, stalk, curl, load, bleed, settle, scatter, fold } = fx.p as Record<
      'size' | 'radius' | 'count' | 'stalk' | 'curl' | 'load' | 'bleed' | 'settle' | 'scatter' | 'fold', number>;
    const sheet = size * Math.sqrt(fx.intensity);
    const angle = fx.rand.range(-0.14, -0.04);
    const smooth = (x: number) => {
      const t = Math.max(0, Math.min(1, x));
      return t * t * (3 - 2 * t);
    };
    const pageSize = (u: number) => sheet * smooth(u / 0.12) * smooth((0.94 - u) / 0.21);
    const printSize = (u: number) => radius * pageSize(u);
    const progress = (u: number) => Math.max(0, Math.min(1, (u - 0.1) / settle));
    // The specimen sheet is a plate standing in space: it leans back toward the lit floor camera and turns
    // a little to one side, so it reads as a real card from any angle. Its print layers ride across the face
    // at slightly increasing depth: the gill deposit rests on the paper and the loose powder hovers just above it.
    const yaw = -0.28;
    const pitch = 0.40;
    const facing: Vec3 = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    const layerPos = (z: number): Vec3 => [0, 0, z];
    const gillZ = (u: number) => 0.045 * pageSize(u);
    const powderZ = (u: number) => 0.095 * pageSize(u);
    fx.shape(specimenPaper, {
      name: 'paper', size: pageSize, rot: angle, pos: () => layerPos(0), facing,
      color: 'primary', color2: 'accent', color3: 'secondary', p: { fold }, glow: 0,
    });
    fx.shape(sporeVeins, {
      name: 'gills', size: printSize, rot: angle, pos: u => layerPos(gillZ(u)), facing,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { count: Math.round(count), gap: stalk, curl, load, bleed, progress }, glow: 0,
    });
    fx.shape(sporeScatter, {
      name: 'powder', size: printSize, rot: angle, pos: u => layerPos(powderZ(u)), facing,
      color: 'accent', color2: 'secondary',
      p: { progress: u => smooth((u - 0.17) / (0.85 * settle)), scatter }, glow: 0,
    });
    fx.sound('hit', { at: 0.24, volume: 0.12, pitch: 1.35 });
  },
});
