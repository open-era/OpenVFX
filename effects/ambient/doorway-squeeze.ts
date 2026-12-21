import { defineEffect } from '../../core/index.ts';
import { squeezeDoor, squeezeStress, squeezeWalker } from '../../shapes/doorway-squeeze.ts';

const duration = 1.8;

function between(a: number, b: number, u: number) {
  const v = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return v * v * (3 - 2 * v);
}

function passage(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { gap, jamb, breadth, effort, reach, rays, stride } = fx.p as Record<'gap' | 'jamb' | 'breadth' | 'effort' | 'reach' | 'rays' | 'stride', number>;
  const clear = 0.32 + effort;
  const k = Math.sqrt(fx.intensity);
  const size = (u: number) => 1.6 * k * between(0, 0.115, u) * (1 - between(0.8, 0.975, u));
  const release = (u: number) => between(clear - 0.05, clear + (calm ? 0.15 : 0.085), u);
  const brace = (u: number) => between(0.11, 0.29, u) * (1 - release(u));
  const pinch = (u: number) => between(0.17, 0.35, u) * (1 - release(u));
  const push = (u: number) => Math.sin(2 * Math.PI * (u - 0.31) / effort);
  const step = (u: number) => Math.sin((u - clear) * 23) * between(0.06, 0.19, u) * (1 - between(0.71, 0.84, u));
  const advance = (u: number) => between(clear - 0.02, 0.805, u);
  const depth = (u: number) => calm ? 0.95 : 0.77 + 0.17 * between(0.07, 0.35, u) + 0.16 * release(u) + 0.06 * advance(u);

  // 3D staging: the doorway stands upright at the scene's depth plane z = 0 (+z runs toward the viewer)
  // and recoils slightly as the traveller braces against it. The traveller waits at the face of the
  // opening, then squeezes through and steps out toward the viewer as the panels let it pass, while the
  // stress marks spring forward from the jamb contact points. The flat view ignores z and facing, so its
  // straight-on projection keeps every curve and colour.
  const force = (u: number) => brace(u) * (calm ? 0.8 : 0.94 + 0.23 * push(u));
  const doorZ = (u: number) => -0.06 * brace(u);
  const DOOR_POS = (u: number): [number, number, number] => [0, 0, doorZ(u)];
  const travellerZ = (u: number) => 0.08 + 0.44 * advance(u) + 0.14 * release(u);
  const pressureZ = (u: number) => 0.11 + 0.09 * force(u);

  fx.shape(squeezeDoor, {
    name: 'doorway', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    facing: 'upright', pos: DOOR_POS,
    p: { gap, jamb, strain: u => pinch(u) * (calm ? 0.5 : 0.8 + 0.45 * push(u)) },
  });
  fx.shape(squeezeWalker, {
    name: 'traveller', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    facing: 'upright', pos: (u: number): [number, number, number] => [0, 0, travellerZ(u)],
    p: {
      gap: u => gap / depth(u), breadth, depth, brace, pinch,
      step: u => step(u) * (calm ? 0.16 : 1 - 0.59 * brace(u)),
      lean: u => calm ? 0.16 : pinch(u) * push(u) + 0.53 * advance(u),
      cross: u => stride * advance(u) * (calm ? 0.44 : 1) + (calm ? 0 : 0.022 * step(u)),
    },
  });
  fx.shape(squeezeStress, {
    name: 'pressure', dur: duration, size, color: 'core', color2: 'accent', glow: 0.18,
    facing: 'upright', pos: (u: number): [number, number, number] => [0, 0, pressureZ(u)],
    p: { gap, reach, rays: Math.round(rays), force },
  });
  fx.sound('hit', { at: 0.29 * duration, volume: 0.24 });
  fx.sound('pop', { at: clear * duration, volume: 0.45 });
  fx.signal('clear', (clear + 0.085) * duration);
}

export default defineEffect({
  id: 'ambient.doorway-squeeze',
  title: 'Squeezing through a narrow doorway',
  category: 'ambient',
  use: 'Play at the centre of a tight passage as one traveller braces against the jambs, squeezes through and steps clear.',
  find: {
    en: ['character squeezing through narrow doorway', 'squeeze between sliding doors', 'stuck in door frame', 'wriggle through tight gap', 'shoulders wedged in doorway'],
    zh: ['角色挤过狭窄的门口', '从门缝挤出来', '卡在门框里', '侧身挤过窄门'],
  },
  events: ['footstep'],
  timing: 'once', duration, extent: 1.6, extentMax: 1.6,
  kind: 'figure', objects: ['doorway', 'traveller'],
  params: {
    gap: { default: 0.19, min: 0.14, max: 0.24, about: 'Half the space left between the two sliding panels.' },
    jamb: { default: 0.33, min: 0.23, max: 0.45, about: 'Width of each recessed door panel.' },
    breadth: { default: 0.33, min: 0.28, max: 0.39, about: 'Width of the traveller before the helmet and coat squash in.' },
    effort: { default: 0.24, min: 0.13, max: 0.34, about: 'Fraction of the action spent wedged in the opening.' },
    reach: { default: 0.22, min: 0.12, max: 0.35, about: 'Length of the stress lines springing from the jambs.' },
    rays: { default: 3, min: 2, max: 5, about: 'Number of pressure marks on each side of the opening.' },
    stride: { default: 0.43, min: 0.23, max: 0.54, about: 'How far the traveller sidesteps after popping through.' },
  },
  variants: {
    wedged: { about: 'A bulky suit struggles in a hairline opening before slipping free.', params: { gap: 0.14, breadth: 0.39, effort: 0.34, rays: 5 }, speed: 0.82 },
    slipThrough: { about: 'A small scout darts through a wider gap with a quick step.', params: { gap: 0.225, breadth: 0.28, effort: 0.13, stride: 0.54, rays: 2 }, speed: 1.32, colors: ['#5ee7ba', '#245575', '#ffed96'] },
    freightLift: { about: 'Heavy steel doors press in on a courier in a bright safety suit.', params: { jamb: 0.45, reach: 0.34, stride: 0.26 }, colors: ['#ff913e', '#39457e', '#ffedb1'] },
    gooGoblin: { about: 'A green slime goblin oozes slowly through a hairline slit, stretches thin and reforms as it slips clear.', params: { gap: 0.14, jamb: 0.28, breadth: 0.39, effort: 0.34, reach: 0.16, rays: 2, stride: 0.23 }, speed: 0.72, colors: ['#7dff31', '#174d34', '#ffe85c'], saturation: 1.3, brightness: 1.08 },
  },
  build(fx) { passage(fx, false); },
  reduced(fx) { passage(fx, true); },
});
