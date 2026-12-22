import { defineEffect, ease } from '../../core/index.ts';
import { thawBasin } from '../../shapes/thaw-basin.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'shadow.melting-snow-bowls',
  title: 'Melting snow bowls casting shadows',
  category: 'shadow',
  use: 'Centre on snow hit by warm water to show hollow drifts sinking into melt pools as their shadows recede.',
  find: {
    en: ['melting snow bowls casting shadows', 'snow cups thawing', 'shrinking snow shadows', 'sun cups in snow', 'spring meltwater puddles'],
    zh: ['融化的雪碗投下阴影', '消融的雪窝', '积雪凹坑投影', '融雪水洼', '春雪消融'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.6,
  extent: 3.05, extentMax: 4.15,
  kind: 'shadow', objects: [],
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of snow bowls thawing in the patch.' },
    radius: { default: 1, min: 0.74, max: 1.19, about: 'Radius of the main bowl before the thaw.' },
    spread: { default: 1, min: 0.83, max: 1.2, about: 'Spacing between the snow hollows.' },
    depth: { default: 0.35, min: 0.18, max: 0.48, about: 'Height of the snow shelf above the ground in bowl radii.' },
    lip: { default: 0.33, min: 0.19, max: 0.51, about: 'Thickness of the snowy rim around each pool.' },
    length: { default: 1.13, min: 0.48, max: 1.68, about: 'Reach of the cast shadows before the rims sink.' },
    thawTime: { default: 0.65, min: 0.42, max: 0.75, about: 'Fraction of the play until the snow has melted away.' },
    runoff: { default: 1.32, min: 0.91, max: 1.61, about: 'Final width of the melt pools relative to the original bowls.' },
    roughness: { default: 1, min: 0.32, max: 1.46, about: 'Amount of scalloping along the snow and water edges.' },
  },
  variants: {
    lastDrift: { about: 'One deep, slow-melting hollow casts a long evening shadow.', params: { count: 1, radius: 1.19, depth: 0.47, length: 1.65, thawTime: 0.75 }, speed: 0.78 },
    slush: { about: 'A scatter of shallow cups quickly gives way to wide puddles.', params: { count: 5, radius: 0.8, depth: 0.21, length: 0.55, thawTime: 0.45, runoff: 1.58 } },
    glacier: { about: 'Thick blue ice shelves rim small pools in a pair of shaded hollows.', colors: ['#8fccea', '#344573', '#65bae3', '#f2fcff'], params: { count: 2, lip: 0.49, runoff: 0.97, roughness: 1.42 } },
    sunlitRims: { about: 'Warm low sun lights bright golden rims around shallow snow hollows that melt slowly.', colors: ['#ffd27a', '#3d3468', '#ffe9b0', '#fffbe8'], params: { count: 4, radius: 0.9, spread: 1.04, depth: 0.44, lip: 0.51, length: 0.86, thawTime: 0.75, runoff: 0.91, roughness: 0.76 }, speed: 0.85 },
  },
  build(fx) {
    const { count, radius, spread, depth, lip, length, thawTime, runoff, roughness } = fx.p as Record<
      'count' | 'radius' | 'spread' | 'depth' | 'lip' | 'length' | 'thawTime' | 'runoff' | 'roughness', number>;
    const k = Math.sqrt(fx.intensity);
    const water = fx.look.solid > 0 ? 'accent' : 'primary';
    const spots = [[-0.51, -0.48, 1.06], [-1.25, 0.86, 0.7], [0.98, 0.54, 0.79], [1.34, -0.98, 0.5], [0.03, 1.53, 0.48]] as const;
    const bowls = spots.slice(0, Math.round(count)).map(([a, b, r]) => {
      const x = k * ((count < 1.5 ? -0.24 : a*spread) + fx.rand.range(-0.075, 0.075));
      const y = k * ((count < 1.5 ? 0 : b*spread) + fx.rand.range(-0.06, 0.06));
      const w = k * radius * r * fx.rand.range(0.94, 1.04);
      const seed = fx.rand.range(1, 55);
      const start = fx.rand.range(0.055, 0.11);
      const melt = (u: number) => smooth((u-start)/(thawTime*(0.71+0.29*r)));
      const open = (u: number) => smooth(u/0.095);
      const snow = (u: number) => w*open(u)*(1-0.37*melt(u))*(1-smooth((melt(u)-0.66)/0.34));
      const wet = (u: number) => w*runoff*smooth(melt(u)*1.28)*(1-smooth((u-0.73)/0.24));
      const reach = (u: number) => length*(0.62+depth)*(1-0.89*melt(u));
      const clock = (u: number) => u*(fx.reduced ? 0.42 : 2.8);
      return { x, y, snow, wet, reach, detail: { seed, melt, depth, lip, roughness, clock } };
    }).sort((a,b) => b.y-a.y);

    for (const { x, y, snow, reach, detail } of bowls) {
      fx.shape(thawBasin, {
        name: 'shadows', space: 'ground', glow: 0, color: fx.recoloured('shadows') ? 'secondary' : 'dark', color2: 'secondary',
        pos: u => [x+0.5*snow(u)*reach(u), y-0.32*snow(u)*reach(u), 0.01],
        size: [u => snow(u)*(1.12+0.5*reach(u)), u => snow(u)*(0.67+0.32*reach(u))],
        p: { ...detail, pass: 0, reach },
      });
    }
    for (const { x, y, wet, detail } of bowls) {
      fx.shape(thawBasin, {
        name: 'meltwater', space: 'ground', pos: [x, y, 0.025], glow: 0, color: 'secondary', color2: fx.recoloured('meltwater') ? 'primary' : water, color3: 'core',
        size: [u => wet(u)*1.26, u => wet(u)*0.74], p: { ...detail, pass: 1 },
      });
    }
    for (const { x, y, snow, detail } of bowls) {
      fx.shape(thawBasin, {
        name: 'snow', space: 'ground', pos: [x, y, 0.055], glow: 0, color: 'core', color2: 'primary',
        color3: fx.recoloured('snow') || fx.look.solid === 0 ? 'secondary' : 'accent',
        size: [u => snow(u)*1.19, u => snow(u)*1.15], p: { ...detail, pass: 2, frost: fx.recoloured('snow') ? 0 : 0.91 },
      });
    }
    fx.sound('drip', { at: 0.42*thawTime*fx.duration, volume: 0.24, pitch: 1.18 });
    fx.sound('drip', { at: 0.81*thawTime*fx.duration, volume: 0.16, pitch: 0.92 });
  },
});
