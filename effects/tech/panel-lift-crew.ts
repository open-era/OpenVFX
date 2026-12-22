import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { crewFigure, floorScuff, lockGlints } from '../../shapes/panel-lift-crew.ts';

type Params = 'panels' | 'panelWidth' | 'panelHeight' | 'lift' | 'liftTime' | 'stagger' | 'turn' | 'standoff' | 'workerHeight' | 'dust';

/** Whole play, in seconds. */
const DURATION = 2.1;
/** When the first pair starts to heave, in seconds. */
const START = 0.06;
const POST_W = 0.16;
const BEAM_H = 0.17;
const RAIL_H = 0.15;
const GAP_TOP = 0.11;
const PANEL_D = 0.075;
const LIFT_START = 0.05;
/** Seconds a panel takes to settle on the sill after reaching its seat height. */
const SETTLE_T = 0.24;
const FADE_FROM = 0.84;
const FADE_TO = 0.985;

function make(fx: Fx<Params>): void {
  const { panels, panelWidth, panelHeight, lift, liftTime, stagger, turn, standoff, workerHeight, dust } = fx.p as Record<Params, number>;
  const n = Math.max(1, Math.round(panels));
  const k = Math.sqrt(fx.intensity);
  const W = panelWidth * k;
  const H = panelHeight * k;
  const L = lift * k;
  const T = DURATION;
  const liftT = liftTime;
  const stag = stagger;
  const wallHalf = n * W * 0.5;
  const postW = POST_W * k;
  const postX = wallHalf + postW * 0.5;
  const frameH = L + H + GAP_TOP * k;
  const topY = frameH + BEAM_H * k;
  const beamHalf = wallHalf + postW + 0.12 * k;
  const railH = RAIL_H * k;
  const away0 = standoff * k;
  const workerH = workerHeight * k;
  const workerZ = away0 + 0.3 * k;
  const lift0 = LIFT_START * k;
  const seed = fx.rand.next();
  const lastLock = START + (n - 1) * stag + liftT;
  const soft = fx.look.edge > 0.2;
  const gap = 0.045 * k;

  // Everything gathers in when the last panel is seated, leaving nothing at the end of the play.
  const shrink = (u: number): number => {
    const t = u * T;
    const a = T * FADE_FROM;
    const b = T * FADE_TO;
    return t <= a ? 1 : 1 - ease.inCubic(clamp01((t - a) / (b - a)));
  };
  const clockOf = (i: number, u: number): number => u * T - (START + i * stag);
  // 0 before the panel moves, 1 when it stands upright in the frame.
  const rise = (i: number, u: number): number => {
    const p = clamp01(clockOf(i, u) / liftT);
    return p * p * (3 - 2 * p);
  };
  // Height of the panel bottom: fast heave, then a small hop that settles onto the sill.
  const seat = (i: number, u: number): number => {
    const t = clockOf(i, u);
    const p = clamp01(t / liftT);
    const base = p * p * (3 - 2 * p);
    const after = clamp01((t - liftT) / SETTLE_T);
    const hop = 0.05 * Math.sin(after * Math.PI) * (1 - after);
    return lift0 + (L - lift0) * (base + hop);
  };

  // ---- 1. A dusty pool on the floor under the frame and the crew's feet, drawn first so the scene stands on it.
  const scuffHalfW = beamHalf + 0.06 * k;
  const scuffAway = -workerZ * 0.45;
  const scuffHalfA = workerZ * 0.7 + 0.12 * k;
  fx.shape(floorScuff, {
    name: 'groundDust', space: 'ground', pos: [0, scuffAway, 0], size: [scuffHalfW, scuffHalfA],
    color: 'secondary', color2: 'primary', glow: 0.05,
    alpha: keys([0, 0], [0.08, 1], [0.78, 1], [0.92, 0]),
    p: {},
  });

  // ---- 2. Standing frame: two posts, a top beam and the sill the panels come to rest on.
  const bevel = Math.min(0.016 * k, postW * 0.3);
  const postGeo: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: [[-postW * 0.5, 0], [postW * 0.5, 0], [postW * 0.5, topY], [-postW * 0.5, topY]],
    depth: postW,
    bevel,
  };
  fx.mesh({
    name: 'frame', geometry: postGeo, count: 2, radius: postX, variation: 0, size: (u) => shrink(u),
    pos: [0, 0, 0], color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.7, emissive: 0.04,
    fallback: 'none',
  });
  const beamH = BEAM_H * k;
  const beamGeo: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: [[-beamHalf, -beamH * 0.5], [beamHalf, -beamH * 0.5], [beamHalf, beamH * 0.5], [-beamHalf, beamH * 0.5]],
    depth: postW,
    bevel,
  };
  fx.mesh({
    name: 'frame', geometry: beamGeo, size: (u) => shrink(u), pos: [0, 0, frameH + beamH * 0.5],
    color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.7, emissive: 0.04, fallback: 'none',
  });
  const railGeo: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: [[-wallHalf, 0], [wallHalf, 0], [wallHalf, railH], [-wallHalf, railH]],
    depth: postW * 0.8,
    bevel: Math.min(0.012 * k, postW * 0.22),
  };
  fx.mesh({
    name: 'frame', geometry: railGeo, size: (u) => shrink(u), pos: [0, 0, L - railH],
    color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.7, emissive: 0.04, fallback: 'none',
  });

  // ---- 3. Panels: each starts low and turned in front of its bay, then rises and squares up into the frame.
  const geomW = W - gap;
  const panelGeo: MeshSpec['geometry'] = {
    kind: 'extrude',
    outline: [[-geomW * 0.5, 0], [geomW * 0.5, 0], [geomW * 0.5, H], [-geomW * 0.5, H]],
    depth: PANEL_D,
    bevel: 0.02,
  };
  for (let i = 0; i < n; i++) {
    const cx = (i - (n - 1) * 0.5) * W;
    const dir = i % 2 === 0 ? 1 : -1;
    const yawOut = turn * dir;
    const rollOut = turn * 0.22 * -dir;
    // Neighbouring panels take the two main roles in turn, so the wall reads as separate boards in every theme.
    const face = i % 2 === 0 ? 'primary' : 'secondary';
    const shade = i % 2 === 0 ? 'secondary' : 'primary';
    const yaw = (u: number): number => yawOut * (1 - rise(i, u));
    const roll = (u: number): number => rollOut * (1 - rise(i, u));
    const away = (u: number): number => -away0 * (1 - rise(i, u));
    fx.mesh({
      name: 'panels', geometry: panelGeo, dur: T, size: (u) => shrink(u),
      pos: (u): [number, number, number] => [cx, away(u), seat(i, u)],
      rot: yaw, tilt: roll,
      color: face, color2: shade, color3: 'accent', rim: 0.85, emissive: 0.03,
      fallback: 'none',
    });
  }

  // ---- 4. The crew: pairs of hard-hat workers standing on the floor in front of each bay, heaving in step.
  const halfHq = workerH * 0.58;
  const halfWq = beamHalf + 0.12 * k;
  const crewAlpha = keys([0, 1], [0.82, 1], [0.975, 0]);
  fx.shape(crewFigure, {
    name: 'workers', dur: T, pos: [0, halfHq, workerZ], facing: 'upright', size: [halfWq, halfHq],
    color: 'primary', color2: 'accent', color3: 'core', alpha: crewAlpha, glow: soft ? 0.03 : 0.02,
    p: {
      halfW: halfWq, halfH: halfHq, workerH, panelW: W, count: n,
      liftDur: liftT, start0: START, stagger: stag, dur: T, phase: seed,
    },
  });

  // ---- 5. Lock glints popping on each bay's four slot corners as the panel seats.
  const glintMid = topY * 0.5;
  const glintHalfH = topY * 0.5 + 0.12 * k;
  const glintHalfW = beamHalf + 0.16 * k;
  fx.shape(lockGlints, {
    name: 'lockGlints', dur: T, pos: [0, glintMid, 0.08 * k], facing: 'upright', size: [glintHalfW, glintHalfH],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.85,
    alpha: keys([0, 1], [0.86, 1], [0.99, 0]),
    p: {
      halfW: glintHalfW, halfH: glintHalfH, midY: glintMid, panelW: W, count: n,
      liftDur: liftT, start0: START, stagger: stag, dur: T, lift: L, panelH: H,
      glint: 0.32 * k, life: 0.36,
    },
  });

  // ---- 6. Dust kicked up along the wall base through the lifting, puffing out and drifting down.
  const dustCount = Math.round(dust * n * fx.intensity);

  const emitEnd = Math.min(T - 1.0, liftT * 0.85 + (n - 1) * stag);
  fx.field({
    name: 'dust', sprite: 'puff', count: dustCount, emit: Math.max(0.1, emitEnd), life: [0.45, 0.9],
    from3d: { shape: 'box', w: wallHalf * 1.9, h: 0.28 * k, d: 0.34 * k, at: [0, 0.22 * k, workerZ] },
    speed: [0.2 * k, 0.85 * k], drag: 2.8, gravity: 0.5, size: [0.15 * k, 0.3 * k], sizeOver: (u) => 0.6 + 0.7 * u,
    alphaOver: keys([0, 0], [0.1, 1], [0.5, 0.85], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.2,
  });

  for (let i = 0; i < n; i++) {
    const s = START + i * stag;
    fx.sound('whoosh', { at: s, pitch: 0.72 + 0.06 * i, volume: 0.32 / Math.sqrt(n) });
    fx.sound('click', { at: s + liftT + 0.03, pitch: 0.86 + 0.1 * i, volume: 0.5 / Math.sqrt(n) });
  }
  fx.feel({ at: lastLock + 0.02, shake: 0.07, hitstop: 14 });
  fx.signal('seated', lastLock + 0.02);
}

export default defineEffect({
  id: 'tech.panel-lift-crew',
  title: 'Panel lift crew',
  category: 'tech',
  use: 'Play at a wall frame on the ground as a crew heaves wall panels up into place.',
  find: {
    en: ['workers lift panels into frame', 'crew lifting wall panels', 'workers raising panels into a frame', 'construction crew installing wall panels', 'builders lifting panel onto frame'],
    zh: ['工人抬板入框', '工人安装墙板', '工班抬起墙板入架'],
  },
  events: ['spawn', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 3.2,
  center: [0, 0.9],
  kind: 'debris',
  objects: ['frame', 'workers'],
  params: {
    panels: { default: 3, min: 2, max: 3, about: 'Number of wall panels the crew lifts into the frame.' },
    panelWidth: { default: 1.42, min: 1.36, max: 1.8, about: 'Width of each panel in effect units.' },
    panelHeight: { default: 1.55, min: 1.35, max: 1.95, about: 'Height of each panel in effect units.' },
    lift: { default: 0.42, min: 0.28, max: 0.68, about: 'Height the bottom of each panel is raised to as it seats in the frame.' },
    liftTime: { default: 0.7, min: 0.5, max: 0.8, about: 'Seconds each panel takes to rise into place.' },
    stagger: { default: 0.22, min: 0.1, max: 0.28, about: 'Seconds between one panel starting to rise and the next.' },
    turn: { default: 0.32, min: 0.1, max: 0.5, about: 'How far each panel starts turned and tilted before it squares up into the frame.' },
    standoff: { default: 0.42, min: 0.15, max: 0.62, about: 'How far in front of the frame each panel starts, in effect units.' },
    workerHeight: { default: 1.48, min: 1.28, max: 1.6, about: 'Height of each worker in effect units.' },
    dust: { default: 16, min: 4, max: 24, about: 'Dust puffs kicked up per panel.' },
  },
  variants: {
    quickFrame: {
      about: 'A brisk pair of slim bright panels snaps up fast with a cool cyan finish.',
      colors: ['#7ef2ff', '#1b6fa8', '#fff0a8', '#ffffff'],
      params: { panels: 2, panelWidth: 1.5, liftTime: 0.5, stagger: 0.12, turn: 0.36, standoff: 0.28, workerHeight: 1.34, dust: 6 },
    },
    heavyTimber: {
      about: 'Tall warm timber panels rise slowly and settle heavily into a deep dark frame.',
      colors: ['#e0a35c', '#6b3f26', '#ffd98a', '#fff4d6'],
      params: { panels: 3, panelWidth: 1.76, panelHeight: 1.9, lift: 0.62, liftTime: 0.78, stagger: 0.1, turn: 0.16, standoff: 0.5, workerHeight: 1.42, dust: 20 },
    },
    doubleBays: {
      about: 'Three slim green panels fan wide and lift one after another in a fast chain.',
      colors: ['#7dffa8', '#1f8a64', '#e9ffd0', '#ffffff'],
      params: { panels: 3, panelWidth: 1.38, lift: 0.5, liftTime: 0.56, stagger: 0.28, turn: 0.44, standoff: 0.58, workerHeight: 1.36, dust: 16 },
    },
    miniCrew: {
      about: 'A small compact crew hoists two narrow panels close to the ground.',
      scale: 0.72,
      colors: ['#ffb14a', '#b04a2e', '#fff2c2', '#ffffff'],
      params: { panels: 2, panelWidth: 1.42, panelHeight: 1.42, lift: 0.32, liftTime: 0.52, stagger: 0.16, turn: 0.3, standoff: 0.24, workerHeight: 1.3, dust: 5 },
    },
  },
  build(fx) {
    make(fx);
  },
});
