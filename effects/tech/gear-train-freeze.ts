import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { frostBloom, gearFace, machinePanel } from '../../shapes/gear-train-freeze.ts';

type Param = 'size' | 'teeth' | 'turns' | 'slowToStop' | 'drain' | 'drainSpan' | 'frost' | 'motes' | 'hub';

type Gear = { n: number; x: number; y: number; outer: number; root: number; phase: number; ratio: number; body: Role };

const D = 3.0;
const TAU = Math.PI * 2;
// One tooth module shared by every wheel, so the three wheels mesh at the right ratio.
const MODULE = 0.112;
const TIP = 0.13;
const FLANK = 0.17;
const TIP_MARGIN = 0.92;
const ROOT_MARGIN = 1.05;
const OUTLINE_POINTS: readonly Vec2[] = [[-1, 0], [1, 0], [0.93, 0.18], [-0.93, 0.18]];

/** Simple polygon of one toothed wheel, outer tip radius 1, root radius `root`. */
function gearOutline(teeth: number, root: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < teeth; i += 1) {
    const offs = [-(TIP + FLANK), -TIP, TIP, TIP + FLANK];
    const radii = [root, 1, 1, root];
    for (let j = 0; j < 4; j += 1) {
      const a = ((i + (offs[j] ?? 0)) / teeth) * TAU;
      pts.push([Math.cos(a) * (radii[j] ?? 1), Math.sin(a) * (radii[j] ?? 1)]);
    }
  }
  return pts;
}

/** Rounded rectangle from y0 to y1, x in [-hx, hx]. */
function roundedRect(hx: number, y0: number, y1: number, r: number, steps = 4): Vec2[] {
  const pts: Vec2[] = [];
  const corners: readonly [number, number, number][] = [
    [hx - r, y0 + r, -Math.PI / 2],
    [hx - r, y1 - r, 0],
    [-hx + r, y1 - r, Math.PI / 2],
    [-hx + r, y0 + r, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Shared builder for normal and reduced-motion (`calm`) plays: calm turns fewer times and settles softly. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { size, teeth, turns, slowToStop, drain, drainSpan, frost, motes, hub } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const S = Math.max(0.35, size * k);

  // Three meshing wheels: a main wheel, a small pinion and a medium idler, laid out from their tooth counts.
  const nA = Math.max(6, Math.round(teeth));
  const nB = Math.max(5, Math.round(nA * 0.58));
  const nC = Math.max(6, Math.round(nA * 0.75));
  const pitchA = MODULE * nA * 0.5;
  const pitchB = MODULE * nB * 0.5;
  const pitchC = MODULE * nC * 0.5;
  const outA = pitchA + MODULE * TIP_MARGIN;
  const outB = pitchB + MODULE * TIP_MARGIN;
  const outC = pitchC + MODULE * TIP_MARGIN;
  const phi1 = 0.35;
  const ax = -0.38;
  const ay = 1.20;
  const bx = ax + (pitchA + pitchB) * Math.cos(phi1);
  const by = ay + (pitchA + pitchB) * Math.sin(phi1);
  const phaseA = phi1;
  const phaseB = phi1 + Math.PI - Math.PI / nB;
  const phi2 = phaseB + Math.PI / nB + (3 * TAU) / nB;
  const cx = bx + (pitchB + pitchC) * Math.cos(phi2);
  const cy = by + (pitchB + pitchC) * Math.sin(phi2);
  const shift = -((ax - outA) + (cx + outC)) * 0.5;
  const phaseC = phi2 + Math.PI;
  const gears: Gear[] = [
    { n: nA, x: ax + shift, y: ay, outer: outA, root: (pitchA - MODULE * ROOT_MARGIN) / outA, phase: phaseA, ratio: 1, body: 'primary' },
    { n: nB, x: bx + shift, y: by, outer: outB, root: (pitchB - MODULE * ROOT_MARGIN) / outB, phase: phaseB, ratio: -nA / nB, body: 'secondary' },
    { n: nC, x: cx + shift, y: cy, outer: outC, root: (pitchC - MODULE * ROOT_MARGIN) / outC, phase: phaseC, ratio: nA / nC, body: 'accent' },
  ];

  // The train winds down to a stop at `slowToStop`, then gives a tiny seized recoil.
  const stopU = clamp01(slowToStop);
  const spinProgress = (u: number): number => {
    const x = stopU > 1e-4 ? clamp01(u / stopU) : 1;
    let s = 1 - (1 - x) ** 3;
    if (u > stopU) {
      const d = u - stopU;
      s -= 0.012 * Math.sin(d * 34) * Math.exp(-d * 15) * (calm ? 0.3 : 1);
    }
    return s;
  };
  const turnCount = turns * (calm ? 0.35 : 1) * (fx.rand.next() > 0.5 ? 1 : 1);
  const startJitter = fx.rand.range(-0.03, 0.03);
  const angleOf = (g: Gear, u: number): number => g.phase + (g.phase === phaseA ? startJitter : 0) + g.ratio * turnCount * TAU * spinProgress(u);

  const endAt = (u: number): number => 1 - ease.smooth(clamp01((u - 0.84) / 0.13));
  const drainAt = (u: number): number => clamp01(drain) * ease.smooth(clamp01((u - 0.10) / Math.max(0.06, drainSpan)));
  const frostAt = (u: number): number => ease.smooth(clamp01((u - 0.30) / 0.54));
  const crustErode = (u: number): number => clamp01(1 - 1.04 * clamp01(frost) * frostAt(u) + (1 - endAt(u)));
  const plinthErode = (u: number): number => clamp01(1 - 1.15 * clamp01(frost) * ease.smooth(clamp01((u - 0.16) / 0.46)) + (1 - endAt(u)));
  const baseErode = (u: number): number => clamp01(1.25 * (1 - endAt(u)));

  // 1. Floor frost spreading out from under the machine.
  const floorW = 2.15 * S;
  const floorD = 1.1 * S;
  fx.shape(frostBloom, {
    name: 'frost', dur: D, space: 'ground', pos: [0, 0.012 * S],
    size: [u => floorW * endAt(u), u => floorD * endAt(u)],
    color: 'core', color2: 'accent', color3: 'secondary', glow: 0.3, alpha: 0.94,
    p: { spread: u => 0.06 + 0.94 * ease.outCubic(clamp01(u / 0.72)) },
  });

  // 2. The machine frame: a sloped plinth and a rounded housing plate, solid in space, with a painted face card
  //    on the housing front so the housing colour drains to grey as frost creeps up it.
  const plinthGeo = { kind: 'extrude' as const, outline: OUTLINE_POINTS, depth: 0.34, bevel: 0.015 };
  fx.mesh({
    name: 'frame', geometry: plinthGeo, pos: [0, 0, 0], size: 1.62 * S,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.3, emissive: 0.12,
    erode: baseErode, fallback: 'none',
  });
  const panelH = 1.96 * S;
  const panelBase = 0.292 * S;
  const panelAway = 0.18 * S;
  const panelGeo = { kind: 'extrude' as const, outline: roundedRect(0.694, 0, 1, 0.085), depth: 0.08, bevel: 0.012 };
  fx.mesh({
    name: 'frame', geometry: panelGeo, pos: [0, panelAway, panelBase], size: panelH,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.26, emissive: 0.1,
    erode: baseErode, fallback: 'none',
  });
  fx.shape(machinePanel, {
    name: 'frame', dur: D, facing: [0, 0, 1],
    pos: [0, panelBase + panelH * 0.5, -(panelAway - 0.04 * panelH)],
    size: [u => 1.496 * S * endAt(u), u => 1.078 * S * endAt(u)],
    color: 'core', color2: 'secondary', color3: 'accent', glow: 0.14,
    p: {
      hw: u => 1.36 * S * endAt(u), hh: u => 0.98 * S * endAt(u), rad: u => 0.16 * S * endAt(u),
      inset: u => 0.13 * S * endAt(u), line: u => 0.05 * S * endAt(u),
      drain: drainAt, frost: frostAt,
    },
  });
  fx.mesh({
    name: 'frame', geometry: plinthGeo, pos: [0, 0, 0], size: 1.62 * S * 1.03,
    color: 'core', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.08,
    erode: plinthErode, fallback: 'none',
  });

  // 3. The gear train: solid toothed wheels with painted faces that lose their colour and gather frost,
  //    turning in their own plane and slowing to a halt.
  for (const g of gears) {
    const R = g.outer * S;
    const geo = { kind: 'extrude' as const, outline: gearOutline(g.n, g.root), depth: 0.22 };
    const gx = g.x * S;
    const gy = g.y * S;
    fx.mesh({
      name: 'gears', geometry: geo, pos: [gx, 0, gy], size: R * 1.035,
      color: 'core', color2: 'secondary', color3: 'core', rim: 0.68, emissive: 0.08,
      tilt: u => angleOf(g, u), erode: crustErode, fallback: 'none',
    });
    fx.mesh({
      name: 'gears', geometry: geo, pos: [gx, 0, gy], size: R,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0.12,
      tilt: u => angleOf(g, u), erode: baseErode, fallback: 'none',
    });
    fx.shape(gearFace, {
      name: 'gears', dur: D, facing: [0, 0, 1], pos: [gx, gy, 0.11 * R],
      size: u => R * 1.12 * endAt(u),
      color: 'core', color2: g.body, color3: g.body === 'accent' ? 'primary' : 'accent', glow: 0.26,
      p: { outer: u => R * endAt(u), teeth: g.n, root: g.root, tip: TIP, flank: FLANK, angle: u => angleOf(g, u), hub, drain: drainAt, frost: frostAt },
    });
  }

  // 4. Colour and frost flakes thrown off the machine: they start in the bright roles and grey out as they fall.
  if (motes > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote', count: motes * fx.intensity, at: 0.08 * D, emit: 0.64 * D,
      life: [0.5, 0.95],
      from: { shape: 'box', at: [0, 1.15 * S], w: 2.5 * S, h: 1.6 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 1.15 * S, 0], r: 1.15 * S }, tilt: 0.2, dragZ: 1 },
      dir: Math.PI / 2, spread: 2.6, speed: [0.25 * S, 1.35 * S], gravity: 2.3, drag: 0.8,
      size: [0.065 * S, 0.14 * S], sizeOver: keys([0, 0.25], [0.14, 1], [0.7, 0.7], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.72], [1, 0]),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.85,
      each: (p) => {
        const g = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
        const kk = clamp01(p.u * 1.15 - 0.05);
        p.rgb[0] += (g - p.rgb[0]) * kk;
        p.rgb[1] += (g - p.rgb[1]) * kk;
        p.rgb[2] += (g - p.rgb[2]) * kk;
      },
    });
  }

  fx.sound('hum', { at: 0.02, pitch: 0.82, volume: 0.42 });
  fx.sound('hiss', { at: D * 0.18, pitch: 1.25, volume: 0.3 });
  fx.sound('tick', { at: D * stopU, pitch: 0.78, volume: 0.5 });
  fx.sound('click', { at: D * (stopU + 0.03), pitch: 0.7, volume: 0.42 });
  fx.feel({ at: D * stopU, shake: 0.07 });
}

export default defineEffect({
  id: 'tech.gear-train-freeze',
  title: 'Gear train freezing and losing colour',
  category: 'tech',
  use: 'Play on a machine, clockwork or engine as its gears wind down and freeze and the colour drains out of it.',
  find: {
    en: ['machinery freezing and losing color', 'machine freezing and losing colour', 'gears stopping as colours fade', 'clockwork freezing grey', 'engine seizing and draining colour'],
    zh: ['机械冻结褪色', '齿轮停转失色', '机器结冰失去颜色', '传动装置凝固变灰'],
  },
  events: ['game.over'],
  timing: 'once',
  duration: D,
  extent: 2.15,
  extentMax: 3.2,
  center: [0, 1.12],
  kind: 'orbit',
  objects: ['frame', 'gears'],
  params: {
    size: { default: 1, min: 0.75, max: 1.25, about: 'Scale of the whole machine.' },
    teeth: { default: 12, min: 8, max: 16, about: 'Teeth on the main wheel; rounded to a whole number.' },
    turns: { default: 1.75, min: 0.75, max: 3, about: 'Turns of the main wheel before it stops.' },
    slowToStop: { default: 0.52, min: 0.34, max: 0.72, about: 'Share of the play by which the wheels have come to rest.' },
    drain: { default: 1, min: 0.3, max: 1, about: 'How far the paint drains toward grey.' },
    drainSpan: { default: 0.55, min: 0.32, max: 0.75, about: 'Share of the play over which the colour drains.' },
    frost: { default: 0.9, min: 0.25, max: 1, about: 'How much frost creeps over the machine.' },
    motes: { default: 26, min: 0, max: 36, about: 'Colour motes flaking off the machine, 0 for none.' },
    hub: { default: 0.24, min: 0.14, max: 0.26, about: 'Radius of each wheel hub as a share of the wheel.' },
  },
  variants: {
    seizeUp: {
      about: 'The wheels judder to a sudden stop and frost swallows them almost at once.',
      params: { turns: 1.2, slowToStop: 0.36, drainSpan: 0.34, frost: 1, drain: 0.95, motes: 26 },
      speed: 1.15,
    },
    slowWinter: {
      about: 'A long slow wind-down with heavy frost and only a few flakes drifting off.',
      params: { turns: 2.6, slowToStop: 0.68, drainSpan: 0.68, frost: 0.95, motes: 12 },
      speed: 0.85,
    },
    ashGrey: {
      about: 'The train keeps most of its speed while the paint drains to bare ash grey with little frost.',
      params: { drain: 1, drainSpan: 0.42, frost: 0.25, motes: 24, slowToStop: 0.62, turns: 2.2 },
    },
    gilded: {
      about: 'Warm gilded wheels wind down and lose their gold to cold grey as the frost takes them.',
      colors: ['#ffb347', '#c2571f', '#ffe08a', '#fff4d6'],
      params: { turns: 2, frost: 0.85, motes: 22, teeth: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
