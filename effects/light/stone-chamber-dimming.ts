import { defineEffect, ease, fade } from '../../core/index.ts';
import { blockRoom, chamberShade, thresholdLight } from '../../shapes/stone-chamber-dimming.ts';

export default defineEffect({
  id: 'light.stone-chamber-dimming',
  title: 'Stone chamber dimming to the edges',
  category: 'light',
  use: 'Play over the screen on entering a vault as the corners sink into darkness around a lit archway.',
  find: {
    en: ['stone chamber dimming to edge', 'dungeon light falloff', 'darkening stone vault', 'arched doorway in shadow', 'crypt vignette'],
    zh: ['石室边缘渐暗', '地牢光照衰减', '石拱门透光', '墓室暗角'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: 4.2,
  extent: 4,
  kind: 'wash',
  objects: ['masonry'],
  params: {
    courses: { default: 8, min: 5, max: 12, about: 'Number of courses of stone across the back wall height.' },
    span: { default: 0.24, min: 0.15, max: 0.35, about: 'Half-width of the arched opening in screen half-heights.' },
    reach: { default: 0.68, min: 0.42, max: 1.05, about: 'Radius of the light left at the end of the dimming.' },
    softness: { default: 0.6, min: 0.25, max: 0.88, about: 'Share of the pool of light taken up by soft shadow.' },
    spread: { default: 0.48, min: 0.12, max: 0.98, about: 'How far the doorway light fans out across the floor.' },
    dimTime: { default: 0.54, min: 0.28, max: 0.74, about: 'Fraction of the scene spent drawing the shadows in.' },
  },
  variants: {
    catacomb: {
      about: 'A narrow slit of amber light falls across the large stones of a burial vault.',
      colors: ['#e9ae68', '#614758', '#ffda84', '#fff4da'], params: { courses: 5, span: 0.16, reach: 0.48, spread: 0.22 },
    },
    moonHall: {
      about: 'A broad silver arch lights a hall of finely laid blue stone.',
      colors: ['#90caff', '#465598', '#9be9ff', '#efffff'], params: { courses: 11, span: 0.34, reach: 1, spread: 0.92, dimTime: 0.7 },
    },
    sealedCrypt: {
      about: 'A sudden green shadow closes over a crypt with no light beyond the arch.',
      colors: ['#89daa9', '#315962', '#b4fac0'], params: { softness: 0.32, dimTime: 0.3, reach: 0.52 }, parts: { doorway: { off: true } },
    },
    goldToGrey: {
      about: 'A golden archway dims to cold grey as the stone chamber closes in around it.',
      colors: ['#ffd700', '#888888', '#888888'], params: { reach: 0.46, softness: 0.88, dimTime: 0.72 },
    },
  },
  build(fx) {
    const { courses, span, reach, softness, spread, dimTime } = fx.p as Record<'courses' | 'span' | 'reach' | 'softness' | 'spread' | 'dimTime', number>;
    const grain = fx.rand.angle();
    const drift = 0.1 * Math.sin(grain);
    const dim = (u: number) => ease.inOut(Math.min(1, Math.max(0, (u - 0.21) / dimTime)));
    const radius = (u: number) => 1.43 + (reach - 1.43) * dim(u);
    const lamp = (u: number) => (1 - 0.24 * dim(u)) * Math.min(1.12, Math.sqrt(fx.intensity));
    const veil = fade(0.23, 0.23);
    fx.post(blockRoom, {
      name: 'masonry', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: fade(0.19, 0.22), p: { courses, span, grain, lamp, reach: radius, tint: fx.recoloured('masonry') ? 1 : 0 },
    });
    fx.post(thresholdLight, {
      name: 'doorway', color: 'primary', color2: 'accent', color3: 'core',
      alpha: fade(0.23, 0.3), p: { span, spread, drift, lamp },
    });
    fx.post(chamberShade, {
      name: 'shadow', color: 'secondary', color2: 'accent',
      alpha: u => veil(u) * (0.32 + 0.64 * dim(u)), p: { reach: radius, softness, drift, tint: fx.recoloured('shadow') ? 1 : 0 },
    });
    fx.signal('covered', 0.98);
    fx.sound('hit', { at: 0.81, volume: 0.16 });
  },
});
