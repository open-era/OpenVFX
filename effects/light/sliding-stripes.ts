import { defineEffect } from '../../core/index.ts';
import { slidingStripes } from '../../shapes/sliding-stripes.ts';

function project(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { count, tilt, width, smear, fabric, widen, travel, radius } = fx.p as Record<'count' | 'tilt' | 'width' | 'smear' | 'fabric' | 'widen' | 'travel' | 'radius', number>;
  const phase = (u: number) => (calm ? 0.045 * Math.sin(2 * Math.PI * u)
    : (u - 0.5) * Math.round(travel) + 0.035 * Math.sin(2 * Math.PI * u));
  const beam = (u: number) => width + (0.8 - width) * widen * (calm ? 0.5 : Math.sin(Math.PI * u) ** 2);
  const size = radius * Math.sqrt(fx.intensity);
  const layer = (pass: number) => ({
    size, dur: 3, space: 'ground' as const, pos: [0, 0, 0.025 * radius * pass] as const,
    p: { phase, count, tilt, beam, smear, fabric, pass },
    close: { size: (u: number) => Math.max(0, 1 - u * 1.35) ** 2 },
  });
  fx.sound('whoosh', { volume: 0.16 });
  fx.shape(slidingStripes, { ...layer(0), name: 'shadows', color: 'secondary', glow: 0 });
  fx.shape(slidingStripes, { ...layer(1), name: 'afterglow', color: 'accent', color2: 'secondary', glow: 0.12 });
  fx.shape(slidingStripes, { ...layer(2), name: 'stripes', color: 'primary', color2: 'accent', color3: 'core', glow: 0.28 });
}

export default defineEffect({
  id: 'light.sliding-stripes',
  title: 'Sliding light and dark stripes',
  category: 'light',
  use: 'Centre this pool of slatted light over a surface as shadows slide past a window or screen.',
  find: {
    en: ['sliding light dark stripes', 'moving bands of light and shadow', 'sun through moving blinds', 'striped window light'],
    zh: ['明暗条纹滑动', '百叶窗光影', '移动的条状光斑', '光带扫过'],
  },
  events: ['objective'],
  timing: 'loop', duration: 3, release: 0.48,
  extent: 2.3, extentMax: 3.1,
  kind: 'lightcast', objects: [],
  params: {
    count: { default: 4.6, min: 1.2, max: 8, about: 'Number of light and shadow pairs across the projection.' },
    tilt: { default: 0.47, min: -0.85, max: 0.85, about: 'Slope of the slats from left leaning to right leaning.' },
    width: { default: 0.42, min: 0.13, max: 0.64, about: 'Fraction of each pair taken up by bright light.' },
    smear: { default: 0.32, min: 0.12, max: 0.92, about: 'Share of the shadow filled by each stripe’s trailing colour.' },
    travel: { default: 2, min: 1, max: 4, about: 'Whole stripe spacings that pass in one cycle.' },
    radius: { default: 2.25, min: 1.2, max: 3, about: 'Half size of the area catching the projection.' },
    widen: { default: 0.12, min: 0, max: 1, about: 'How far the slats open at mid-cycle, with 0 for steady width.' },
    fabric: { default: 0, min: 0, max: 1, about: 'Shape the light to fit a folded shirt, with 0 for a flat surface.' },
  },
  variants: {
    shirtLight: {
      about: 'A narrow light stripe widens over the creases of a short-sleeved shirt.',
      params: { count: 1.2, tilt: -0.18, width: 0.13, widen: 0.63, fabric: 1, travel: 1, smear: 0.15 },
      colors: ['#ffd580', '#60709d', '#e28d56', '#fffbd6'],
    },
    greenSmear: {
      about: 'A bright green stripe leaves a long emerald smear as it moves across the surface.',
      colors: ['#49ff81', '#145644', '#00d475', '#dcffad'],
      params: { count: 1.55, tilt: 0.16, width: 0.18, smear: 0.92, travel: 1, widen: 0 },
    },
    fineBlinds: {
      about: 'Thin parallel slivers rake the other way through tightly spaced blinds.',
      params: { count: 8, tilt: -0.75, width: 0.26, smear: 0.18, travel: 3 },
    },
    grassShadows: {
      about: 'Soft green slat shadows drift slowly across a sunlit lawn.',
      colors: ['#c6f05e', '#123a1f', '#5cb83d', '#f1ffbf'],
      params: { count: 6.4, tilt: 0.62, width: 0.38, smear: 0.14, travel: 1, widen: 0.05, radius: 2.45 },
      speed: 0.55,
    },
    hazardBlink: {
      about: 'Slow yellow and black hazard stripes flash wider and narrower as they slide diagonally across the floor.',
      colors: ['#ffd400', '#1c1608', '#ff9a00', '#fff7c4'],
      params: { count: 4.2, tilt: -0.65, width: 0.22, smear: 0.14, travel: 1, widen: 1, radius: 2.3, fabric: 0 },
      speed: 0.45,
      glow: 0.8,
    },
    moire: {
      about: 'Two angled sets of blind slats slide across each other, forming drifting moire interference bands.',
      colors: ['#ffdf9c', '#10131c', '#e0a85a', '#fff3d0'],
      params: { count: 8, tilt: 0.18, width: 0.46, smear: 0.18, travel: 1, widen: 0, radius: 2.2 },
      parts: {
        shadows: { rotation: 0.16, speed: 2 },
        afterglow: { off: true },
        stripes: { rotation: -0.12, speed: 1, opacity: 0.66 },
      },
    },
  },
  build(fx) { project(fx, false); },
  reduced(fx) { project(fx, true); },
});
