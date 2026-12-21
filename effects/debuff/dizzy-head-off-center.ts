import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { dizzyGear, dizzyHead, dizzyOrbit, dizzySwirl } from '../../shapes/dizzy-head-off-center.ts';

type Knob =
  | 'spin'
  | 'offset'
  | 'headSize'
  | 'radius'
  | 'height'
  | 'tilt'
  | 'gearCount'
  | 'gearSize'
  | 'teeth'
  | 'markCount'
  | 'markSize'
  | 'sparkles';

/** Height of the pivot pin the head rolls around, in effect units. */
const PIVOT_Y = -0.25;
/** Orbit quad half-size over its ring radius, leaving room for the line and glow inside the quad. */
const ROOM = 1.18;
/** Sideways slant of the tilted orbit ring in radians. */
const CANT = 0.1;

/**
 * Dizzy head off center: a cartoon head rolls about a visible off-centre pivot pin while toothed gears
 * and spiral confusion curls circle a tilted orbit above it, with dazed motes drifting off the ring.
 * Shared by the normal and reduced-motion builds: in reduced motion the head holds a tilted off-centre
 * pose and the orbit is still, but every part stays visible and the sounds are kept.
 */
function build(fx: Fx<Knob>): void {
  const { spin, offset, headSize, radius, height, tilt, gearCount, gearSize, teeth, markCount, markSize, sparkles } =
    fx.p as Record<Knob, number>;
  const calm = fx.reduced === true;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const H = height * k;
  const off = offset * k;
  const hs = headSize * k;
  const gs = gearSize * k;
  const ms = markSize * k;
  const turns = calm ? 0 : Math.max(1, Math.round(spin));
  const phaseT = fx.rand.next();
  const phase = phaseT * TAU;
  const cosC = Math.cos(CANT);
  const sinC = Math.sin(CANT);

  // Point on the tilted orbit ellipse, rotated by the sideways cant.
  const orbitPoint = (a: number): Vec2 => {
    const ox = R * Math.cos(a);
    const oy = R * tilt * Math.sin(a);
    return [ox * cosC - oy * sinC, H + ox * sinC + oy * cosC];
  };
  // Near/far scale change around the tilted ring.
  const ringScale = (a: number): number => 1 - 0.12 * Math.sin(a);

  // ---- 1. Tilted orbit trace above the head; its glint runs round in step with the orbiting pieces ----
  fx.shape(dizzyOrbit, {
    name: 'orbit',
    pos: [0, H],
    size: R * ROOM,
    rot: CANT,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.65 : 0.12,
    p: {
      rx: 1 / ROOM,
      tilt,
      width: (soft ? 0.034 : 0.045) * Math.min(1.25, Math.sqrt(chunk)),
      turns: calm ? 0 : 1,
      phase: phaseT,
      strength: 0.9,
    },
    close: { size: keys([0, 1], [0.22, 1.2], [0.46, 0]), alpha: keys([0, 1], [0.44, 1], [0.48, 0]) },
  });

  // ---- 2. The cartoon head rolling about the off-centre pivot pin ----
  const headStart = calm ? -0.52 : fx.rand.range(-0.4, 0.4);
  const headAngle = (u: number): number => headStart + TAU * turns * u;
  const headPos = (u: number): Vec2 => {
    const a = headAngle(u);
    return [-off * Math.sin(a), PIVOT_Y + off * Math.cos(a)];
  };
  const gulp: Curve = calm ? 0.6 : (u: number) => 0.55 + 0.45 * Math.sin(TAU * 2 * u);
  fx.shape(dizzyHead, {
    name: 'head',
    pos: headPos,
    rot: headAngle,
    size: hs,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.2 : 0.05,
    p: { gulp },
    close: { size: keys([0, 1], [0.1, 1.04], [0.5, 0.55], [0.64, 0]) },
  });

  // ---- 3. Pivot pin drawn on top of the head, so the off-centre axis of rotation reads clearly ----
  fx.shape(disc, {
    name: 'head',
    pos: [0, PIVOT_Y],
    size: 0.18 * k,
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.35 : 0.05,
    p: { radius: 0.72, hole: -0.1 },
    close: { size: keys([0, 1], [0.1, 1.04], [0.5, 0.45], [0.62, 0]) },
  });

  // ---- 4. Toothed gears orbiting above the head ----
  const g = Math.max(2, Math.round(gearCount));
  const gearStep = TAU / g;
  for (let i = 0; i < g; i += 1) {
    const a0 = phase + i * gearStep;
    const dir = i % 2 === 0 ? 1 : -1;
    const clock = fx.rand.angle();
    const angleAt = (u: number): number => a0 + TAU * (calm ? 0 : u);
    const rot: Curve = calm ? 0.2 * dir : (u: number) => 0.2 * dir + 0.14 * Math.sin(TAU * u + i);
    const turn: Curve = calm ? 0.35 * dir : (u: number) => clock + dir * TAU * 2 * u;
    fx.shape(dizzyGear, {
      name: 'gears',
      pos: u => orbitPoint(angleAt(u)),
      size: u => gs * ringScale(angleAt(u)),
      rot,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.22 : 0.05,
      p: { teeth: Math.round(teeth), turn },
      close: { size: keys([0, 1], [0.12, 1.04], [0.46, 0.42], [0.63, 0]) },
    });
  }

  // ---- 5. Spiral confusion curls orbiting between the gears ----
  const m = Math.max(2, Math.round(markCount));
  const markStep = TAU / m;
  for (let j = 0; j < m; j += 1) {
    const a0 = phase + (j + 0.5) * markStep;
    const dir = j % 2 === 0 ? -1 : 1;
    const clock = fx.rand.angle();
    const angleAt = (u: number): number => a0 + TAU * (calm ? 0 : u);
    const turn: Curve = calm ? 0.25 * dir : (u: number) => clock + dir * TAU * u;
    fx.shape(dizzySwirl, {
      name: 'swirls',
      pos: u => orbitPoint(angleAt(u)),
      size: u => ms * ringScale(angleAt(u)),
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.55 : 0.12,
      p: { turn },
      close: { size: keys([0, 1], [0.1, 1.04], [0.46, 0.4], [0.63, 0]) },
    });
  }

  // ---- 6. Dazed motes drifting off the ring (real gravity and wind reach them) ----
  if (sparkles > 0) {
    fx.sprites({
      name: 'sparkles',
      sprite: 'mote',
      rate: sparkles * fx.intensity,
      life: [0.4, 0.5],
      from: { shape: 'box', w: R * 1.8, h: R * tilt * 1.7, at: [0, H] },
      speed: [0.2, 0.6],
      gravity: 1.2,
      drag: 1.8,
      wobble: { amp: 0.05, freq: 2.2 },
      size: [0.06 * k, 0.105 * k],
      sizeOver: keys([0, 0.2], [0.2, 1], [0.72, 0.85], [1, 0]),
      alphaOver: soft ? keys([0, 0], [0.12, 0.9], [0.72, 0.8], [1, 0]) : 1,
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.9 : 0.2,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  fx.sound('sparkle', { at: 0, volume: 0.42, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 1.3 });
}

export default defineEffect({
  id: 'debuff.dizzy-head-off-center',
  title: 'Dizzy head off center',
  category: 'debuff',
  use: 'Play on a dazed character’s head: the head rolls about an off-centre pivot pin while gears and confusion curls circle above it.',
  find: {
    en: [
      'dizzy head rotating off center',
      'off-centre rotating head',
      'gears and confusion curls overhead',
      'eccentric dizzy head wobble',
      'confused head spin',
    ],
    zh: ['头晕旋转偏心头', '眩晕头顶齿轮', '头晕转圈', '困惑螺旋齿轮'],
  },
  events: ['debuff.confuse', 'debuff.stun'],
  timing: 'sustained',
  duration: 2,
  release: 0.45,
  extent: 1.6,
  extentMax: 2.5,
  center: [0, 0.35],
  kind: 'orbit',
  objects: ['head'],
  params: {
    spin: { default: 2, min: 1, max: 4, about: 'Whole turns the head makes about its offset pivot each period; rounded so the loop closes.' },
    offset: { default: 0.32, min: 0.16, max: 0.38, about: 'How far the head centre sits from the pivot pin, in units.' },
    headSize: { default: 0.6, min: 0.48, max: 0.72, about: 'Half-size of the cartoon head in units; bigger fills more of the daze.' },
    radius: { default: 0.8, min: 0.55, max: 1.05, about: 'Horizontal radius of the tilted orbit ring above the head.' },
    height: { default: 1.15, min: 0.95, max: 1.7, about: 'Height of the orbit ring centre above the pivot, in units.' },
    tilt: { default: 0.36, min: 0.18, max: 0.6, about: 'Perspective squash of the orbit: 0.18 is nearly edge-on, 0.6 is seen from higher.' },
    gearCount: { default: 3, min: 2, max: 5, about: 'Number of toothed gears circling the ring; rounded to a whole number.' },
    gearSize: { default: 0.48, min: 0.36, max: 0.64, about: 'Half-size of each gear on the ring, in units.' },
    teeth: { default: 8, min: 6, max: 10, about: 'Teeth cut around each gear rim; rounded to a whole number.' },
    markCount: { default: 3, min: 2, max: 5, about: 'Number of spiral confusion curls circling with the gears; rounded to a whole number.' },
    markSize: { default: 0.42, min: 0.28, max: 0.48, about: 'Half-size of each confusion curl in units.' },
    sparkles: { default: 8, min: 0, max: 18, about: 'Dazed motes drifting off the ring per second; 0 for none.' },
  },
  variants: {
    migraine: {
      about: 'A fast, wide-swinging daze with extra gears and curls for a heavy stun.',
      colors: ['#ff3d6e', '#7a1746', '#ffd23f', '#fff4d6'],
      speed: 1.35,
      params: { spin: 4, offset: 0.36, markCount: 5, gearCount: 4, sparkles: 16, tilt: 0.5 },
    },
    clockwork: {
      about: 'A slower watchmaker ring of many gears and few curls, in warm brass tones.',
      colors: ['#ffb74d', '#8a4b2a', '#7cf2e0', '#fff6cf'],
      speed: 0.8,
      params: { gearCount: 5, markCount: 2, gearSize: 0.4, teeth: 10, spin: 1, offset: 0.2, sparkles: 3 },
    },
    bareHead: {
      about: 'Only the orbiting gears and curls above the head, for a game that draws its own head underneath.',
      objects: false,
      colors: ['#6e7bff', '#2c2f86', '#38f2ff', '#eefaff'],
      params: { height: 1.3, radius: 0.92, tilt: 0.5, spin: 2, sparkles: 10 },
    },
    miniDaze: {
      about: 'A small, slow wobble with one gear pair for a brief light daze.',
      scale: 0.72,
      speed: 0.7,
      colors: ['#ff9ad5', '#7d3a9e', '#ffef7a', '#fff8f2'],
      params: { headSize: 0.52, offset: 0.2, spin: 1, gearCount: 2, markCount: 2, sparkles: 4, radius: 0.68, height: 1.0 },
    },
  },
  build,
  reduced: build,
});
