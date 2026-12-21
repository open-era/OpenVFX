import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { fadingEyeLight } from '../../shapes/fading-eye-row.ts';
import { burst } from '../../shapes/basic.ts';
import { watchfulEye } from '../../shapes/watchful-eye.ts';

export default defineEffect({
  id: 'shadow.fading-eye-row',
  title: 'Row of glowing eyes fading',
  category: 'shadow',
  use: 'Place at the midpoint of a line of hidden watchers as their eyes dim one after another and vanish.',
  find: {
    en: ['row of glowing eyes fading', 'line of luminous eyes', 'watchers fading into darkness', 'eyes going dark one by one', 'vanishing slit pupils'],
    zh: ['一排发光的眼睛逐渐消失', '一列眼睛依次熄灭', '暗处的目光渐隐', '发亮的竖瞳'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 2, extent: 3.75, extentMax: 5.95,
  kind: 'glow', objects: ['eyes'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of eyes along the line.' },
    spacing: { default: 1.4, min: 1.16, max: 1.65, about: 'Distance between neighbouring pupils.' },
    size: { default: 0.48, min: 0.35, max: 0.53, about: 'Eye half-width as a share of the spacing.' },
    aperture: { default: 0.55, min: 0.32, max: 0.67, about: 'Height of the open lids relative to the eye width.' },
    iris: { default: 0.36, min: 0.23, max: 0.47, about: 'Radius of the iris around the slit pupil.' },
    stagger: { default: 0.75, min: 0.12, max: 1, about: 'Seconds between the first and last eyes going dark.' },
    fade: { default: 0.77, min: 0.44, max: 0.94, about: 'Seconds each eye takes to dim and close.' },
    aura: { default: 1, min: 0.45, max: 1.35, about: 'Breadth of the light spilling past each lid.' },
  },
  variants: {
    sentries: { about: 'Three large amber sentries narrow their eyes and disappear together.', colors: ['#ffac23', '#932537', '#ffdf76'], params: { count: 3, spacing: 1.65, aperture: 0.36, stagger: 0.12, size: 0.53 } },
    procession: { about: 'Seven small violet eyes wink out in a long wave across a doorway.', colors: ['#ab71ff', '#462395', '#fa9aff'], params: { count: 7, spacing: 1.22, size: 0.4, stagger: 1, fade: 0.44 }, speed: 0.82 },
    paleWatch: { about: 'Four wide turquoise eyes linger with a broad wash of light.', colors: ['#31f5ec', '#195099', '#a3ffc4'], params: { count: 4, aperture: 0.67, aura: 1.35, iris: 0.45, fade: 0.94 }, speed: 0.72 },
  },
  build(fx) {
    const { count, spacing, size, aperture, iris, stagger, fade, aura } = fx.p as Record<'count' | 'spacing' | 'size' | 'aperture' | 'iris' | 'stagger' | 'fade' | 'aura', number>;
    const n = Math.round(count);
    const pitch = spacing * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const gaze = fx.rand.range(-0.13, 0.13);
    const sweep = fx.rand.next() < 0.5 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pitch;
      const r = pitch * size * fx.rand.range(0.91, 1);
      const look = gaze + fx.rand.range(-0.04, 0.04);
      const tilt = fx.rand.range(0.02, 0.13);
      const side = x < 0 ? -1 : 1;
      const order = (sweep > 0 ? i : n - 1 - i) / (n - 1);
      const dur = 1.85 - stagger * (1 - order);
      const brightness = (u: number) => {
        const t = clamp01((1 - u) * dur / Math.min(fade, dur - 0.16));
        return t * t * (3 - 2 * t);
      };
      const opening = keys([0, 0.55], [0.12, 1], [0.3, 0.94], [1, 1]);
      const lid = (u: number) => opening(u) * Math.sqrt(clamp01((brightness(u) - 0.04) / 0.96));
      fx.shape(fadingEyeLight, {
        name: 'radiance', dur, pos: [x, 0], size: u => r * 1.85 * lid(u),
        color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.68,
        alpha: flat ? 1 : brightness,
        p: { aperture: u => aperture * lid(u), spread: aura, solid: flat ? 1 : 0 },
      });
      fx.shape(watchfulEye, {
        name: 'eyes', dur, pos: [x, 0], size: u => r * (0.5 + 0.5 * lid(u)) * Math.min(1, 4 * lid(u) ** 2),
        color: 'core', color2: 'secondary', color3: 'primary', glow: 0.12,
        alpha: flat ? 1 : brightness,
        p: { open: u => aperture * lid(u), iris, side, tilt, gaze: look },
      });
      // The two end stars mark where the sweep starts and finishes.
      if (i === 0 || i === n - 1) {
        fx.shape(burst, {
          name: 'catchlights', dur, pos: [x + (side * look - 0.18) * r, aperture * 0.32 * r],
          color: 'accent', glow: 0.86, size: u => r * 0.46 * clamp01((brightness(u) - 0.36) / 0.64) * opening(u),
          p: { spikes: 4, jitter: 0, sharp: 2.6, inner: 0.28 },
        });
      }
    }
    fx.sound('hit', { volume: 0.14 });
  },
});
