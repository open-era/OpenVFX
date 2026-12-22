import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { filmDefocus, filmHalation, filmPerfs, filmRail } from '../../shapes/film-edge-blur.ts';

function envelope(u: number, rise: number, release: number) {
  const t = Math.max(0, Math.min(1, u / rise, (0.94 - u) / release));
  return t * t * (3 - 2 * t);
}

// Each exposure rests on the pins and slips during the last part of the frame.
function weave(frame: number, phase: number) {
  const n = Math.floor(frame);
  const t = Math.max(0, (frame - n - 0.64) / 0.36);
  const offset = (i: number) => 0.68 * Math.sin(i * 2.32 + phase) + 0.32 * Math.sin(i * 4.7 - phase);
  return offset(n) + (offset(n + 1) - offset(n)) * t * t * (3 - 2 * t);
}

const exposure = (calm: boolean) => (fx: Fx) => {
  const { reach, softness, jitter, cadence, holes, brightness } = fx.p as Record<
    'reach' | 'softness' | 'jitter' | 'cadence' | 'holes' | 'brightness', number>;
  const phase = fx.rand.angle();
  const k = Math.sqrt(fx.intensity);
  const strength = Math.min(1.22, k * brightness) * (calm ? 0.7 : 1);
  const travel = calm ? 0 : jitter * Math.min(1.25, k);
  const frames = calm ? 0 : fx.duration * cadence;
  const slip = (u: number) => travel * weave(u * frames, phase);
  const jump = (u: number) => travel * 1.45 * weave(u * frames, phase + 1.72);
  const inset = 0.055 + 0.19 * reach;
  const pitch = 2 / holes;
  const gate = { slip, jump, reach, blur: softness };

  // Halation carries the edge blur when the host cannot sample the scene.
  // Switching the part off should remove both representations together.
  if (!calm) {
    fx.post(filmDefocus, {
      name: 'edgeBlur', fallback: 'none',
      p: { ...gate, blur: u => softness * k * envelope(u, 0.14, 0.46) },
    });
  }
  fx.post(filmHalation, {
    name: 'edgeBlur', color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: u => strength * envelope(u, 0.2, 0.51),
    p: { ...gate, drift: u => phase + (calm ? 0 : 2.2 * u) },
  });
  fx.post(filmRail, {
    name: 'gateLine', color: 'accent', color2: 'secondary', color3: 'core',
    alpha: u => 0.94 * strength * envelope(u, 0.12, 0.6),
    p: { ...gate, inset },
  });
  fx.post(filmPerfs, {
    name: 'perforations', color: 'core', color2: 'primary',
    alpha: u => 0.97 * strength * envelope(u, 0.26, 0.65),
    p: { ...gate, pitch, inset, advance: u => pitch * (phase + 0.095 * frames * u) },
  });
  fx.sound('sweep', { volume: 0.25, pitch: 0.78 });
  fx.sound('pop', { at: 0.09, volume: 0.16, pitch: 1.48 });
};

export default defineEffect({
  id: 'screen.film-edge-blur',
  title: 'Jittering film edge blur',
  category: 'screen', kind: 'shimmer', objects: [],
  use: 'Lay over the screen when a memory cuts in or a projector slips, keeping the centre clear as bright film edges shudder out of focus.',
  find: {
    en: ['jittering bright film edge blur', 'projector gate weave', 'soft sprocket light leak', 'film halation', 'shaky blurred frame', 'vintage reel flicker'],
    zh: ['胶片边缘抖动模糊', '老电影漏光', '放映机晃动', '胶片齿孔', '边缘光晕'],
  },
  events: ['teleport.out', 'ui.select'],
  timing: 'once', duration: 1.25, extent: 1, needs: ['scene-image'],
  params: {
    reach: { default: 0.34, min: 0.18, max: 0.51, about: 'How far the light leak and lost focus reach into the picture.' },
    softness: { default: 0.023, min: 0.008, max: 0.046, about: 'Shutter smear and diffusion around the glowing film edges.' },
    jitter: { default: 0.033, min: 0.008, max: 0.064, about: 'Sideways play of the strip on the projector pins.' },
    cadence: { default: 13, min: 6, max: 21, about: 'Film registrations per second during the slip.' },
    holes: { default: 7, min: 4, max: 12, about: 'Number of perforations visible down each side of the frame.' },
    brightness: { default: 1, min: 0.55, max: 1.2, about: 'Exposure of the edge lights and the surrounding colour bleed.' },
  },
  variants: {
    homeMovie: { about: 'Wide amber leaks and large, slowly shifting perforations recall a home movie.',
      colors: ['#ffad46', '#d23b14', '#ffec99'], params: { holes: 4, cadence: 7, reach: 0.46 }, speed: 0.8 },
    looseReel: { about: 'A loose strip chatters rapidly in the gate with small, bright pin lights.',
      colors: ['#a6dfff', '#5064bb', '#fff7d4'], params: { jitter: 0.06, cadence: 20, holes: 11, softness: 0.014 } },
    dreamLeak: { about: 'A hazy rose border without sprocket lights softens the frame for a dream.',
      colors: ['#ff9bc3', '#a34be8', '#ffedbe'], params: { jitter: 0.011, softness: 0.044, reach: 0.5 },
      parts: { perforations: { off: true } }, speed: 0.65 },
    rumbleBlur: { about: 'A heavy shaking rumble blurs the screen edges with no film border.',
      colors: ['#d8e7ff', '#3d4d6b', '#fff6e2'],
      params: { jitter: 0.064, cadence: 19, softness: 0.042, reach: 0.47, brightness: 1.08 },
      parts: { gateLine: { off: true }, perforations: { off: true } } },
    edgeFlare: { about: 'A single steady edge line sits still and flares white-hot, with no sprocket lights or blur.',
      colors: ['#fff1c4', '#ff8f24', '#ffffff'],
      params: { reach: 0.18, softness: 0.03, jitter: 0.008, cadence: 6, brightness: 1.2 },
      parts: { edgeBlur: { opacity: 0.16 }, perforations: { off: true } }, intensity: 1.2 },
  },
  build: exposure(false),
  reduced: exposure(true),
});
