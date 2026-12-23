import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { revolvingDrum, revolvingWings } from '../../shapes/ambient-revolving.ts';

type Params = 'radius' | 'wings' | 'turn' | 'tint' | 'wingWidth' | 'opening' | 'flashes' | 'lobbyLight';

/** One loop in seconds: a whole number of drawings at 12 and 15 a second, and the glint lives (up to 0.5 s) divide it. */
const PERIOD = 3;
const RELEASE = 0.5;

/** How the door closes on stop(): it shrinks shut, solid, and fades, reaching nothing before the end. */
const SHUT = { size: keys([0, 1], [0.85, 0]), alpha: keys([0, 1], [0.6, 1], [1, 0]) };

/** The door, shared by the full and the reduced-motion version. `calm` turns it one step a loop and drops the glints. */
function door(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const quad = 1.2 * R;
  const wings = Math.round(fx.p.wings);
  const steps = calm ? 1 : Math.round(fx.p.turn);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const n = fx.intensity;
  const lobbyAngle = Math.PI / 2;

  // The door drawing is stood in space as an upright folding bay of two panels hinged along the axle line: the
  // left half turns back toward the left in depth and the right half back toward the right, so the drum walls and
  // the turning glass wings read as a curved enclosure, with the wings layer standing in front of the drum walls.
  // Each panel carries only its half of the drawing, cut along the centre line, so the two halves tile the
  // original picture exactly and the 2D projection is unchanged.
  const fold = 0.36;
  const sinFold = Math.sin(fold);
  const cosFold = Math.cos(fold);
  const cut = 0.0037;
  const panels = [
    { a: -2, b: cut, nx: -sinFold, nz: cosFold },
    { a: cut, b: 2, nx: sinFold, nz: cosFold },
  ];
  const drumBase = -0.14 * R;
  const wingsBase = 0.18 * R;

  // The warm lobby light spilling out of the top opening, only where a theme has soft light to draw it with.
  if (soft && fx.p.lobbyLight > 0) {
    fx.shape(glow, {
      name: 'lobbyLight', pos: [0, 0.8 * R, 0.3 * R], size: [0.9 * R, 0.7 * R], color: 'accent', color2: 'core', glow: 1,
      alpha: 0.28 * fx.p.lobbyLight, p: { power: 1.6 }, close: { alpha: keys([0, 1], [1, 0]) },
    });
  }

  // The drum: two walls with the lobby opening above and the street opening below, folded back either side.
  const drumP = { radius: 1 / 1.2, width: Math.max(0.075 * chunk, 0.1 / quad), open: fx.p.opening };
  for (const side of panels) {
    fx.shape(revolvingDrum, {
      name: 'drum', size: quad, color: 'primary', color2: 'secondary',
      pos: [0, 0, drumBase], facing: [side.nx, 0, side.nz],
      p: { ...drumP, cutA: side.a, cutB: side.b },
      close: SHUT,
    });
  }

  // Flashes where the lit wings sweep past the lobby opening, fanned out in front of the door in depth.
  if (fx.p.flashes > 0 && !calm) {
    fx.sprites({
      name: 'flashes', sprite: 'spark', rate: fx.p.flashes * n, life: [0.25, 0.5],
      from: { shape: 'arc', r: 0.85 * R, a0: lobbyAngle - fx.p.opening * 0.8, a1: lobbyAngle + fx.p.opening * 0.8 },
      dir: lobbyAngle, spread: 1.2, speed: [0.3, 1], size: [0.05, 0.09], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]),
      alphaOver: fade(0.1, 0.5), color: ['core', 'primary', 'accent'], glow: 1, close: { size: keys([0, 1], [0.3, 0]) },
      depthOffset: (p) => 0.14 * R + (p.r[3] - 0.5) * 0.6 * R,
    });
  }

  // The glass wings, turning about the axle: bright on the lobby side, a dim mirror on the street side.
  const wingsP = { wings, steps, length: 0.82 / 1.2, width: Math.max(0.045 * fx.p.wingWidth * chunk ** 0.5, 0.06 / quad), tint: fx.p.tint, axle: 0.14 };
  for (const side of panels) {
    fx.shape(revolvingWings, {
      name: 'wings', size: quad, color: 'core', color2: 'secondary', color3: 'accent',
      pos: [0, 0, wingsBase], facing: [side.nx, 0, side.nz],
      p: { ...wingsP, cutA: side.a, cutB: side.b },
      close: SHUT,
    });
  }

  fx.light({ name: 'lobbyLight', pos: [0, 0.6 * R], color: 'accent', intensity: 0.5 * fx.p.lobbyLight, radius: 3 * R + 1, close: { alpha: ease.in } });
  fx.sound('whoosh', { loop: true, volume: 0.1 });
}

export default defineEffect({
  id: 'ambient.hotels',
  title: 'Revolving door',
  category: 'ambient',
  kind: 'orbit',
  objects: ['drum', 'wings'],
  use: 'A hotel or shop has a revolving door: four glass wings circle an axle seen from above, bright on the lobby side and a dim mirror on the street side. Play it centred on the door and stop it when the door is gone.',
  find: {
    en: ['revolving door', 'hotel lobby', 'glass door', 'turning wings', 'lobby entrance', 'rotating door', 'hotel entrance'],
    zh: ['旋转门', '酒店大堂', '玻璃门', '大堂入口', '转门'],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.3,
  extentMax: 2.7,
  params: {
    radius: { default: 1, min: 0.6, max: 2.2, about: 'Radius of the door drum seen from above, in units; 1 suits a door a character walks through.' },
    wings: { default: 4, min: 2, max: 6, about: 'Glass wings on the axle. Rounded to a whole number.' },
    turn: {
      default: 3, min: -6, max: 6,
      about: 'Wings that pass a fixed point in each 3 second loop; negative turns the other way, 0 holds the door still. Rounded to a whole number so the loop has no jump.',
    },
    tint: { default: 0.8, min: 0, max: 1, about: 'How deeply a wing dims into a mirror on the street side: 0 keeps every wing bright, 1 a full mirror.' },
    wingWidth: { default: 1, min: 0.5, max: 1.6, about: 'Thickness of the glass wings and their flash.' },
    opening: { default: 0.7, min: 0.3, max: 1.2, about: 'Half-angle of the lobby and street openings in the drum wall, in radians: wider means shorter side walls.' },
    flashes: { default: 10, min: 0, max: 30, about: 'Sparks of light per second where lit wings sweep past the lobby opening: 0 for none.' },
    lobbyLight: { default: 1, min: 0, max: 2, about: 'How strongly the warm lobby light spills out of the top opening: 0 for none.' },
  },
  variants: {
    luxury: {
      about: 'A grand hotel in brass and gold with six slow wings and extra sparkle.',
      colors: ['#e8c36a', '#7a5a1f', '#ffe9a8', '#fff6dc'], params: { wings: 6, turn: 2, flashes: 22, lobbyLight: 1.6 },
    },
    frost: {
      about: 'A cold glass door with two wide, dark mirror wings and no light spill.',
      colors: ['#bfe6ff', '#4b6a8f', '#9bd1ff', '#ffffff'], params: { wings: 2, tint: 1, lobbyLight: 0, flashes: 4 },
    },
    rush: {
      about: 'Rush hour: a fast door whose thin wings blur round, with a burst of glints.',
      params: { turn: 6, wingWidth: 0.6, flashes: 28 }, speed: 1.2,
    },
    mini: {
      about: 'A small door for a corner of the screen, turning slowly and clear.',
      params: { radius: 0.6, wings: 3, turn: 1, tint: 0.3, flashes: 3 },
    },
  },
  build(fx) {
    door(fx, false);
  },
  // Reduced motion: the door turns one step a loop and the glints are left out.
  reduced(fx) {
    door(fx, true);
  },
});
