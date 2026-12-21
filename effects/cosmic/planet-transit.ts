import { defineEffect, type Fx } from '../../core/index.ts';
import { transitCorona, transitSun, transitWorld } from '../../shapes/planet-transit.ts';

// A meridian from pole to pole, revolved around the planet's spin axis.
const globe = {
  kind: 'lathe' as const, segments: 28,
  profile: Array.from({ length: 15 }, (_, i): [number, number] => {
    const a = i * Math.PI / 14;
    return [i === 0 || i === 14 ? 0 : Math.sin(a), -Math.cos(a)];
  }),
};

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx) {
  const { radius, planet, impact, tilt, crossing, dimming, rays, reach, rim } = fx.p as
    Record<'radius' | 'planet' | 'impact' | 'tilt' | 'crossing' | 'dimming' | 'rays' | 'reach' | 'rim', number>;
  const phase = fx.rand.range(0, Math.PI * 2);
  const calm = fx.reduced === true;
  const R = radius * Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const size = (u: number) => R * smooth(u / 0.13) * smooth((0.985 - u) / 0.15);
  const travel = calm ? 0.83 : crossing;
  const along = (u: number) => {
    const time = (2 * u - 1) / travel;
    const outer = Math.max(0, Math.abs(time) - 0.86);
    // Slow the apparent motion outside the stellar limb without parking at either end.
    return (1.12 + planet) * Math.sign(time) * (Math.min(0.86, Math.abs(time)) + outer / (1 + 3.6 * outer));
  };
  const x = (u: number) => along(u) * Math.cos(tilt) - impact * Math.sin(tilt);
  const y = (u: number) => along(u) * Math.sin(tilt) + impact * Math.cos(tilt);
  // Fade the outer light between first and second contact, with a deeper dip over the hot centre.
  const obscured = (u: number) => {
    const d = Math.hypot(along(u), impact);
    return smooth((1 + planet - d) / (2 * planet)) * (1 - 0.35 * Math.min(1, d * d));
  };
  const flux = (u: number) => 1 - dimming * obscured(u);
  const height = 0.9 * R;
  const body = (u: number) => R * planet * smooth((u - 0.065) / 0.09) * smooth((0.92 - u) / 0.09);
  // The mesh camera projects up by cos(30°) and away by sin(30°). Resolve
  // the orbit's depth from the original chord so its flat projection stays exact.
  const rise = R * (1.12 + planet) * Math.sin(tilt) / Math.max(0.62, travel);
  const altitude = (u: number) => height + R * impact * Math.cos(tilt) + (2 * u - 1) * rise;
  const orbit = (u: number) => 2 * (Math.sqrt(0.75) - 1) * altitude(u);
  const starDepth = -R * (0.56 + planet);
  fx.shape(transitCorona, {
    pos: [0, height, starDepth - 0.04 * R],
    name: 'corona', dur, size: u => 2 * size(u), color: 'secondary', color2: 'accent', glow: 0.6,
    p: { rays: Math.round(rays), reach, flux, phase: u => phase + (calm ? 0 : 0.14 * u) },
  });
  fx.shape(transitSun, {
    pos: [0, height, starDepth],
    name: 'star', dur, size: u => size(u) / 0.92, color: 'core', color2: 'primary', color3: 'accent', glow: 0,
    p: { flux: u => 0.24 + 0.76 * flux(u), phase: u => phase + (calm ? 0 : u * 0.14) },
  });
  fx.mesh({
    name: 'planet', dur, size: body, geometry: globe,
    pos: [0, 0, altitude(0)], lift: 2 * rise / dur,
    radius: u => Math.hypot(R * x(u), orbit(u)), rot: u => Math.atan2(-orbit(u), R * x(u)),
    color: 'primary', color2: 'accent', color3: 'core', rim: 4 * rim, emissive: 0, fallback: 'none',
  });
  // The unlit hemisphere filters the globe's reflected light, leaving the sunward limb visible.
  fx.shape(transitWorld, {
    name: 'planet', dur, size: u => body(u) / 0.92, alpha: 0.9,
    pos: u => [R * x(u), altitude(u), orbit(u)], color: 'primary', color2: 'accent', color3: 'core', glow: 0,
    p: { sunX: u => -x(u), sunY: u => -y(u), rim, shade: fx.recoloured('planet', true) ? 0.55 : 0.085 },
  });
  fx.sound('whoosh', { at: dur * (0.5 - crossing * 0.25), volume: 0.22, pitch: 0.65 });
  fx.sound('sparkle', { at: dur * (0.5 + crossing * 0.41), volume: 0.16, pitch: 0.9 });
}

export default defineEffect({
  id: 'cosmic.planet-transit', category: 'cosmic', title: 'Planet crossing a star',
  use: 'Place at the centre of a star to show its light dip and recover as a dark planet crosses its face.',
  find: {
    en: ['planet crossing dims star', 'planetary transit', 'exoplanet silhouette', 'partial solar eclipse', 'star dimming and brightening'],
    zh: ['行星凌日', '行星遮挡恒星', '恒星亮度下降', '日偏食', '系外行星剪影'],
  },
  events: ['achievement'], timing: 'once', duration: 3.6, extent: 2.28, extentMax: 3.5,
  center: [0, 0.99],
  kind: 'glow', objects: ['star', 'planet'], elemental: true,
  params: {
    radius: { default: 1.1, min: 0.78, max: 1.35, about: 'Stellar radius in world units.' },
    planet: { default: 0.42, min: 0.21, max: 0.68, about: 'Radius of the passing planet relative to the star.' },
    impact: { default: 0.14, min: -0.64, max: 0.64, about: 'Signed distance of the chord from the stellar centre in star radii.' },
    tilt: { default: 0.17, min: -0.82, max: 0.82, about: 'Inclination of the orbit across the sky in radians.' },
    crossing: { default: 0.66, min: 0.44, max: 0.74, about: 'Fraction of the play spent crossing the star and its edge.' },
    dimming: { default: 0.52, min: 0.16, max: 0.76, about: 'How far the corona dims at central alignment.' },
    rays: { default: 17, min: 8, max: 30, about: 'Number of tapered streamers around the star.' },
    reach: { default: 0.33, min: 0.17, max: 0.44, about: 'Length of the streamers in stellar diameters.' },
    rim: { default: 0.1, min: 0.045, max: 0.22, about: 'Thickness of the sunlit atmosphere around the planet.' },
  },
  variants: {
    grazing: { about: 'A small planet skims the lower limb on a steep descending track.', params: { planet: 0.26, impact: -0.63, tilt: -0.69, crossing: 0.52 } },
    giant: { about: 'A gas giant cuts a deep notch in the starlight during a slow central transit.', params: { planet: 0.67, impact: 0, tilt: 0, dimming: 0.74, crossing: 0.74 }, speed: 0.8 },
    redDwarf: { about: 'A copper star with short flares silhouettes a planet with a thick bright rim.', colors: ['#ff793b', '#b72c40', '#ffbf53', '#ffefd0'], params: { radius: 0.88, reach: 0.19, rays: 10, rim: 0.21, tilt: 0.69 } },
  },
  build, reduced: build,
});
