import { defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudBankDepth } from '../../shapes/weather-cloud-ascent-depth.ts';

type Param = 'climb' | 'billows' | 'height' | 'drift' | 'curl' | 'sunlight' | 'approach';

/** Effect units spanning one half-screen-height of the sky view (the declared extent 4 plus the 8% preview room). */
const FRAME = 4.32;
/** Highest and lowest reach of a bank's billows from its strip centre, in units of crown height. */
const CROWN = 2.1;
const SHELF = 1.25;
/** Furthest a bank's box reaches from the origin: inside the declared extent's reach while its cloud band passes the frame edge. */
const BOX = 5;

function ascent(fx: Fx<Param>, calm: boolean): void {
  const { climb, billows, height, drift, curl, sunlight, approach } = fx.p;
  const envelope = fade(0.23, 0.25);
  const power = Math.sqrt(fx.intensity);
  const climbAt = (u: number) => calm ? 0 : 0.45 * u + 0.55 * ease.smooth(u) - 0.5;
  // Three cloud tiers at three altitudes and depths. Far shelves are thinner and finer; the near bank is the thickest.
  // Each tier is a ray-marched volume cloud whose ordinary fallback is the same cumulus bank in the 2D view. The
  // bank's box is the part of its cloud band inside the square view, so it stays upright and in frame as it climbs past.
  for (const [name, depth, level, salt, color, color2, color3] of [
    ['highClouds', 0.45, 0.53, 1, 'accent', 'primary', 'core'],
    ['middleClouds', 0.72, 0.01, 8, 'primary', 'secondary', 'core'],
    ['nearClouds', 1, -0.56, 16, 'primary', 'secondary', 'accent'],
  ] as const) {
    const strip = (u: number) => level - climbAt(u) * climb * depth
      - (calm ? 0 : (1 - depth) * 0.68 * climb * ease.smooth(Math.max(0, (u - 0.56) / 0.44)));
    const spanAt = (u: number) => (2.3 * depth / billows) * (1 + approach * depth * climbAt(u)) * power * FRAME;
    const crown = (u: number) => Math.min(BOX, strip(u) * FRAME + CROWN * height * spanAt(u));
    const shelf = (u: number) => Math.max(-BOX, strip(u) * FRAME - SHELF * height * spanAt(u));
    const centreAt = (u: number) => (crown(u) + shelf(u)) * 0.5;
    const halfAt = (u: number) => Math.max(0, (crown(u) - shelf(u)) * 0.5);
    fx.volume({
      name, material: 'steam', fallback: cloudBankDepth,
      pos: (u) => [0, centreAt(u)],
      size: [(u) => FRAME, halfAt],
      thickness: 0.34 + 0.32 * depth, density: 1.8, turbulence: 1.15, flow: 0.6,
      color, color2, color3, glow: 0,
      alpha: (u) => calm ? 0.24 * Math.sin(Math.PI * u) ** 2 : ease.smooth(envelope(u)) * (0.58 + 0.28 * depth),
      p: {
        span: spanAt,
        height,
        offset: (u) => drift * depth * climbAt(u) * FRAME,
        level: (u) => strip(u) * FRAME,
        center: centreAt,
        half: halfAt,
        view: FRAME,
        salt, curl, light: sunlight, haze: 0.34 - depth * 0.16,
      },
    });
  }
  fx.sound('whoosh', { at: fx.duration * 0.14, pitch: 0.65, volume: 0.36 });
  fx.sound('sweep', { at: fx.duration * 0.43, pitch: 0.86, volume: 0.25 });
}

export default defineEffect({
  id: 'weather.cloud-ascent',
  title: 'Cloud ascent',
  category: 'weather',
  use: 'Play across the view as the camera climbs through three tiers of sunlit clouds and clears their tops.',
  find: {
    en: ['camera rising into layered clouds', 'fly up through clouds', 'cloud bank parallax', 'climb above the clouds', 'sky ascent', 'cumulus flythrough'],
    zh: ['镜头上升穿过层云', '飞越云海', '穿云而上', '云层视差', '积云升空'],
  },
  events: ['level.start', 'level.complete'],
  timing: 'once',
  duration: 5.4,
  extent: 4,
  kind: 'fog',
  objects: [],
  params: {
    climb: { default: 3.1, min: 2.2, max: 4.2, about: 'Vertical distance travelled past the nearest bank in half-screen heights.' },
    billows: { default: 4.6, min: 3.4, max: 6.8, about: 'How many billows divide each bank across a square view.' },
    height: { default: 0.81, min: 0.52, max: 1.15, about: 'Height of the crowns relative to their width.' },
    drift: { default: 0.34, min: -0.85, max: 0.85, about: 'Sideways camera travel across the cloud banks.' },
    curl: { default: 1, min: 0.5, max: 1.48, about: 'Size of the smaller curls on the shoulders of the clouds.' },
    sunlight: { default: 0.08, min: 0.02, max: 0.24, about: 'How far the sunlit edge wraps onto the cloud face.' },
    approach: { default: 0.62, min: 0.16, max: 1.1, about: 'Expansion of nearby clouds as the camera passes them.' },
  },
  variants: {
    daybreak: { about: 'Climb slowly into tall apricot clouds at sunrise.', colors: ['#ffc58e', '#a96789', '#f4967a', '#fff8da'], speed: 0.75, params: { height: 1.06, sunlight: 0.19 } },
    crosswind: { about: 'Race diagonally through thin, wind-sheared rows of cloud.', speed: 1.35, params: { drift: -0.84, height: 0.55, billows: 5.9, climb: 3.8 } },
    moonlit: { about: 'Slip past broad indigo banks edged in cold moonlight.', colors: ['#5480b1', '#252851', '#536398', '#bce9ff'], params: { billows: 3.6, sunlight: 0.035, curl: 1.42, approach: 0.26 } },
  },
  build(fx) { ascent(fx, false); },
  reduced(fx) { ascent(fx, true); },
});
