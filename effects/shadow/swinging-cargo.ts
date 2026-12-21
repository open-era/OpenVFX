import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { cargoCast } from '../../shapes/cargo-cast.ts';

type Control = 'radius' | 'swing' | 'width' | 'height' | 'sling' | 'gauge' | 'slats' | 'shade' | 'stripe' | 'lag';

function build(fx: Fx<Control>) {
  const { radius, swing, width, height, sling, gauge, slats, shade, stripe, lag } = fx.p as Record<Control, number>;
  const phase = fx.rand.range(-0.45, 0.45);
  const heading = fx.rand.range(-0.15, 0.15);
  const phaseAt = (u: number) => phase + (fx.reduced ? 0.76 : 2 * Math.PI * u);
  const angle = (u: number) => swing * Math.cos(phaseAt(u));
  const lean = (u: number) => swing * lag * Math.cos(phaseAt(u) - 0.74);
  const size = radius * Math.sqrt(fx.intensity);
  const close = fx.reduced
    ? { p: { aperture: keys([0, 1], [0.8, -0.12], [1, -0.12]) } }
    : { size: keys([0, 1], [0.15, 0.95], [0.47, 0.44], [0.73, 0]) };
  for (const [pass, name] of (['dock', 'stripes', 'rigging', 'shadow'] as const).entries()) {
    fx.shape(cargoCast, {
      name, space: 'ground', size, glow: 0, close,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { pass, aperture: 1.04, angle, lean, heading, width, height, sling, gauge, slats: Math.round(slats), shade, stripe },
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 0.48, volume: 0.048 });
}

export default defineEffect({
  id: 'shadow.swinging-cargo', title: 'Swinging cargo shadow', category: 'shadow',
  use: 'Place beneath a crane to show a suspended crate swinging across a lit loading bay.',
  find: {
    en: ['swinging cargo shadow', 'swaying crate shadow', 'crane load swinging overhead', 'suspended freight silhouette', 'hoist shadow on the dock'],
    zh: ['吊运货物摆动的影子', '摇晃的木箱投影', '起重机吊货阴影', '码头吊索和货箱剪影'],
  },
  kind: 'shadow', objects: ['dock', 'stripes'], events: [],
  timing: 'loop', duration: 4, release: 0.56, extent: 2.8, extentMax: 4,
  params: {
    radius: { default: 2.8, min: 1.75, max: 4, about: 'Half-width of the illuminated loading bay in world units.' },
    swing: { default: 0.39, min: 0.13, max: 0.46, about: 'Peak swing of the hoist cable in radians.' },
    width: { default: 0.32, min: 0.21, max: 0.38, about: 'Half-width of the crate in light radii.' },
    height: { default: 0.5, min: 0.32, max: 0.56, about: 'Height of the crate before projection in light radii.' },
    sling: { default: 0.48, min: 0.31, max: 0.55, about: 'Drop from the hoist eye to the crate lid in light radii.' },
    gauge: { default: 0.021, min: 0.015, max: 0.032, about: 'Thickness of the cable and both sling shadows.' },
    slats: { default: 4, min: 3, max: 6, about: 'Number of boards interrupted by slits of light.' },
    shade: { default: 0.86, min: 0.62, max: 0.97, about: 'Darkness of the load and its supporting cables.' },
    stripe: { default: 0.18, min: 0.11, max: 0.29, about: 'Spacing of the diagonal safety stripes in light radii.' },
    lag: { default: 0.26, min: 0.04, max: 0.38, about: 'Share of the swing carried into the delayed tilt of the load.' },
  },
  variants: {
    heavyLift: { about: 'A broad, densely boarded load sways slowly on thick cables.', speed: 0.68,
      params: { width: 0.38, height: 0.56, gauge: 0.031, slats: 6, swing: 0.19, lag: 0.07 } },
    express: { about: 'A small package sweeps rapidly across a warm yellow loading zone.', speed: 1.42,
      colors: ['#f4ae45', '#432b43', '#fff3aa'], params: { width: 0.22, height: 0.35, swing: 0.46, lag: 0.38, stripe: 0.13 } },
    nightShift: { about: 'A short sling casts a deep shadow across a blue floodlit dock without lane markings.',
      colors: ['#589cd7', '#20204a', '#98ebff'], parts: { stripes: { off: true } }, params: { sling: 0.31, shade: 0.96, slats: 3 } },
  },
  build, reduced: build,
});
