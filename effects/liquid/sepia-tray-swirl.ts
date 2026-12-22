import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bathPrint, bathRipples, developingTray, tonerCurrent } from '../../shapes/liquid-sepia-tray-swirl.ts';

type Param = 'radius' | 'lip' | 'paper' | 'turns' | 'curl' | 'spread' | 'depth' | 'count';

function build(fx: Fx<Param>) {
  const { radius, lip, paper, turns, curl, spread, depth, count } = fx.p as Record<Param, number>;
  const start = fx.rand.next() * 2 * Math.PI;
  const skew = 0.09 + 0.12 * fx.rand.next();
  const calm = fx.reduced;
  const scale = radius * Math.sqrt(fx.intensity);
  const size = (u: number) => scale * ease.outCubic(Math.min(1, u / 0.105))
    * ease.inOut(Math.max(0, Math.min(1, (0.97 - u) / 0.17)));
  const travel = (u: number) => (calm ? 0.42 : turns * 2 * Math.PI) * (u + 0.04 * Math.sin(2 * Math.PI * u));
  const phase = (u: number) => start - travel(u);
  const common = { dur: fx.duration, size, glow: 0, space: 'ground' as const };

  // Lay the developing tray flat on the workbench with a recessed basin and raised rim walls; 2D ignores space/z.
  for (const [zf, shade] of [[0, 0.58], [0.03, 0.72], [0.06, 0.86], [0.09, 1]] as const) {
    fx.shape(developingTray, {
      ...common, pos: u => [0, 0, zf * size(u)],
      name: 'tray', color: 'primary', color2: 'secondary', color3: 'core', p: { lip, rimOnly: 0, shade },
    });
  }
  fx.shape(bathPrint, {
    ...common, pos: u => [0, 0, 0.115 * size(u)],
    name: 'print', size: u => size(u) * paper,
    rot: u => skew + (calm ? 0 : 0.036 * Math.sin(phase(u))),
    color: 'core', color2: fx.recoloured('print') ? 'accent' : 'gold', color3: 'secondary',
  });
  fx.shape(tonerCurrent, {
    ...common, pos: u => [0, 0, 0.15 * size(u)],
    name: 'dye', color: fx.recoloured('dye') ? 'primary' : 'gold',
    color2: fx.recoloured('dye') ? 'secondary' : 'gold', color3: 'accent',
    p: { phase, curl, depth, stain: fx.recoloured('dye') ? 0 : 1, arms: 2, spread: u => spread * (0.72 + 0.28 * ease.outCubic(Math.min(1, u / 0.46))) },
  });
  fx.shape(bathRipples, {
    ...common, pos: u => [0, 0, 0.175 * size(u)],
    name: 'ripples', color: 'accent', color2: fx.recoloured('ripples') ? 'core' : 'gold',
    p: { phase: u => start - travel(u) * 0.77, count: Math.max(3, Math.round(count * Math.sqrt(fx.intensity))) },
  });
  for (const [zf, shade] of [[0.125, 0.78], [0.155, 0.9], [0.185, 1]] as const) {
    fx.shape(developingTray, {
      ...common, pos: u => [0, 0, zf * size(u)],
      name: 'tray', color: 'primary', color2: 'secondary', color3: 'core', p: { lip, rimOnly: 1, shade },
    });
  }
  fx.sound('rain', { at: 0.06, pitch: 0.74, volume: 0.23 });
  fx.sound('sweep', { at: 0.23, pitch: 0.72, volume: 0.18 });
}

export default defineEffect({
  id: 'liquid.sepia-tray-swirl', title: 'Sepia dye circling a photo tray', category: 'liquid',
  use: 'Play at the centre of a darkroom workbench as brown toner curls around a photograph in its developing tray.',
  find: {
    en: ['sepia dye circling photo tray', 'brown toner swirling around a print', 'darkroom tray agitation', 'photographic dye bath'],
    zh: ['棕褐色染液绕相片盘旋', '暗房显影盘', '照片调色液漩涡', '相纸周围的染液'],
  },
  events: ['water.splash'], timing: 'once', duration: 3.2, extent: 2.15, extentMax: 2.8,
  kind: 'liquid', objects: ['tray', 'print'],
  params: {
    radius: { default: 2.1, min: 1.45, max: 2.75, about: 'Half-width of the tray and its circulating bath.' },
    lip: { default: 0.09, min: 0.055, max: 0.125, about: 'Width of the rolled rim relative to the tray.' },
    paper: { default: 0.52, min: 0.36, max: 0.63, about: 'Share of the tray spanned by the landscape print.' },
    turns: { default: 1.4, min: 0.55, max: 2.2, about: 'Clockwise revolutions of the main current.' },
    curl: { default: 1, min: 0.45, max: 1.45, about: 'How tightly the dye folds back into an eddy.' },
    spread: { default: 1, min: 0.68, max: 1.32, about: 'How far the tongues of dye reach across the paper.' },
    depth: { default: 1, min: 0.48, max: 1.55, about: 'Concentration of the dark streaks in the bath.' },
    count: { default: 8, min: 4, max: 15, about: 'Number of beads circling along the waterline.' },
  },
  variants: {
    strongTea: { about: 'A concentrated brown bath rolls deep over a small print.', colors: ['#ce803a', '#572613', '#efa955', '#fff2cd'], params: { spread: 1.31, depth: 1.35, paper: 0.41 } },
    cyanotype: { about: 'A slow blue rinse leaves a wide view of the photograph.', colors: ['#47cdd6', '#132954', '#668dee', '#e5fcff'], params: { turns: 0.72, spread: 0.71, paper: 0.61 } },
    brisk: { about: 'A quick rocking bath folds tight eddies around the rim of an empty tray.', speed: 1.2, parts: { print: { off: true } }, params: { turns: 2, curl: 1.4, count: 14 } },
  },
  build, reduced: build,
});
