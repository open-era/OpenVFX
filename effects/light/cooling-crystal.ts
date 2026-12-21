import { bump, clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { crystalCut, crystalGleam } from '../../shapes/cooling-crystal.ts';

export default defineEffect({
  id: 'light.cooling-crystal',
  title: 'Hot crystal cooling to blue',
  category: 'light',
  use: 'Centre on a spent power gem as the tips cool first and the last pocket of heat goes out.',
  find: {
    en: ['hot crystal cooling to blue', 'glowing gem losing heat', 'red hot crystal turning icy blue', 'faceted power stone cooldown'],
    zh: ['炽热水晶冷却变蓝', '发光宝石降温', '红热晶体渐变冰蓝', '能量宝石冷却'],
  },
  events: ['ui.ready'],
  timing: 'once', duration: 2.2,
  extent: 1.65, extentMax: 2.2,
  kind: 'glow', objects: ['crystal'], elemental: true,
  params: {
    radius: { default: 1.6, min: 1, max: 2.1, about: 'Half size of the prism and its halo in units.' },
    breadth: { default: 0.39, min: 0.24, max: 0.56, about: 'Width of the prism relative to its height.' },
    shoulder: { default: 0.35, min: 0.24, max: 0.51, about: 'Height where the parallel sides meet the pointed caps.' },
    table: { default: 0.43, min: 0.25, max: 0.61, about: 'Share of the stone occupied by the broad front facet.' },
    cooling: { default: 0.66, min: 0.4, max: 0.8, about: 'Fraction of the play before the heart loses its heat.' },
    reach: { default: 0.21, min: 0.08, max: 0.24, about: 'Spread of the hot halo beyond each facet.' },
    polish: { default: 0.67, min: 0.18, max: 1, about: 'Strength of the polished ridges and inner reflection.' },
    glints: { default: 4, min: 2, max: 7, about: 'Number of highlights that catch on cooled edges.' },
    gleam: { default: 0.175, min: 0.1, max: 0.23, about: 'Radius of the largest reflected star relative to the prism.' },
  },
  variants: {
    needle: { about: 'A slender, long cut flashes cold almost immediately.', params: { breadth: 0.25, shoulder: 0.5, cooling: 0.42, glints: 2 }, speed: 1.35 },
    sapphire: { about: 'A wide sapphire slowly sheds orange heat across its short facets.', colors: { primary: '#2373ff', secondary: '#152479', accent: '#91ecff', core: '#fff3cd' }, params: { breadth: 0.55, shoulder: 0.25, cooling: 0.79, table: 0.56, polish: 1 } },
    amethyst: { about: 'A violet jewel cools from rose to purple under large star reflections.', colors: { primary: '#9959ed', secondary: '#4a208a', accent: '#ffbaff', bad: '#d6336a', gold: '#ff937d' }, params: { radius: 1.26, gleam: 0.21, glints: 6, reach: 0.11 } },
  },
  build(fx) {
    const { radius, breadth, shoulder, table, cooling, reach, polish, glints, gleam } = fx.p as Record<
      'radius' | 'breadth' | 'shoulder' | 'table' | 'cooling' | 'reach' | 'polish' | 'glints' | 'gleam', number>;
    const dur = fx.duration;
    const span = radius * Math.sqrt(fx.intensity);
    const exit = fall(0.8, ease.smooth);
    const size = (u: number) => span * exit(Math.min(1, u / 0.94));
    const cold = (u: number) => clamp01((u - 0.055) / (cooling - 0.055));
    const offset = fx.rand.range(-0.105, 0.105);
    const cut = { breadth, shoulder, table, offset, reach, polish, cold };
    const hot = !fx.recoloured('heat') && !fx.look.element;
    const flat = fx.look.solid > 0 && !fx.look.element;
    const coolFace = flat && !fx.recoloured('crystal') ? 'accent' : 'primary';
    const coolRim = flat && !fx.recoloured('halo') ? 'accent' : 'primary';
    const ember = !fx.recoloured('halo') && !fx.look.element;
    fx.shape(crystalCut, {
      name: 'halo', dur, size, color: ember ? 'gold' : 'accent', color2: coolRim, color3: coolRim === 'accent' ? 'accent' : 'secondary',
      glow: 0.86, p: { ...cut, pass: 0 },
    });
    fx.shape(crystalCut, {
      name: 'crystal', dur, size, color: coolFace, color2: coolFace === 'accent' ? 'accent' : 'secondary', color3: 'core',
      glow: 0.04, p: { ...cut, pass: 1 },
    });
    fx.shape(crystalCut, {
      name: 'heat', dur: dur*cooling, size: span,
      color: hot ? 'bad' : 'secondary', color2: hot ? 'gold' : 'accent',
      color3: hot && fx.look.backdrop === 'light' ? 'gold' : 'core',
      glow: 0.14, p: { ...cut, pass: 2, cold: u => cold(u*cooling) },
    });
    const count = Math.max(1, Math.round(glints * Math.sqrt(fx.intensity) * (fx.reduced ? 0.5 : 1)));
    const peak = bump(0.33);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const y = (i % 3 ? -1 : 1) * shoulder * fx.rand.range(0.53, 1);
      const r = span * gleam * fx.rand.range(0.82, 1);
      const start = 0.38*cooling + (0.63 - 0.38*cooling) * i/Math.max(1, count-1);
      fx.shape(crystalGleam, {
        name: 'glints', at: dur*start, dur: dur*0.16, pos: [side*breadth*span, y*span],
        size: u => r*peak(u), color: 'accent', color2: 'core', glow: 0.65,
      });
    }
    fx.sound('sweep', { volume: 0.24, pitch: 0.78 });
  },
});
