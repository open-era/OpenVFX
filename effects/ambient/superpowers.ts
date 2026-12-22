import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { strideGhost } from '../../shapes/ambient-superpowers.ts';

type Param = 'trailLength' | 'wakeWidth' | 'fadeRate' | 'lanes' | 'streaks' | 'ghosts' | 'ghostGap' | 'dust' | 'wave';

/** One loop. A whole number of seconds is a whole number of drawings in the stepped themes. */
const PERIOD = 2;
/** The band starts this far behind the runner's middle, so it leaves from the back and not through the body. */
const BACK = 0.35;

/** Colours laid along a lane from its far tail to the runner: each lane starts on another role. */
const LANES: readonly (readonly Role[])[] = [
  ['accent', 'secondary', 'primary'],
  ['secondary', 'primary', 'core'],
  ['primary', 'accent', 'secondary'],
  ['core', 'primary', 'accent'],
  ['secondary', 'accent', 'primary'],
];

const LIFT = 1.1;

function lane(fx: Fx<Param>): void {
  const P = fx.p;
  const L = P.trailLength;
  const n = Math.round(P.lanes);
  const wake = P.wakeWidth;
  // How sharply the band narrows toward its tail: a higher rate is a shorter, quicker taper.
  const sharp = 0.45 + 0.8 * P.fadeRate;

  // The smeared band: coloured lanes fanned across y and z behind the runner. Each is a ribbon from a far tail
  // to the runner that waves in 3D space and narrows to a point. The wave closes on itself every period.
  for (let j = 0; j < n; j += 1) {
    const centre = n === 1 ? 0 : (j / (n - 1) - 0.5);
    // Lanes overlap a little, so they smear into one band and are not separate ribbons.
    const spacing = n === 1 ? 0 : (wake * 1.5) / (n - 1);
    const laneW = n === 1 ? wake * 1.5 : spacing * 1.5;
    const y0 = centre * wake * 1.5;
    const z0 = centre * wake * 1.25;
    const phase = j * 1.3;
    fx.ribbon({
      name: 'band', dur: PERIOD, loop: true,
      path: (s, u) => {
        const x = -BACK - L * (1 - s) ** 1.1;
        const sway = P.wave * 0.28 * (1 - s) * Math.sin(TAU * (0.9 * (1 - s) - u) + phase);
        const swayZ = P.wave * 0.34 * (1 - s) * Math.cos(TAU * (0.9 * (1 - s) - u) + phase);
        const spread = 0.55 + 0.45 * s;
        return [x, LIFT + y0 * spread + sway * (0.6 + wake * 0.4), z0 * spread + swayZ * (0.6 + wake * 0.4)];
      },
      head: 1, tail: 0,
      width: laneW,
      taper: (s) => Math.max(0.0, s) ** sharp,
      color: LANES[j % LANES.length] ?? LANES[0] ?? 'primary', alpha: 0.85, glow: 0.7, segments: 28,
      close: { size: keys([0, 1], [0.7, 0.9], [1, 0]), alpha: keys([0, 1], [0.6, 0.8], [0.95, 0]) },
    });
  }

  // A thin hot line down the middle of the band: where the smear is sharpest, and the first thing to go.
  fx.ribbon({
    name: 'glint', dur: PERIOD, loop: true,
    path: (s, u) => [
      -BACK - L * 0.7 * (1 - s),
      LIFT + 0.1 * Math.sin(TAU * (0.8 * (1 - s) - u)) * P.wave,
      0.22 * Math.cos(TAU * (0.8 * (1 - s) - u)) * P.wave,
    ],
    head: 1, tail: 0, width: 0.14 * wake, taper: (s) => s ** (sharp + 0.6),
    color: ['core', 'core'], alpha: 0.9, glow: 1, segments: 18,
    close: { size: keys([0, 1], [0.5, 0]), alpha: keys([0, 1], [0.4, 0.5], [0.8, 0]) },
  });
}

export default defineEffect({
  id: 'ambient.superpowers',
  title: 'Speed lane',
  category: 'ambient',
  kind: 'trail',
  objects: [],
  use: 'A character is running or racing at full speed. Play it on them for as long as the sprint lasts and stop it when they slow: a smear of colour tapers away behind them, with wind streaks, dust and faint afterimages of the stride.',
  find: {
    en: ['speed trail', 'sprint', 'run', 'super speed', 'speed lines', 'afterimage', 'motion blur', 'smear', 'dash trail', 'wake', 'speedster'],
    zh: ['速度拖尾', '冲刺', '残影', '极速', '速度线', '奔跑拖尾', '拖影'],
  },
  events: ['buff.speed', 'slide'],
  source: 'superpowers/lane-behind-the-runner',
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: 0.25,
  // The runner faces +x and the lane trails to -x, so the square is centred behind them.
  extent: 3.4,
  center: [-2.5, 1.1],
  // At trail 9 the band reaches 9.4 units back; at 5 ghosts 1.8 apart the last stands 9.9 back.
  extentMax: 8,
  params: {
    trailLength: { default: 5, min: 2, max: 9, about: 'How far back the smeared band reaches, in units.' },
    wakeWidth: { default: 1.2, min: 0.4, max: 2.5, about: 'How wide the band is: the height the coloured lanes spread over.' },
    fadeRate: { default: 1, min: 0.4, max: 2, about: 'How quickly the band and the afterimages thin away behind the runner: low lingers, high is gone in a few strides.' },
    lanes: { default: 3, min: 1, max: 5, about: 'How many coloured lanes make up the band. Rounded to a whole number.' },
    streaks: { default: 18, min: 0, max: 30, about: 'Wind streaks per second flying back past the runner; 0 for none.' },
    ghosts: { default: 3, min: 0, max: 5, about: 'How many faint outlines of the stride are left behind the runner; 0 for none. Rounded to a whole number.' },
    ghostGap: { default: 1.5, min: 0.9, max: 1.8, about: 'How far apart the stride afterimages stand, in units.' },
    dust: { default: 6, min: 0, max: 16, about: 'Puffs of dust kicked up behind the feet per second; 0 for none.' },
    wave: { default: 0.6, min: 0, max: 1, about: 'How much the band ripples in the wind as it trails away: 0 is a straight, flat smear.' },
  },
  variants: {
    flash: {
      about: 'A long, narrow, almost white-hot streak of a super-speedster, with few ghosts and fast wind.',
      colors: ['#ffe14a', '#ff7a1a', '#fff6c8'], params: { trailLength: 8, wakeWidth: 0.6, lanes: 2, ghosts: 1, streaks: 26, fadeRate: 0.6 },
    },
    stride: {
      about: 'A strobe of afterimages: little smear, many outlines of the stride left in a row.',
      params: { ghosts: 5, ghostGap: 1.2, lanes: 1, trailLength: 3, dust: 2, wakeWidth: 0.5 }, parts: { glint: { off: true } },
    },
    dusty: {
      about: 'A heavy run on a dry road: a short brown wake, lots of kicked-up dust and few streaks.',
      colors: ['#c79a5e', '#7a5a34', '#f1d9a6'], params: { dust: 16, streaks: 5, trailLength: 3.2, ghosts: 0, wave: 0.2 },
    },
    rainbow: {
      about: 'A wide five-lane ribbon of colour, rippling in the wind, for a joyful sprint.',
      colors: ['#ff4d6d', '#ffb02e', '#3bd16f', '#3da5ff', '#a45cff'], params: { lanes: 5, wakeWidth: 2.1, wave: 1, ghosts: 0, dust: 0 },
    },
    waveBlur: {
      about: 'A cool cyan-and-foam backward wave motion blur: five rippling wake bands and fast streaks trailing behind with no afterimages or dust.',
      colors: ['#1eb8e6', '#0e5a8a', '#63d8f2', '#e6fbff'], speed: 1.35, glow: 1.25,
      params: { trailLength: 5.3, wakeWidth: 1.85, fadeRate: 0.7, lanes: 5, streaks: 28, ghosts: 0, dust: 0, wave: 1 },
    },
    fishDart: {
      about: 'A short silver-blue line flicks from side to side behind a darting fish.',
      colors: ['#59dbed', '#08769e', '#185b87', '#edffff'], speed: 2.5, glow: 0.8,
      params: { trailLength: 3, wakeWidth: 0.5, fadeRate: 0.55, lanes: 1, streaks: 0, ghosts: 0, dust: 0, wave: 1 },
      parts: { glint: { size: 2.5 } },
    },
  },
  build(fx) {
    const P = fx.p;
    const L = P.trailLength;
    const k = fx.intensity;
    const wake = P.wakeWidth;
    const flat = fx.look.solid > 0;
    lane(fx);

    // Afterimages of the stride, farther back each time: fainter and thinner, the legs swapping over. The last of
    // them is a faint outline, which is all that is left of the stride.
    const ghosts = Math.round(P.ghosts);
    const ghostFall = 1 - 0.2 * P.fadeRate;
    for (let i = 0; i < ghosts; i += 1) {
      const dir = i % 2 === 0 ? 1 : -1;
      const a = 0.85 * ghostFall ** i;
      const zOff = dir * Math.max(0.18, wake * 0.22);
      fx.shape(strideGhost, {
        name: 'ghosts', facing: 'upright', dur: PERIOD, loop: true,
        pos: [-P.ghostGap * (i + 1) - 0.3, LIFT, zOff], size: 1.15,
        color: i % 2 === 0 ? 'primary' : 'accent', color2: 'secondary',
        alpha: flat ? a : (u: number) => a * (0.85 + 0.15 * Math.sin(TAU * (u + i * 0.25))), glow: 0.5,
        p: { stride: (u: number) => dir * 0.75 * Math.sin(TAU * (2 * u) + i * 0.8), line: ramp(0.06, 0.04), body: 0.3, lean: 0.3 },
        close: { size: keys([0, 1], [0.55, 0.7], [0.9, 0]), alpha: keys([0, 1], [0.7, 0.7], [0.95, 0]) },
      });
    }

    // Wind streaks: thin bright lines that fly back past the runner in a 3D wake cylinder.
    if (P.streaks > 0) {
      fx.sprites({
        name: 'streaks', sprite: 'spark', rate: P.streaks * k, life: [0.3, 0.5],
        from: { shape: 'box', w: 1.6, h: wake * 2.2, at: [-0.9, LIFT] },
        flight: { from3d: { shape: 'sphere', at: [-0.9, LIFT, 0], r: Math.max(0.45, wake * 1.1) }, tilt: 0.18, dragZ: 1.2, flowZ: 0.22 },
        dir: Math.PI, spread: 0.06, speed: [L * 1.6, L * 2.6], drag: 1.2, size: [0.05, 0.085], aspect: [8, 14],
        sizeOver: fade(0.1, 0.5), alphaOver: fade(0.1, 0.45), color: ['core', 'primary', 'accent'], glow: 1,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }

    // Dust kicked up from the ground behind the feet, drifting back and billowing sideways in 3D.
    if (P.dust > 0) {
      fx.sprites({
        name: 'dust', sprite: 'puff', rate: P.dust * k, life: [0.4, 0.5],
        from: { shape: 'line', from: [-0.5, LIFT - 0.95], to: [-2.2, LIFT - 0.95] },
        flight: { from3d: { shape: 'sphere', at: [-1.35, LIFT - 0.95, 0], r: 0.75 }, tilt: 0.22, dragZ: 1.8, flowZ: 0.14 },
        dir: Math.PI * 0.92, spread: 0.7, speed: [1.5, 4.5], drag: 1.8, gravity: 1.4, size: [0.1, 0.17], sizeOver: ramp(0.6, 1.7, ease.out),
        rot: [0, TAU], alpha: 0.7, alphaOver: fade(0.15, 0.7), color: ['secondary', 'accent'], glow: 0.1,
        close: { size: keys([0, 1], [0.3, 0]) },
      });
    }

    fx.sound('whoosh', { loop: true, volume: 0.7 });
  },
});
