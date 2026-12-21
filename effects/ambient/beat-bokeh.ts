import { clamp01, defineEffect } from '../../core/index.ts';
import { beatAperture } from '../../shapes/beat-aperture.ts';

const turn = 2 * Math.PI;
const colours = ['primary', 'secondary', 'accent'] as const;

// A quick rise just ahead of the kick, followed by a longer decay into the next beat.
function envelope(phase: number): number {
  const t = phase - Math.floor(phase);
  const a = t < 0.78 ? t / 0.78 : (1 - t) / 0.22;
  return (1 - a) ** 2 * (1 + 2 * a);
}

export default defineEffect({
  id: 'ambient.beat-bokeh',
  title: 'Bokeh on the beat',
  category: 'ambient',
  kind: 'glow', objects: [],
  use: 'Centre these defocused lights behind a music stage or rhythm menu and set the live number "level" from 0 to 1 with the music, or let them play a steady beat.',
  find: {
    en: ['colorful bokeh pulses with music', 'audio reactive bokeh', 'defocused lights on the beat', 'bass pulse light discs', 'music visualizer', 'concert lens blur'],
    zh: ['彩色散景随音乐跳动', '音乐律动光斑', '节拍脉冲', '虚焦灯光', '音乐可视化'],
  },
  events: ['ui.target', 'objective'],
  timing: 'reactive', duration: 2, release: 0.55, extent: 3.7, extentMax: 5.1,
  params: {
    count: { default: 12, min: 9, max: 15, about: 'Number of lights across the three depths, rounded to a whole number.' },
    spread: { default: 2.55, min: 1.75, max: 3.35, about: 'Half-width of the field of light centres in units.' },
    radius: { default: 0.7, min: 0.48, max: 0.94, about: 'Resting half-size of the nearest lens apertures in units.' },
    beats: { default: 4, min: 2, max: 5, about: 'Beats per two seconds without live input, rounded to a whole number.' },
    punch: { default: 0.56, min: 0.16, max: 0.8, about: 'Extra fraction of disc radius at the crest of a beat.' },
    drift: { default: 0.17, min: 0.02, max: 0.36, about: 'Distance in units the lights wander around their resting centres.' },
    blur: { default: 0.16, min: 0.07, max: 0.24, about: 'Width of the soft aperture edge as a share of disc size.' },
  },
  variants: {
    danceFloor: {
      about: 'Packed magenta, violet and amber lights punch out a fast club beat.',
      colors: ['#ff338b', '#7543ff', '#ffbd35'], params: { count: 15, beats: 5, punch: 0.78, radius: 0.68 },
    },
    slowDance: {
      about: 'Large soft pools of blue and peach breathe slowly behind a duet.',
      colors: ['#35d6ff', '#616bfc', '#ffa67d'], params: { count: 9, beats: 2, blur: 0.24, radius: 0.9, punch: 0.3 },
    },
    seaMist: {
      about: 'Defocused blue and seafoam lights drift through a pale coastal haze.',
      colors: ['#73bfda', '#92ead9', '#deeff7'], speed: 0.32, glow: 0.85,
      params: { count: 15, spread: 2.15, radius: 0.8, beats: 2, punch: 0.16, drift: 0.36, blur: 0.24 },
      parts: { nearLights: { size: 1.85, opacity: 0.22 }, middleLights: { opacity: 0.72 } },
    },
    footlights: {
      about: 'A shallow ribbon of smaller stage lights leaves the space above the stage clear.',
      stretch: [1.2, 0.5], params: { radius: 0.55, spread: 3.1, drift: 0.06, count: 14 },
    },
    busLights: {
      about: 'Warm cabin and cool glass lights stretch into long bars and flash hard with the bass.',
      colors: ['#ffb43a', '#ffe2a6', '#6ec6ff'],
      stretch: [1.85, 0.55],
      params: { count: 13, spread: 2.1, radius: 0.62, beats: 4, punch: 0.8, drift: 0.08, blur: 0.1 },
      parts: { nearLights: { opacity: 0.82, size: 1.15 }, middleLights: { opacity: 0.88 } },
    },
  },
  build(fx) {
    const { count, spread, radius, beats, punch, drift, blur } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'beats' | 'punch' | 'drift' | 'blur', number>;
    const strength = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.2 : 1;
    const n = Math.round(count);
    const rotation = fx.rand.angle();
    const flat = fx.look.solid > 0;
    for (let i = 0; i < n; i++) {
      const depth = i < n * 0.43 ? 0 : i < n * 0.75 ? 1 : 2;
      const name = depth === 0 ? 'distantLights' : depth === 1 ? 'middleLights' : 'nearLights';
      // Give each depth its own sunflower layout, including a light near the centre.
      const first = depth === 0 ? 0 : Math.ceil(n * (depth === 1 ? 0.43 : 0.75));
      const end = depth === 2 ? n : Math.ceil(n * (depth === 0 ? 0.43 : 0.75));
      const theta = rotation + (i - first) * 2.4 + depth * 1.18 + fx.rand.range(-0.32, 0.32);
      const distance = spread * Math.sqrt((i - first + fx.rand.range(0.12, 0.83)) / (end - first));
      const x = distance * Math.cos(theta);
      const y = distance * Math.sin(theta) * 0.83;
      const r = radius * strength * (0.37 + 0.31 * depth) * fx.rand.range(0.78, 1.12);
      const sway = drift * calm * (0.48 + 0.25 * depth);
      const phase = fx.rand.angle();
      const lag = (2 - depth) * 0.09 + fx.rand.range(-0.035, 0.035);
      const beat = (u: number) => clamp01(fx.input('level', envelope(u * Math.round(beats) - lag)));
      const light = (u: number) => 0.4 + calm * (beat(u) - 0.4);
      fx.shape(beatAperture, {
        name, color: colours[i % 3]!, color2: colours[(i + 1) % 3]!, color3: 'core',
        pos: u => [x + sway * Math.cos(turn * u + phase), y + sway * Math.sin(turn * u + phase)],
        size: u => r * (1 + punch * light(u)),
        alpha: u => flat ? 1 : 0.53 + 0.02 * depth + 0.33 * light(u),
        glow: 0.68, p: { blur: blur * (0.8 + 0.1 * depth), light },
        close: { size: u => Math.max(0, 1 - u * (2.35 - depth * 0.18)) ** 1.5 },
      });
    }
    fx.sound('sparkle', { volume: 0.16 });
  },
});
