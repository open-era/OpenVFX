import { defineEffect, ease } from '../../core/index.ts';
import { bentRoom, foldSheen, inkRuns, inkSill, wallBend } from '../../shapes/ink-wall-warp.ts';

const rise = (t: number) => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'liquid.ink-wall-warp', title: 'Ink warping room walls', category: 'liquid',
  use: 'Play at the centre of a haunted room as wet ink pulls the walls out of shape and then recedes.',
  find: {
    en: ['ink warping room walls', 'dripping ink bends the room', 'melting hallway', 'haunted walls buckling', 'liquid wallpaper distortion'],
    zh: ['墨水扭曲房间墙壁', '墨汁沿墙流淌', '走廊变形', '融化的墙纸'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.4, extent: 3, extentMax: 4.2,
  kind: 'deform', objects: ['walls'], needs: ['scene-image'], elemental: true,
  params: {
    radius: { default: 3, min: 1.7, max: 4.2, about: 'Half span of the room in world units.' },
    bend: { default: 0.115, min: 0.035, max: 0.165, about: 'How far the wet walls bow into the room.' },
    waves: { default: 1.15, min: 0.45, max: 1.85, about: 'Number of rolling folds over the course of the spell.' },
    runs: { default: 12, min: 8, max: 24, about: 'Number of hanging ink fingers across the ceiling.' },
    reach: { default: 1, min: 0.52, max: 1.22, about: 'Length of each ink run relative to the local wall height.' },
    pool: { default: 0.074, min: 0.034, max: 0.12, about: 'Thickness of the puddles gathered at the foot of the walls.' },
    trim: { default: 0.022, min: 0.013, max: 0.033, about: 'Width of the bending room mouldings.' },
  },
  variants: {
    nightmare: { about: 'Violet-black ink drags the walls into long, slow folds.', colors: ['#8650ba', '#1d103a', '#d27eed'], speed: 0.72, params: { bend: 0.163, reach: 1.21, runs: 9 } },
    spatter: { about: 'Many short runs tug the walls in a quick shudder.', speed: 1.36, params: { runs: 24, reach: 0.62, pool: 0.04, waves: 1.8 } },
    flooded: { about: 'Broad blue pools swallow the baseboards of a gently bending room.', colors: ['#2d82ae', '#102755', '#48e8cf'], params: { pool: 0.12, waves: 0.5, runs: 11, bend: 0.055 } },
  },
  build(fx) {
    const { radius, bend, waves, runs, reach, pool, trim } = fx.p as Record<'radius' | 'bend' | 'waves' | 'runs' | 'reach' | 'pool' | 'trim', number>;
    const salt = fx.rand.range(0.2, 6.2);
    const calm = fx.reduced;
    const span = radius * Math.sqrt(fx.intensity);
    const open = (u: number) => rise(u / 0.16) * rise((0.96 - u) / 0.24);
    const size = (u: number) => span * open(u);
    const field = {
      salt,
      bend: (u: number) => bend * (calm ? 0.34 : 1) * rise((u - 0.08) / 0.23) * rise((0.84 - u) / 0.21),
      clock: (u: number) => 2 * Math.PI * waves * (calm ? 0.08 : 1) * rise(u / 0.9),
    };
    fx.post(wallBend, {
      name: 'fold', anchored: true, p: { ...field, span: size },
      fallback: { shape: foldSheen, spec: { name: 'fold', size, color: 'primary', color2: 'accent', p: field } },
    });
    fx.shape(bentRoom, { name: 'walls', size, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...field, trim } });
    fx.shape(inkRuns, {
      name: 'ink', size, color: 'secondary', color2: 'primary', color3: 'core',
      p: { ...field, runs: Math.round(runs), film: u => 0.19 * open(u),
        reach: u => reach * rise((u - 0.06) / (calm ? 0.27 : 0.5)) * rise((0.88 - u) / 0.23) },
    });
    fx.shape(inkSill, {
      name: 'pools', size, color: 'secondary', color2: 'accent', color3: 'core',
      p: { ...field, pool: u => pool * rise((u - 0.27) / 0.31) * rise((0.92 - u) / 0.19) },
    });
    fx.sound('sweep', { pitch: 0.66, volume: 0.46 });
    fx.sound('hit', { at: 1.18, pitch: 0.65, volume: 0.2 });
  },
});
