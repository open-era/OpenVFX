import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import { hoodAir, hoodSash, hoodSlot } from '../../shapes/tech-hood.ts';

// Two seconds: a whole number of drawings in the stepped themes (30 at 15 a second, 24 at 12), so the loop is exact.
const PERIOD = 2;
// Seconds the sash takes to slide down. The standing layers start here, exactly where the opening copies end.
const OPEN = 0.6;
// Seconds the ending takes after stop(): the sheet dies away, the sash lifts, the dust is drawn out.
const RELEASE = 0.7;
// The hood is drawn in a square quad of half-size 0.6 x its width; its opening is 1.0 x 0.8 of that width, centred
// on the quad, so the bench is at y = 0 and the lintel at y = 0.8 x width.
const QUAD = 0.6;
const HW = 0.5 / QUAD; // half width of the opening, in quad coordinates
const HH = 0.4 / QUAD; // half height of the opening, in quad coordinates

export default defineEffect({
  id: 'tech.true-crime',
  title: 'Fume hood air curtain',
  category: 'tech', kind: 'vortex', objects: ['bench', 'vent', 'sash'],
  use: 'A lab bench under a ventilated hood: the glass sash slides down, a pale sheet of air drops across the bench and loose dust spirals up into the vent. Play it at the middle of the bench and stop it when the hood is shut off.',
  find: {
    en: ['fume hood', 'air curtain', 'lab hood', 'ventilated hood', 'forensic lab', 'laboratory', 'extractor', 'dust extraction', 'sash', 'clean air'],
    zh: ['通风橱', '空气幕', '实验室', '抽风', '排风', '法医实验室', '玻璃拉门', '粉尘'],
  },
  events: ['ambient.dust', 'absorb'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 1.8,
  // The quad is 1.2 x the width square and stands on the bench: at width 4 it reaches 4 units up from the bench.
  center: [0, 1.2],
  extentMax: 2.8,
  elemental: true,
  params: {
    width: { default: 3, min: 2, max: 4, about: 'Width of the hood opening in units; the opening is 0.8 times as high.' },
    sash: { default: 0.45, min: 0.2, max: 0.85, about: 'How far the sash is open, as a share of the opening height: 0.2 a narrow slot, 0.85 nearly all of it.' },
    airSpeed: { default: 1, min: 0.5, max: 2, about: 'How fast the sheet of air streams down: 0.5 a slow drift, 2 a rush.' },
    depth: { default: 1, min: 0.4, max: 2, about: 'How thick the sheet of air is: 0.4 a few thin lanes, 2 a dense curtain.' },
    dust: { default: 14, min: 0, max: 40, about: 'Specks of dust drawn up to the vent per second; 0 for none.' },
    turns: { default: 1.5, min: 0.5, max: 3, about: 'Turns the dust thread makes on its way from the bench to the vent.' },
    swirl: { default: 0.22, min: 0.1, max: 0.45, about: 'Radius of the dust spiral, as a share of the hood width.' },
    suction: { default: 1, min: 0.5, max: 2, about: 'How hard the vent pulls: 0.5 the dust drifts up late, 2 it is drawn out almost at once.' },
    spin: { default: 1, min: -2, max: 2, about: 'Turns the dust thread makes per 2 s loop; negative turns it the other way, 0 holds it still. Rounded to a whole number so the loop has no jump.' },
    glass: { default: 1, min: 0, max: 1.6, about: 'How much the glass shows: its tint and the glints that cross it; 0 leaves a clear pane with a frame.' },
  },
  variants: {
    cleanroom: {
      about: 'A clean-room hood: pale blue air in many fine lanes, a wide-open sash and a slow, straight thread of dust.',
      colors: ['#bfeaff', '#6fc3ff', '#e8f7ff'],
      params: { depth: 1.8, sash: 0.7, airSpeed: 0.7, turns: 0.5, swirl: 0.1, glass: 1.4 },
    },
    toxic: {
      about: 'A hood over something nasty: sickly green air pulled hard through a narrow slot, with a thick, fast dust spiral.',
      colors: ['#9dff3c', '#3fae1b', '#e6ff8a'],
      params: { sash: 0.25, airSpeed: 1.6, dust: 34, suction: 1.8, turns: 2.5, swirl: 0.32 },
    },
    bench: {
      about: 'A small bench hood: a narrow cabinet with a lazy breeze and only a pinch of dust.',
      scale: 0.7,
      params: { width: 2, airSpeed: 0.6, dust: 6, depth: 0.6 },
    },
    blast: {
      about: 'An extraction run flat out: a gale of dense, fast air, dust whirling the other way and the glass glinting.',
      colors: ['#ffb347', '#ff6a2b', '#fff0c8'],
      params: { airSpeed: 2, depth: 1.6, dust: 40, suction: 2, spin: -2, turns: 3 },
    },
    still: {
      about: 'A hood left on standby: the sash down, a thin veil of air and the dust hardly moving.',
      params: { airSpeed: 0.5, depth: 0.4, dust: 4, suction: 0.5, spin: 0 },
      parts: { flecks: { off: true } },
    },
  },
  build(fx) {
    const { width: W, sash: gap, airSpeed: speed, depth, dust, turns, swirl, suction, spin, glass } = fx.p as Record<
      'width' | 'sash' | 'airSpeed' | 'depth' | 'dust' | 'turns' | 'swirl' | 'suction' | 'spin' | 'glass', number>;
    const back = -0.055 * W;
    const face = 0.085 * W;
    const phase = fx.rand.range(-0.24, 0.24);
    const k = fx.intensity;
    const S = QUAD * W; // quad half-size in units
    const cy = 0.4 * W; // the quad's centre height: the middle of the opening
    const H = 0.8 * W;
    const open = 1 - gap; // share of the opening the pane has come down at rest
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const sheetSpan = 2 * HH * gap; // height of the sheet of air in quad coordinates
    const gapH = H * gap; // the same in units
    const ventY = cy + (HH - 0.1) * S; // where the exhaust slot is, in units
    const slots = { hw: HW, hh: HH };
    const turnsPer = Math.round(spin);
    const upright = (z: number) => ({ facing: 'upright' as const, pos: [0, cy, z] as const, size: S });

    // ---- the bench and the exhaust slot: standing bars along the opening, with a glint that runs across the bench
    // and into the slot. They close by shrinking, so flat styles leave no ghost.
    const barClose = { size: keys([0, 1], [0.5, 1], [0.9, 0]), alpha: keys([0, 1], [0.6, 1], [0.95, 0]) };
    fx.shape(hoodSlot, {
      name: 'bench', ...upright(face), color: 'accent', color2: 'core', color3: 'secondary', glow: 0.5,
      p: { y: -HH, len: 0.85, thick: 0.028 * Math.sqrt(chunk), slats: 0, flow: 2 },
      close: barClose,
    });
    fx.shape(hoodSlot, {
      name: 'vent', ...upright(back), color: 'primary', color2: 'core', color3: 'accent', glow: 0.6,
      p: { y: HH - 0.1, len: 0.5, thick: 0.045 * Math.sqrt(chunk), slats: 9, flow: -2 * Math.max(1, Math.round(suction)) },
      close: barClose,
    });

    // ---- the sheet of air: lanes of bright dashes streaming down from the sash rail to the bench. The opening copy
    // is as tall as the gap the sash leaves under it as it comes down; the standing copy takes over where it ends.
    const lanes = Math.round(14 * depth);
    const lane = 0.014 * Math.sqrt(chunk) * (0.8 + 0.2 * depth);
    const flow = Math.round(speed * 3);
    const air = { hw: HW, hh: HH, lanes, lane, flow, pitch: 0.5, dash: 0.4, body: depth };
    const sashDrop = (u: number): number => 0.04 + (open - 0.04) * ease.outCubic(Math.min(1, u));
    fx.shape(hoodAir, {
      name: 'curtain', loop: false, dur: OPEN, ...upright(face * 0.76), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
      p: { ...air, span: (u) => 2 * HH * (1 - sashDrop(u)) },
    });
    fx.shape(hoodAir, {
      name: 'curtain', at: OPEN, ...upright(face * 0.76), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
      p: { ...air, span: sheetSpan },
      close: { p: { span: keys([0, 1], [0.55, 0.3], [0.85, 0]) }, alpha: keys([0, 1], [0.7, 1], [0.95, 0]) },
    });

    // ---- flecks of air: short bright streaks that fall through the sheet. They fall on real gravity, so a game's
    // `gravity` and `wind` reach them.
    fx.sprites({
      depthOffset: p => face * 0.76 + (p.r[3] - 0.5) * W * depth * 0.06,
      name: 'flecks', sprite: 'spark', rate: 26 * depth * k, life: [0.12, 0.26],
      from: { shape: 'box', w: 0.9 * W, h: gapH, at: [0, gapH / 2] }, dir: -Math.PI / 2, spread: 0.12, speed: [0.6 * speed, 1.2 * speed],
      gravity: 4 * speed, size: [0.03, 0.05], aspect: [3, 6], sizeOver: pix ? keys([0, 1], [0.6, 1], [1, 0]) : ramp(1, 0.2),
      alphaOver: pix ? undefined : fade(0.1, 0.4), color: ['core', 'accent'], glow: 1, rot: 'velocity', close: { size: keys([0, 1], [0.4, 0]) },
    });

    // ---- the dust: specks lifted off the bench into a slow spiral, drawn into the vent slot behind the glass. A
    // stream repeats every longest life, so that is one period.
    const suck = 1.5 / suction;
    const dustSpin = Math.sign(turnsPer || 1);
    const R = swirl * W;
    const spiralDepth = Math.min(0.55 * R, face * 0.95);
    const spiralZ = (s: number, a: number) => back * s + spiralDepth * (1 - s) ** 0.8 * Math.cos(a);
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dust * k, life: [1.2, PERIOD],
      depthOffset: p => spiralZ(p.u ** suck, phase + TAU * (p.r[3] + dustSpin * turns * p.u)),
      from: { shape: 'box', w: 0.5 * W, h: 0.06 * W, at: [0, 0.05 * W] }, speed: 0, orbit: [0.4 * dustSpin, 0.9 * dustSpin],
      pull: { to: [0, ventY], over: (u) => u ** suck }, wobble: { amp: 0.05 * W, freq: 0.9 },
      size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.5], [0.12, 1], [0.8, 0.8], [1, 0]) : keys([0, 0.2], [0.12, 1], [0.85, 0.7], [1, 0.1]),
      alphaOver: pix ? undefined : fade(0.08, 0.2), color: ['core', 'accent', 'secondary', 'primary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
    });

    // The thread the dust rides: a helix from the bench to the slot, turning slowly. It stays on its path under a
    // game's wind (a ribbon, not particles) and narrows as it nears the vent.
    const y0 = 0.06 * W;
    const thread = (offset: number) => (s: number, u: number): [number, number, number] => {
      const a = TAU * (turns * s + turnsPer * u) + phase + offset;
      return [R * (1 - s) ** 0.8 * Math.sin(a), y0 + (ventY - y0) * s, spiralZ(s, a)];
    };
    const strand = {
      head: 1, tail: 0, width: 0.07 * Math.sqrt(chunk), taper: (s: number) => 0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, s * 1.05)) ** 0.6,
      alpha: 1, glow: 0.8, segments: 48, close: { size: keys([0, 1], [0.4, 1], [0.8, 0]), alpha: keys([0, 1], [0.5, 1], [0.85, 0]) },
    };
    fx.ribbon({ name: 'thread', path: thread(0), color: ['accent', 'primary', 'core'], ...strand });
    fx.ribbon({ name: 'thread', path: thread(Math.PI), color: ['accent', 'secondary', 'core'], ...strand });

    // ---- the sash: the glass pane slides down to its stop and stays there. The opening copy comes down, the standing
    // copy holds, and in the ending the pane lifts out of the way.
    const glints = Math.round(glass);
    const pane = { ...slots, tint: glass, sweep: glints, rail: 0.05 * Math.sqrt(chunk) };
    fx.shape(hoodSash, {
      name: 'sash', loop: false, dur: OPEN, ...upright(face), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
      p: { ...pane, drop: sashDrop },
    });
    fx.shape(hoodSash, {
      name: 'sash', at: OPEN, ...upright(face), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.5,
      p: { ...pane, drop: open },
      close: { p: { drop: (e) => (e < 0.25 ? 1 : 1 - 0.95 * ease.inOut((e - 0.25) / 0.6)) }, size: keys([0, 1], [0.7, 1], [0.92, 0]), alpha: keys([0, 1], [0.8, 1], [0.97, 0]) },
    });

    fx.light({ name: 'light', pos: [0, cy], color: 'primary', intensity: (u) => 0.5 + 0.1 * Math.cos(u * TAU * 2), radius: 2.4 * W / 3 + 1, close: { alpha: ramp(1, 0) } });

    // The ending: a last gust of dust drawn up through the slot as the sash lifts.
    fx.sprites({
      name: 'dust', when: 'stop', sprite: 'mote', count: 10 * k, emit: 0.25, life: [0.3, 0.45],
      depthOffset: p => spiralZ(p.u ** 1.3, phase + TAU * (p.r[3] + dustSpin * p.u)),
      from: { shape: 'box', w: 0.6 * W, h: 0.4 * W, at: [0, 0.4 * W] }, speed: 0, pull: { to: [0, ventY], over: (u) => u ** 1.3 },
      size: [0.05, 0.09], sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), color: ['core', 'primary'], glow: 1,
    });

    fx.sound('sweep', { volume: 0.5 });
    fx.sound('whoosh', { at: OPEN, loop: true, volume: 0.3 });
    fx.sound('sweep', { when: 'stop', volume: 0.4 });
  },
});
