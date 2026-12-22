import { defineEffect, ease, fade } from '../../core/index.ts';
import { eveningSky, eveningWater, flutedColumn } from '../../shapes/sunset-ribbed-column.ts';

export default defineEffect({
  id: 'shadow.sunset-ribbed-column',
  title: 'Dark ribbed column against sunset',
  category: 'shadow',
  use: 'Center on a coastal ruin to mark the end of the day as the sun sinks behind a fluted stone pillar.',
  find: {
    en: ['dark ribbed column against sunset', 'fluted pillar silhouette', 'backlit temple column', 'stone pillar at dusk', 'sun setting over the sea behind ruins'],
    zh: ['夕阳下的深色棱柱', '落日逆光石柱', '日落时的凹槽圆柱剪影', '海边神殿遗迹', '黄昏的柱子'],
  },
  events: ['level.complete'],
  kind: 'rim',
  objects: ['column'],
  timing: 'once',
  duration: 4.8,
  extent: 3.2,
  extentMax: 4.2,
  params: {
    radius: { default: 3.2, min: 2.1, max: 4.2, about: 'Half-width of the sunset vista in world units.' },
    shaft: { default: 0.18, min: 0.125, max: 0.245, about: 'Half-width of the stone shaft relative to the vista radius.' },
    ribs: { default: 6, min: 4, max: 9, about: 'Number of flutes carved across the visible face.' },
    rim: { default: 0.7, min: 0.25, max: 1.2, about: 'Strength of the light grazing each ridge and the capital.' },
    sun: { default: 0.3, min: 0.18, max: 0.4, about: 'Radius of the setting sun relative to the vista radius.' },
    offset: { default: 0.23, min: 0.08, max: 0.4, about: 'Horizontal distance of the sun to the right of center.' },
    descent: { default: 0.55, min: 0.28, max: 0.74, about: 'Distance the sun travels down to the horizon.' },
    breeze: { default: 0.65, min: 0.2, max: 1.3, about: 'Speed of cloud drift and of ripples across the reflection.' },
  },
  variants: {
    lastLight: { about: 'A huge copper sun slips behind a massive, deeply carved column.', colors: ['#ffae55', '#482140', '#ec5143', '#fff6b3'], params: { shaft: 0.235, ribs: 4, sun: 0.4, offset: 0.09, descent: 0.32 } },
    moonrise: { about: 'A small silver disc hangs low beside a slender pillar in blue twilight.', colors: ['#83cbff', '#201945', '#6655be', '#f6fcff'], params: { sun: 0.19, shaft: 0.13, offset: 0.38, breeze: 0.25, descent: 0.28 }, speed: 0.72 },
    windyCape: { about: 'Quick waves scatter the light across the sea below nine bright ribs.', params: { breeze: 1.3, ribs: 9, rim: 1.2, shaft: 0.22, descent: 0.73 }, speed: 1.25 },
  },
  build(fx) {
    const { radius, shaft, ribs, rim, sun, offset, descent, breeze } = fx.p as Record<
      'radius' | 'shaft' | 'ribs' | 'rim' | 'sun' | 'offset' | 'descent' | 'breeze', number>;
    const phase = fx.rand.range(0, 3);
    const open = fade(0.12, 0.18);
    const size = (u: number) => radius * Math.sqrt(fx.intensity) * ease.smooth(open(Math.min(1, u / 0.97)));
    const drift = (u: number) => phase + breeze * u * (fx.reduced ? 0.14 : 1);
    const height = (u: number) => -0.36 + descent * (1 - (fx.reduced ? 0.42 + 0.16 * u : u));
    const light = (u: number) => 0.38 + 0.62 * ease.smooth(Math.min(1, (height(u) + 0.36) / 0.25));
    const stoneSeed = fx.rand.range(0, 5);
    const backPos = (u: number): [number, number, number] => [0, 0, -0.18 * size(u)];
    fx.shape(eveningSky, {
      name: 'sunset', facing: 'upright', pos: backPos, size, glow: 0, color: fx.recoloured('sunset') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { drift, height, offset, sun },
    });
    fx.shape(eveningWater, {
      name: 'sea', facing: 'upright', pos: backPos, size, glow: 0, color: 'secondary', color2: 'primary', color3: fx.recoloured('sea') ? 'accent' : 'gold',
      p: { drift, light, offset, sun },
    });
    // Sculpt the foreground fluted column across 9 tight upright slices standing proud of the horizon.
    for (let slice = 0; slice <= 8; slice += 1) {
      const shade = 1 - 0.06 * (8 - slice);
      fx.shape(flutedColumn, {
        name: 'column', facing: 'upright',
        pos: u => [0, 0, slice * 0.024 * size(u)],
        size, glow: 0, color: 'primary', color2: 'secondary', color3: fx.recoloured('column') ? 'accent' : 'gold',
        p: { shaft, ribs: Math.round(ribs), rim: u => rim * shade * light(u), height, stone: stoneSeed },
      });
    }
    fx.sound('whoosh', { pitch: 0.65, volume: 0.19 });
  },
});
