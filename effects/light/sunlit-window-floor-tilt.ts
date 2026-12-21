import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { leaningSunPatch, morningCasement, pitchedBoards } from '../../shapes/light-sunlit-window-floor-tilt.ts';

const params = {
  tilt: { default: 0.31, min: 0.14, max: 0.4, about: 'Downhill pitch of the boards toward the window.' },
  depth: { default: 0.61, min: 0.46, max: 0.67, about: 'Depth of the floor from the wall to the near lip.' },
  boards: { default: 9, min: 5, max: 14, about: 'Number of boards across the floor.' },
  width: { default: 0.23, min: 0.15, max: 0.3, about: 'Half-width of the opening and its projected light.' },
  slant: { default: 0.56, min: 0.3, max: 0.74, about: 'How far the sunlight falls to the left of the sill.' },
  settle: { default: 0.55, min: 0.36, max: 0.72, about: 'Fraction of the scene before the floor settles at full tilt.' },
  dust: { default: 22, min: 8, max: 42, about: 'Number of floating grains caught in the sunbeam.' },
};

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function build(calm: boolean) {
  return (fx: Fx<keyof typeof params>) => {
    const { tilt, depth, boards, width, slant, settle, dust } = fx.p;
    const dur = fx.duration;
    const span = 2.12 * Math.sqrt(fx.intensity);
    const size = (u: number) => span * smooth(u / 0.13) * smooth((0.98 - u) / 0.21);
    const tip = (u: number) => smooth((u - 0.16) / (settle - 0.16));
    const slope = (u: number) => tilt * (calm ? 0.53 + 0.18 * tip(u) : tip(u) + 0.065 * Math.sin(3.14 * tip(u)));
    const reach = (u: number) => (0.92 - 0.68 * slope(u)) * (0.25 + 0.75 * smooth((u - 0.06) / 0.24));

    // Built in 3D: the plank floor and the projected sun patch lie on the floor, the casement
    // stands upright on the sill above the far edge of the boards, and the drifting motes fan
    // out through the depth of the sunbeam. Flat hosts ignore z and facing, so the 2D view is
    // drawn exactly as before.
    fx.shape(pitchedBoards, {
      name: 'floor', dur, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      space: 'ground',
      p: { slope, depth, boards: Math.round(boards) },
    });
    fx.shape(leaningSunPatch, {
      name: 'sunlight', dur, size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.26,
      space: 'ground', pos: [0, 0, 0.03],
      p: { slope, depth, width, slant, reach },
    });
    fx.shape(morningCasement, {
      name: 'window', dur, size, color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
      pos: [0, 0, -0.06], facing: 'upright',
      p: { width, sun: (u: number) => width * (0.29 + 0.16 * tip(u)) },
    });
    fx.sprites({
      name: 'dust', sprite: 'mote', at: dur * 0.14, count: dust * fx.intensity, emit: dur * 0.46,
      from: { shape: 'line', from: [-0.27 * span, -0.23 * span], to: [0.37 * span, 0.38 * span] },
      // The motes hang in the sunbeam: near the sill at the top, drifting forward over the floor below.
      depthOffset: (p) => Math.max(0.05, 0.52 - 0.54 * p.y) + (p.r[3] - 0.5) * 0.22 * (0.4 + 0.6 * p.u),
      life: [0.42, 0.82], speed: calm ? 0.035 : [0.08, 0.36], gravity: calm ? -0.08 : -0.32,
      size: [0.026, 0.059], color: ['accent', 'core', 'primary'], glow: 0.63,
      sizeOver: keys([0, 0], [0.24, 1], [0.65, 0.86], [1, 0]), alphaOver: fade(0.2, 0.36),
    });
    fx.sound('sweep', { at: 0.16 * dur, pitch: 0.69, volume: 0.28 });
    fx.sound('sparkle', { at: settle * dur, pitch: 1.2, volume: 0.17 });
  };
}

export default defineEffect({
  id: 'light.sunlit-window-floor-tilt',
  title: 'Floor tilting toward a sunlit window',
  category: 'light',
  use: 'Place at the arrival point when entering a dream room, where the floorboards tip toward an upright window and its patch of sun draws back to the sill.',
  find: {
    en: ['floor tilting toward sunlit window', 'sloping floorboards', 'room tips downhill into daylight', 'sunbeam shortening on tilted floor', 'dream room perspective shift'],
    zh: ['地板向阳光照入的窗户倾斜', '木地板倾斜', '窗格投影缩短', '梦境房间失衡', '阳光里的浮尘'],
  },
  events: ['teleport.in'],
  timing: 'once', duration: 2.8, extent: 2.2, extentMax: 2.2,
  kind: 'lightcast', objects: ['floor', 'window'], params,
  variants: {
    daybreak: {
      about: 'Wide amber panes light a gently sloping floor at dawn.',
      colors: ['#ffb451', '#713b4e', '#ffdc79', '#fff8d1'], params: { width: 0.3, tilt: 0.16, boards: 6 },
    },
    vertigo: {
      about: 'A sudden steep pitch throws a narrow shaft across dark violet boards.',
      colors: ['#9073e3', '#402567', '#ff8bb4', '#ffebbe'], speed: 1.4, params: { settle: 0.37, tilt: 0.4, width: 0.16, slant: 0.72 },
    },
    stillWinter: {
      about: 'A slow blue tilt in clean winter light without drifting dust.',
      colors: ['#75c8df', '#254971', '#b3f2f7', '#fffbed'], speed: 0.75, parts: { dust: { off: true } }, params: { boards: 13, depth: 0.49, settle: 0.72 },
    },
  },
  build: build(false), reduced: build(true),
});
