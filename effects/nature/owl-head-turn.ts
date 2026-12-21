import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { owlBough, owlNight, watchOwl } from '../../shapes/owl-head-turn.ts';

type OwlContext = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 3.2;

function step(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function perch(fx: OwlContext, calm: boolean) {
  const { count, turn, bow, pause, eyes, tufts, moon, size } = fx.p as Record<'count' | 'turn' | 'bow' | 'pause' | 'eyes' | 'tufts' | 'moon' | 'size', number>;
  const flock = Math.round(count);
  const scale = 1.75 * Math.sqrt(fx.intensity);
  const phase = calm ? 0 : 10;
  const appear = (u: number) => step(0, 0.106, u) * (1 - step(0.827, 0.982, u));
  const frame = (u: number) => scale * appear(u);
  // Depths as fractions of the drawn quad's half-size: the crescent and stars sit furthest back, the
  // perch just behind the grip, and each owl stands upright as four slices with its face proudest.
  const SKY_Z = -0.30;
  const PERCH_Z = -0.16;
  const SLICE_Z = [-0.03, 0.05, 0.115, 0.20];
  fx.shape(owlNight, {
    name: 'night', dur: duration, size: frame, facing: 'upright',
    pos: (u: number): Vec3 => [0, 0, SKY_Z * frame(u)],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.18,
    p: { moon, shine: (u) => step(0.035, 0.19, u), drift: (u) => phase * u },
  });
  fx.shape(owlBough, {
    name: 'branch', dur: duration, size: frame, facing: 'upright',
    pos: (u: number): Vec3 => [0, 0, PERCH_Z * frame(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { reach: 0.77 + 0.078 * (flock - 1) },
  });
  for (let i = 0; i < flock; i++) {
    const offset = (i - (flock - 1) / 2) * (flock === 2 ? 0.66 : 0.514);
    const span = size * (flock === 1 ? 1 : flock === 2 ? 0.682 : 0.51);
    const cue = 0.15 + (flock === 1 ? 0.18 : 0.41 * i / (flock - 1));
    const softness = calm ? 0.32 : 1;
    const dip = (u: number) => step(cue, cue + 0.102, u) - step(cue + 0.132, cue + 0.244, u);
    const swivel = (u: number) => -0.94 + 0.94 * step(0.142, 0.32, u)
      + 1.04 * step(pause, pause + 0.146, u) - 0.1 * step(pause + 0.146, pause + 0.208, u);
    // Birds sharing a perch fan out a little in depth as well as along the branch.
    const lane = (i - (flock - 1) / 2) * 0.07;
    // The head and facial disc lean a little toward the viewer as the head swivels.
    const lead = (u: number) => 0.035 * Math.abs(swivel(u)) * softness;
    for (let part = 0; part < SLICE_Z.length; part++) {
      const z = lane + (SLICE_Z[part] as number);
      fx.shape(watchOwl, {
        name: 'owls', dur: duration, size: frame, facing: 'upright',
        pos: (u: number): Vec3 => [0, 0, (z + (part >= 2 ? lead(u) : 0)) * frame(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          offset, span, eyes, tufts, part,
          yaw: (u) => swivel(u) * turn * softness,
          gaze: (u) => swivel(u + 0.048) * softness,
          nod: (u) => bow * dip(u) * softness,
          lid: (u) => 1 - 0.94 * Math.max(bow * dip(u), flock > 1 ? 0 : step(0.341, 0.366, u) - step(0.369, 0.395, u)),
          breath: (u) => 0.018 * Math.sin(phase + i * 2 + u * 14) * softness,
        },
      });
    }
  }
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * pause, pitch: 0.64 });
}

export default defineEffect({
  id: 'nature.owl-head-turn',
  title: 'Night bird turning its head',
  category: 'nature',
  use: 'Place the owl at a forest lookout when it hears a sound and turns to follow it.',
  find: {
    en: ['night bird turning head', 'perched owl', 'owl looks around', 'nocturnal bird', 'owl swivel', 'moonlit branch'],
    zh: ['夜鸟转头', '猫头鹰回头', '枝头的猫头鹰', '夜枭环顾', '月下栖鸟'],
  },
  events: ['enemy.alert'],
  timing: 'once',
  duration,
  extent: 1.75,
  extentMax: 1.8,
  kind: 'figure',
  objects: ['branch', 'owls'],
  params: {
    count: { default: 1, min: 1, max: 3, about: 'Number of owls sharing the branch.' },
    size: { default: 1, min: 0.81, max: 1.06, about: 'Height of each bird relative to its space on the perch.' },
    turn: { default: 0.94, min: 0.04, max: 1, about: 'How far the face turns from one side to the other.' },
    bow: { default: 0.14, min: 0, max: 1, about: 'Depth of the nod, with 0 for no bow.' },
    pause: { default: 0.48, min: 0.354, max: 0.6, about: 'Fraction of the play before the second turn begins.' },
    eyes: { default: 1, min: 0.72, max: 1.13, about: 'Size of the round eyes inside the facial disc.' },
    tufts: { default: 0.96, min: 0.55, max: 1.24, about: 'Length of the two pointed ear tufts.' },
    moon: { default: 0.176, min: 0.105, max: 0.248, about: 'Radius of the crescent above the branch.' },
  },
  variants: {
    bowingInTurn: {
      about: 'Three owls close their eyes and bow in order from left to right for a curtain call.',
      params: { count: 3, bow: 1, turn: 0.08, tufts: 0.77 }, colors: ['#9983de', '#392955', '#ffc35a'],
    },
    snowyPair: {
      about: 'Two pale, short-tufted owls watch a winter clearing under a broad crescent.',
      params: { count: 2, moon: 0.24, tufts: 0.58, eyes: 0.84 }, colors: ['#cbecff', '#426488', '#ffd67a'],
    },
    startled: {
      about: 'A wide-eyed owl with tall tufts snaps to attention for a sudden warning.',
      params: { pause: 0.36, turn: 1, eyes: 1.13, tufts: 1.22 }, speed: 1.55,
      colors: ['#d57547', '#452337', '#ffdf70'], parts: { night: { off: true } },
    },
  },
  build(fx) { perch(fx, false); },
  reduced(fx) { perch(fx, true); },
});
