import { defineEffect, fade, keys, type Fx } from '../../core/index.ts';
import { wellBands, wellSkylight, wellSteps } from '../../shapes/stepwell-daylight.ts';

const duration = 3.4;

const params = {
  steps: { default: 7, min: 4, max: 11, about: 'Number of steps the daylight falls across.' },
  falloff: { default: 0.74, min: 0.5, max: 0.92, about: 'How much dimmer each lower band is than the one above it.' },
  span: { default: 0.78, min: 0.62, max: 0.84, about: 'Half-width of the stairway opening at the top, as a share of the frame.' },
  taper: { default: 0.44, min: 0.16, max: 0.64, about: 'How much the stairway narrows toward the bottom.' },
  slant: { default: 0.22, min: -0.6, max: 0.6, about: 'Sideways drift of each lower band, from the slanting daylight.' },
  band: { default: 0.3, min: 0.16, max: 0.4, about: 'Thickness of the bright strip on each tread, as a share of the step.' },
  aperture: { default: 0.8, min: 0.35, max: 1, about: 'Brightness and reach of the skylight opening and its rays.' },
  rays: { default: 4, min: 2, max: 6, about: 'Number of light streaks fanning down from the opening.' },
  dust: { default: 24, min: 6, max: 54, about: 'Number of dust motes drifting in the daylight.' },
  drift: { default: 0.8, min: 0.25, max: 1.4, about: 'How quickly the dust motes drift and swirl.' },
  linger: { default: 0.74, min: 0.5, max: 0.86, about: 'Fraction of the play the stairway holds its light before fading.' },
};

type P = keyof typeof params;

function cast(fx: Fx<P>, calm: boolean) {
  const { steps, falloff, span, taper, slant, band, aperture, rays, dust, drift, linger } = fx.p;
  const size = 2.5 * Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.round(steps));
  const fadeEnd = Math.min(0.96, linger + 0.17);
  const fadeCurve = keys([0, 1], [linger, 1], [fadeEnd, 0], [1, 0]);
  const frontEnd = Math.min(0.62, Math.max(0.32, linger - 0.06));
  const front = calm
    ? keys([0, 0], [0.04, 0], [0.2, 1.05], [1, 1.05])
    : keys([0, 0], [0.05, 0], [frontEnd, 1.05], [1, 1.05]);
  const open = calm
    ? keys([0, 0], [0.02, 0], [0.18, 1], [1, 1])
    : keys([0, 0], [0, 0], [0.26, 1], [1, 1]);
  const phase = fx.rand.range(0, 1);
  const grain = fx.rand.range(0, 1);
  const shimmer = calm ? 0 : 0.05;
  const speed = drift * (calm ? 0.45 : 1);

  fx.shape(wellSteps, {
    name: 'stairs', dur: duration, size, alpha: fadeCurve,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { span, taper, steps: count, grain },
  });
  fx.shape(wellSkylight, {
    name: 'skylight', dur: duration, size, alpha: fadeCurve,
    color: 'core', color2: 'accent', glow: 0.55,
    p: { span, taper, open, aperture, rays: Math.max(1, Math.round(rays)), slant, phase, shimmer },
  });
  fx.shape(wellBands, {
    name: 'daylight', dur: duration, size, alpha: fadeCurve,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
    p: { span, taper, steps: count, band, falloff, slant, front, phase, shimmer },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', at: duration * 0.06, count: Math.round(dust * fx.intensity), emit: duration * 0.34,
    from: { shape: 'box', w: 2 * size * span * 0.62, h: size * 0.62, at: [0, size * 0.2] },
    dir: Math.PI / 2, spread: 1.1, speed: [0.02 * speed, 0.16 * speed],
    gravity: -0.07 * speed, drag: 0.5, wobble: { amp: 0.05 * speed, freq: 1.6 },
    life: [0.9, 1.7], size: [0.04, 0.09],
    sizeOver: keys([0, 0], [0.22, 1], [0.75, 0.85], [1, 0]),
    alphaOver: fade(0.18, 0.4),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });
  fx.sound('shimmer', { at: 0.05, volume: 0.18, pitch: 0.85 });
}

export default defineEffect({
  id: 'light.stepwell-daylight',
  title: 'Daylight fading down stepwell stairs',
  category: 'light',
  use: 'Place at the centre of a deep stairwell as daylight pours through the top opening and lays a band on each step, dimmer further down.',
  find: {
    en: ['daylight fading down stepwell stairs', 'sunlight bands down stairwell', 'steps lit dimmer going down', 'shaft light on stone stairs', 'stepped bands of daylight'],
    zh: ['天光沿阶梯井台阶渐暗', '阳光在台阶上逐级变暗', '天井楼梯光影', '阶梯井日光', '阶阶变暗的光带'],
  },
  events: ['level.start'],
  timing: 'once',
  duration,
  extent: 2.5,
  kind: 'lightcast',
  objects: ['stairs'],
  params,
  variants: {
    highNoon: {
      about: 'Harsh pale midday light throws crisp bands down a long flight of steps.',
      colors: ['#9fb6c9', '#4a6480', '#ffe9b8', '#ffffff'],
      params: { steps: 9, falloff: 0.88, band: 0.34, dust: 36, slant: 0.12, aperture: 1 },
    },
    duskAmber: {
      about: 'Low amber dusk light slants far to one side and dies away quickly down the well.',
      colors: ['#c97a4a', '#5e2f3f', '#ffb45e', '#fff1c2'],
      speed: 0.85,
      params: { steps: 6, falloff: 0.58, slant: 0.55, band: 0.26, aperture: 0.65, dust: 14 },
    },
    moonwell: {
      about: 'Cool blue night light falls thinly into the well with only a few slow motes.',
      colors: ['#7e97c9', '#2c3766', '#9fd8ff', '#effaff'],
      params: { steps: 8, falloff: 0.62, band: 0.22, slant: -0.3, aperture: 0.7, dust: 10, drift: 0.5, rays: 3 },
    },
    bandsOnly: {
      about: 'Just the stepped daylight bands and the opening, to lay over a game’s own stairwell.',
      colors: ['#d8a066', '#6d4150', '#ffd98c', '#fff8dc'],
      parts: { stairs: { off: true }, motes: { off: true } },
      params: { steps: 8, falloff: 0.82, band: 0.32, slant: 0.3 },
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
