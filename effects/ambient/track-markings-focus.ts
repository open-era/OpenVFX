import { defineEffect, ease } from '../../core/index.ts';
import { trackPaint } from '../../shapes/track-markings-focus.ts';

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

export default defineEffect({
  id: 'ambient.track-markings-focus', category: 'ambient', title: 'Track markings drift into focus',
  use: 'Place on the track at the starting grid as a racer looks down and the painted lanes come into focus.',
  find: {
    en: ['track markings drift into focus', 'blurred race track lines sharpen', 'lane markings coming into focus', 'starting grid focus pull', 'checkered finish line reveal'],
    zh: ['跑道标线逐渐清晰', '赛道线对焦', '起跑区由模糊到清晰', '方格终点线显现'],
  },
  events: ['level.start'], timing: 'once', duration: 2, extent: 2.85, extentMax: 3.85,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 2.55, min: 1.85, max: 3.4, about: 'Half-size of the patch of track in view.' },
    lanes: { default: 4, min: 2, max: 5, about: 'Number of marked lanes across the grid.' },
    bend: { default: 0.12, min: -0.16, max: 0.18, about: 'Signed curvature of the lanes on the approach.' },
    weight: { default: 0.017, min: 0.012, max: 0.023, about: 'Half-width of a paint stroke relative to the patch radius.' },
    stripe: { default: 0.095, min: 0.068, max: 0.15, about: 'Size of each square along the finish stripe.' },
    stagger: { default: 0.22, min: 0.05, max: 0.4, about: 'Distance between first and last starting boxes in patch radii.' },
    lock: { default: 0.56, min: 0.35, max: 0.68, about: 'Fraction of the shot when the paint becomes sharp.' },
    blur: { default: 0.12, min: 0.06, max: 0.17, about: 'Initial spread of the unfocused paint in patch radii.' },
    drift: { default: 0.095, min: 0.025, max: 0.17, about: 'Sideways travel of the view before focus settles.' },
  },
  variants: {
    sprint: { about: 'Two broad lanes and bold checks snap into view for a head-to-head sprint.', params: { lanes: 2, weight: 0.022, stripe: 0.145, lock: 0.36, bend: 0 }, speed: 1.25 },
    hairpin: { about: 'A cool blue five-lane grid curves left with closely spaced finish checks.', params: { lanes: 5, bend: -0.16, stripe: 0.072, stagger: 0.37 }, colors: ['#77dfff', '#3849bb', '#b6ffdb'] },
    dawn: { about: 'Warm paint comes slowly into view through strong defocus on a quiet track.', params: { lanes: 3, lock: 0.67, drift: 0.16, blur: 0.165 }, colors: ['#ffba65', '#b24c57', '#fff3cf'], speed: 0.85 },
  },
  build(fx) {
    const { radius, lanes, bend, weight, stripe, stagger, lock, blur, drift } = fx.p as Record<
      'radius' | 'lanes' | 'bend' | 'weight' | 'stripe' | 'stagger' | 'lock' | 'blur' | 'drift', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const angle = fx.rand.range(-0.135, 0.135);
    const finish = fx.rand.range(-0.22, -0.095);
    const travel = fx.reduced ? 0 : size * drift * (fx.rand.next() < 0.5 ? -1 : 1);
    const clear = (u: number) => 1 - smooth((u - 0.74) / 0.225);
    const focus = (u: number) => 1.18 * smooth((u - 0.055) / (lock - 0.055));
    const pos = (u: number): [number, number] => {
      const offset = travel * (1 - smooth(u / lock));
      return [offset, -0.53 * offset];
    };
    const plane = {
      space: 'ground' as const, dur: 2, size, rot: angle, pos, glow: 0,
      alpha: (u: number) => fx.look.solid > 0 ? (clear(u) > 0 ? 1 : 0) : smooth(u / 0.09) * clear(u),
    };
    const paint = { lanes: Math.round(lanes), bend, weight, stripe, stagger, finish, focus, blur: fx.reduced ? blur * 0.45 : blur, clear };
    fx.shape(trackPaint, { ...plane, name: 'lanes', color: 'primary', color2: 'secondary', color3: 'core', p: { ...paint, coat: 0 } });
    fx.shape(trackPaint, { ...plane, name: 'grid', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...paint, coat: 1 } });
    fx.shape(trackPaint, { ...plane, name: 'finish', color: 'secondary', color2: 'core', color3: 'accent', p: { ...paint, coat: 2 } });
    fx.sound('whoosh', { at: 0.04, pitch: 0.82, volume: 0.12 });
  },
});
