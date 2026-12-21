import { defineEffect, fall, keys } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { chalkCrescent, chalkDoor, chalkStub } from '../../shapes/chalk-crescent-door.ts';

const duration = 2.4;
const QUAD = 1.923; // crescent quad half-size in outer radii

/** Arched door outline matching chalkDoor (right, up), pre-rotated by `turn` so 3D aligns with `rot: turn`. */
function doorOutline(wD: number, hD: number, turn: number): Vec2[] {
  const hw = 0.62 * wD;
  const bottom = -0.90 * hD;
  const archY = 0.30 * hD;
  const archR = 0.62 * hD;
  const steps = 14;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const rot = (x: number, y: number): Vec2 => [x * c - y * s, x * s + y * c];
  const pts: Vec2[] = [rot(-hw, bottom), rot(hw, bottom)];
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * i) / steps;
    pts.push(rot(hw * Math.cos(a), archY + archR * Math.sin(a)));
  }
  return pts;
}

/** Shared builder: `calm` draws the crescent in one gentle swell instead of the sweeping hand. */
function mark(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean): void {
  const { chord, thickness, markSize, tilt, boards, drawTime, grain, dust, glow, fadeOut } = fx.p as Record<
    'chord' | 'thickness' | 'markSize' | 'tilt' | 'boards' | 'drawTime' | 'grain' | 'dust' | 'glow' | 'fadeOut', number>;
  const k = Math.sqrt(fx.intensity);
  const Hd = 1.72 * k;
  const R = 0.57 * k * markSize;
  const span = 0.6 + 0.7 * chord;
  const cs = Math.cos(span);
  const seed = fx.rand.range(0.1, 6.0);
  const turn = tilt * (fx.rand.next() < 0.5 ? -1 : 1);

  // All times below are fractions of the play.
  const sweepDur = (calm ? 0.44 : drawTime) / duration;
  const moveAt = calm ? 0.04 : 0.05;
  const doneAt = moveAt + sweepDur;
  const peakAt = doneAt + 0.06;
  const holdAt = doneAt + 0.22 * fadeOut;
  const sweep = calm ? keys([0, 0.32], [0.07, 1]) : keys([0, 0], [0.03, 0.06], [doneAt, 1]);
  const live = keys([0, 0.18], [moveAt, 0.26], [doneAt, 1], [peakAt, 1], [1, 0.55]);
  const lit = keys([0, 0], [moveAt, 0.16], [doneAt, 0.86], [peakAt, 1], [1, 0.42]);
  const doorIn = keys([0, 0.25], [0.075, 1], [0.925, 1], [0.985, 0]);
  const cOut = keys([0, 1], [holdAt, 1], [0.945, 0.16], [1, 0]);
  const unitY = 0.03 * k;
  const wD = 0.76 * Hd;
  // Lift the door so even its tilted lower corner stands cleanly on y = 0 when grounded.
  const liftY = 0.90 * Hd * Math.cos(turn) + 0.62 * wD * Math.abs(Math.sin(turn)) + 0.02;
  const doorDepth = 0.26 * k;
  const halfDepth = doorDepth * 0.5;
  const solidDoor = {
    kind: 'extrude' as const,
    outline: doorOutline(wD * 0.97, Hd * 0.97, turn),
    depth: doorDepth,
    bevel: 0.024 * k,
  };
  const ang = (u: number) => -span + 2 * span * Math.min(1, Math.max(0, u));
  // Head of the sweeping chalk in the crescent quad's local frame, scaled to units and turned with the door.
  const head = (phi: number): [number, number] => {
    const lx = 0.5 * R * (1 + cs) - R * Math.cos(phi);
    const ly = R * Math.sin(phi);
    return [lx * Math.cos(turn) - ly * Math.sin(turn), unitY + lx * Math.sin(turn) + ly * Math.cos(turn)];
  };

  const flat = fx.look.solid > 0;
  const solidAlpha = flat
    ? (u: number) => (doorIn(u) < 0.05 ? 0 : 1)
    : keys([0, 0], [0.05, 0], [0.075, 1], [0.925, 1], [0.945, 0], [1, 0]);
  const solidSize = flat
    ? (u: number) => (doorIn(u) < 0.2 ? 0 : Math.pow(doorIn(u), fx.look.solid))
    : 1;
  // The solid arched wooden door that carries the glowing mark, with the detailed plank face mounted in front.
  fx.mesh({
    name: 'door',
    geometry: solidDoor,
    dur: duration,
    pos: [0, 0, liftY],
    size: solidSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.65,
    emissive: 0.16,
    alpha: solidAlpha,
    fallback: 'none',
  });
  fx.shape(chalkDoor, {
    name: 'door', dur: duration, pos: [0, liftY, halfDepth + 0.016], facing: 'upright', size: [wD, Hd], rot: turn,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: doorIn, p: { planks: Math.round(boards), grain, lit: (u: number) => lit(u) * 0.85, seed },
  });

  // The luminous chalk crescent, drawn upright across the door face and then thinning away.
  fx.shape(chalkCrescent, {
    name: 'crescent', dur: duration, pos: [0, unitY + liftY, halfDepth + 0.04], facing: 'upright', size: R * QUAD, rot: turn,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.62,
    alpha: cOut, p: {
      width: thickness * 0.55, grain, sweep, halo: glow * 1.15, seed, span, heat: live,
    },
  });

  // The chalk stub that rides the sweeping head in front of the door, nib down on the mark.
  if (!calm) {
    const stick = keys([0, 0.5], [0.04, 1], [0.94, 1], [1, 0]);
    fx.shape(chalkStub, {
      name: 'chalkStick', at: moveAt * duration - 0.02, dur: sweepDur * duration + 0.12,
      pos: (u: number) => {
        const [hx, hy] = head(ang(-span + 2 * span * Math.min(1, Math.max(0, u))));
        return [hx, hy + liftY, halfDepth + 0.095];
      },
      facing: 'upright',
      rot: (u: number) => turn + 0.4 * Math.sin(-span + 2 * span * Math.min(1, Math.max(0, u))),
      size: (u: number) => 0.17 * k * stick(u),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.15, p: { seed },
    });
  }

  // Loose chalk powder thrown off the mark forward from the door as the horn is dragged around.
  const dustCount = Math.max(1, Math.round(dust * fx.intensity / 5));
  const spread = calm ? 0.35 : 1;
  for (let i = 0; i < 5; i++) {
    const t = duration * (moveAt + sweepDur * (i + fx.rand.next() * 0.5) / 5);
    const [hx, hy] = head(-span + 2 * span * ((i + 0.5) / 5));
    fx.sprites({
      name: 'powder', sprite: 'mote', at: t, from: { shape: 'disc', at: [hx, hy + liftY], r: 0.10 * k },
      count: dustCount, emit: 0.06, life: [0.28, 0.56],
      speed: [0.4 * k * spread, 1.3 * k * spread], drag: 3.6, gravity: calm ? 1.6 : 4.2,
      size: [0.018 * k, 0.044 * k], sizeOver: fall(0.26),
      depthOffset: (p) => halfDepth + 0.06 + p.r[3] * 0.65 * p.u,
      color: ['core', 'accent', 'primary'], glow: 0.72,
    });
  }
  fx.sound('sweep', { at: moveAt * duration, volume: 0.28, pitch: 1.35 / Math.max(0.3, drawTime) });
  fx.sound('sparkle', { at: doneAt * duration, volume: 0.22, pitch: 1.1 });
  fx.signal('drawn', doneAt * duration);
}

export default defineEffect({
  id: 'arcane.chalk-crescent-door',
  title: 'Glowing chalk crescent on a door',
  category: 'arcane',
  use: 'Place at the centre of a closed door to draw a luminous chalk crescent across its boards when a ward is marked.',
  find: {
    en: ['glowing chalk crescent on door', 'luminous chalk moon mark', 'chalk crescent ward on gate', 'glowing crescent drawn on wood'],
    zh: ['门上发光的粉笔月牙', '粉笔月牙印记', '门板夜光粉笔画', '发光月牙封印'],
  },
  events: ['level.start', 'checkpoint', 'ui.confirm'],
  timing: 'once', duration, center: [0, 1.62], extent: 2.25, extentMax: 2.6,
  kind: 'trace', objects: ['door'],
  params: {
    chord: { default: 1, min: 0.68, max: 1.28, about: 'Openness of the crescent arc against a tight or wide moon.' },
    thickness: { default: 0.32, min: 0.18, max: 0.5, about: 'Thickest width of the chalk stroke at its belly.' },
    markSize: { default: 1, min: 0.8, max: 1.22, about: 'Scale of the crescent mark over the door face.' },
    tilt: { default: 0.2, min: 0, max: 0.42, about: 'Tilt of the moon mark in radians, 0 for upright.' },
    boards: { default: 5, min: 3, max: 7, about: 'Number of wooden planks across the door.' },
    drawTime: { default: 1.02, min: 0.6, max: 1.38, about: 'Seconds the chalk horn takes to circle the crescent.' },
    grain: { default: 0.7, min: 0.25, max: 1, about: 'Dry tooth of the chalk and grain of the timber.' },
    dust: { default: 42, min: 12, max: 86, about: 'Loose chalk powder grains flicked off the stroke.' },
    glow: { default: 1, min: 0.45, max: 1.6, about: 'Width of the light halo around the chalk.' },
    fadeOut: { default: 0.45, min: 0.25, max: 0.7, about: 'Share of the play the mark holds before fading.' },
  },
  variants: {
    wardSeal: { about: 'A pale ghost-blue crescent locks on a dark oak gate and lingers as a warded seal.',
      colors: ['#9fdcff', '#3a55a8', '#e9fbff', '#ffffff'], params: { chord: 0.78, thickness: 0.4, glow: 1.5, fadeOut: 0.68, tilt: 0.08 } },
    quickDab: { about: 'A small quick amber crescent dashed across a narrow cellar door with heavy powder.',
      colors: ['#ffb347', '#a04a1e', '#ffe6a8', '#fffbe6'], params: { chord: 1.24, thickness: 0.22, markSize: 0.84, drawTime: 0.62, dust: 78, glow: 0.7 }, scale: 0.9 },
    bareMark: { about: 'Only a thick glowing rose crescent floats where the game already draws its own door.',
      colors: ['#ff3f98', '#6a1d8c', '#ffe0f0', '#fff5fb'], objects: false, scale: 1.12,
      params: { tilt: 0.4, glow: 1.5, thickness: 0.5, markSize: 1.22 } },
  },
  build(fx) { mark(fx, false); },
  reduced(fx) { mark(fx, true); },
});
