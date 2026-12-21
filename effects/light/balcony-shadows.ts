import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { balconyCast } from '../../shapes/light-balcony-shadows.ts';

type Param = 'radius' | 'lights' | 'bars' | 'sway' | 'reach' | 'bulb' | 'spread' | 'pulse' | 'thickness';

function illuminate(fx: Fx<Param>, calm: boolean) {
  const { radius, lights, bars, sway, reach, bulb, spread, pulse, thickness } = fx.p;
  const size = radius * Math.sqrt(fx.intensity);
  // Fade in place in reduced motion so bright lamps never sweep across the rail.
  const close = calm ? { alpha: keys([0, 1], [0.85, 0], [1, 0]) }
    : { size: keys([0, 1], [0.24, 0.91], [0.68, 0], [1, 0]) };
  const shared = {
    count: Math.round(lights), bars: Math.round(bars), reach, bulb, spread, thickness,
    phase: fx.rand.range(0, TAU), pace: calm ? 0 : 1,
    sway: sway * (calm ? 0.1 : 1), pulse: pulse * (calm ? 0.16 : 1),
  };
  // 3D-first: the scene is a diorama standing in space. The light fans and the railing's cast shadows lie on the
  // receiving wall behind; the railing stands on its own plane in front of the wall; the audience stands upright in
  // front of the rail; the raised lights are nearest the viewer. Every layer is an upright plate fixed in the scene
  // at its own depth, so the 2D view stays the exact projection it was while the 0 and 45 degree views show real
  // parallax and depth between the wall, the railing, the crowd and the lights.
  const zWall = -0.06 * size;
  const zShadows = -0.053 * size;
  const zBalcony = 0.03 * size;
  const zCrowd = 0.08 * size;
  const zLights = 0.105 * size;
  fx.shape(balconyCast, {
    name: 'beams', size, close, pos: [0, 0, zWall], facing: [0, 0, 1],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...shared, pass: 0 },
  });
  fx.shape(balconyCast, {
    name: 'shadows', size, close, pos: [0, 0, zShadows], facing: [0, 0, 1],
    color: fx.recoloured('shadows', true) ? 'primary' : 'dark', color2: 'secondary',
    p: { ...shared, pass: 1 },
  });
  fx.shape(balconyCast, {
    name: 'balcony', size, close, pos: [0, 0, zBalcony], facing: [0, 0, 1],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { ...shared, pass: 2 },
  });
  fx.shape(balconyCast, {
    name: 'crowd', size, close, pos: [0, 0, zCrowd], facing: [0, 0, 1],
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...shared, pass: 3 },
  });
  fx.shape(balconyCast, {
    name: 'lights', size, close, pos: [0, 0, zLights], facing: [0, 0, 1],
    color: 'primary', color2: 'accent', color3: fx.recoloured('lights', true) ? 'primary' : 'core',
    glow: calm ? 0 : 0.35, p: { ...shared, pass: 4 },
  });
  fx.sound('whoosh', { loop: true, pitch: 0.46, volume: 0.085 });
}

export default defineEffect({
  id: 'light.balcony-shadows',
  title: 'Crowd lights and balcony shadows',
  category: 'light',
  use: 'Centre on a concert balcony rail as the audience lifts lights and the railing casts moving shadows up the wall.',
  find: {
    en: ['crowd lights cast balcony shadows', 'audience waving lights', 'concert railing shadows', 'baluster silhouettes', 'fan lights'],
    zh: ['观众灯光投出阳台阴影', '演唱会灯海', '栏杆投影', '挥舞灯光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 3.2, extentMax: 4.4,
  kind: 'shadow', objects: ['balcony', 'crowd'],
  params: {
    radius: { default: 3.2, min: 2.2, max: 4.4, about: 'Half-size of the illuminated balcony in world units.' },
    lights: { default: 7, min: 3, max: 9, about: 'Number of lights held up by the audience.' },
    bars: { default: 9, min: 5, max: 13, about: 'Number of spaces between posts along the rail.' },
    sway: { default: 0.061, min: 0.012, max: 0.089, about: 'Sideways travel of each raised hand relative to the radius.' },
    reach: { default: 0.85, min: 0.54, max: 0.96, about: 'Height of the light fans above the balcony centre in radii.' },
    bulb: { default: 0.053, min: 0.034, max: 0.075, about: 'Radius of each light relative to the whole scene.' },
    spread: { default: 0.365, min: 0.19, max: 0.51, about: 'Half-width of each beam at the far wall in radii.' },
    pulse: { default: 0.68, min: 0.18, max: 0.95, about: 'Depth of the rolling brightness change through the audience.' },
    thickness: { default: 0.018, min: 0.012, max: 0.029, about: 'Half-width of a railing spindle and its shadow in radii.' },
  },
  variants: {
    threeLights: {
      about: 'Three large lights brighten in turn and cast long shadows through a sparse railing.',
      params: { lights: 3, bars: 6, spread: 0.46, bulb: 0.075, pulse: 0.95, reach: 0.95 },
      colors: ['#ffae44', '#84406c', '#ffed94'], parts: { crowd: { off: true } },
    },
    vigil: {
      about: 'A slow row of small amber votives lights a low balcony at a vigil.',
      colors: ['#e48037', '#502449', '#ffd680'], speed: 0.58,
      params: { sway: 0.017, lights: 9, reach: 0.58, bulb: 0.038, pulse: 0.38, bars: 12 },
    },
    screenGlints: {
      about: 'Cool screen glints bloom and dim among the silhouettes of a concert crowd.',
      colors: ['#579eff', '#171935', '#b4ffff'], glow: 2, speed: 0.7,
      params: { lights: 9, bulb: 0.041, sway: 0.081, pulse: 0.95 },
      parts: { beams: { off: true }, shadows: { off: true }, balcony: { off: true } },
    },
    encore: {
      about: 'Quick pink and turquoise lights swing in narrow fans for a final chorus.',
      colors: ['#f854bb', '#462694', '#54ffe4'], speed: 1.36,
      params: { lights: 5, spread: 0.23, sway: 0.088, thickness: 0.026, bars: 7 },
    },
    stageFan: {
      about: 'Flickering railing shadows fan across a bare stage floor under warm amber beams.',
      colors: ['#ffb84d', '#4a2210', '#ffe08a'], speed: 1.28,
      params: { lights: 9, bars: 13, spread: 0.51, reach: 0.92, sway: 0.089, pulse: 0.95, thickness: 0.024, bulb: 0.042 },
      parts: {
        balcony: { off: true }, crowd: { off: true },
        beams: { stretch: [1, 0.58] },
        shadows: { colors: '#2a1208', stretch: [1, 0.58] },
        lights: { stretch: [1, 0.58] },
      },
    },
  },
  build(fx) { illuminate(fx, false); },
  reduced(fx) { illuminate(fx, true); },
});
