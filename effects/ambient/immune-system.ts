import { bump, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { immuneInvader, immuneSentinel, immuneTissue } from '../../shapes/ambient-immune-system.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'patrol' | 'probes' | 'probeLength' | 'sensitivity' | 'crowd' | 'cellSize' | 'germs';

/** One patrol lap. 4 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), so stepped themes loop exactly. */
const PERIOD = 4;
// Seconds the ending takes after stop(): the cell and the tissue draw in and vanish.
const RELEASE = 1;
// Share of the lap at which the sentinel meets the foreign shape: it slows to a crawl there.
const MEET = 0.45;

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The channel the sentinel drifts in wanders up and down along x. */
const channel = (x: number, bend: number): number => bend * Math.sin(0.9 * x + 1.3);
/** The shrink every standing part ends with, reaching zero cleanly before the release finishes. */
const shrink = (e: number): number => 1 - ease.in(clamp(e / 0.82));

/** Both versions share one builder; `calm` is the reduced-motion one: the tissue keeps still and nothing drifts in. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const A = fx.p.patrol;
  const R = fx.p.cellSize;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const bend = 0.25;
  // The tissue's window, in units: wide enough for the patrol and its arms, as tall as the channel and a few cells.
  const gap = R * 1.3 + 0.25;
  const HW = A + 1.6 * R + 0.6;
  const HH = gap + 0.9;
  // How far the sentinel runs along its lap at lap share u: steady, but nearly stopped as it meets the foreign shape.
  const k = 0.85;
  const phase = (u: number): number => u - (k / (2 * Math.PI)) * (Math.sin(2 * Math.PI * (u - MEET)) + Math.sin(2 * Math.PI * MEET));
  const at = (u: number): Vec2 => {
    const f = phase(u);
    const x = A * Math.cos(2 * Math.PI * f);
    return [x, channel(x, bend) + 0.12 * Math.sin(4 * Math.PI * f)];
  };
  const meet = at(MEET);
  // The foreign shape drifts at the channel's edge, a little ahead of where the sentinel crawls to.
  const side = meet[1] >= 0 ? -1 : 1;
  const invader: Vec2 = [meet[0], meet[1] + side * R * 1.35];
  const sentinelPos = (u: number): Vec2 => {
    if (!calm) return at(u);
    const x = meet[0] + 0.18 * A * (1 + Math.cos(2 * Math.PI * (u - MEET))) * 0.5;
    return [x, channel(x, bend)];
  };
  const aim = (u: number): number => {
    const p = sentinelPos(u);
    return Math.atan2(invader[1] - p[1], invader[0] - p[0]);
  };
  // 0 before the meeting, 1 as it touches, fading over the crawl away.
  const lock = keys([0, 0], [MEET - 0.2, 0], [MEET - 0.04, 1], [MEET + 0.12, 1], [MEET + 0.3, 0]);
  // The outline tightens at the touch and relaxes slowly: scaled by the sensitivity.
  const sense = clamp(fx.p.sensitivity);
  const tight = (u: number): number => sense * keys([0, 0], [MEET - 0.06, 0], [MEET, 1], [MEET + 0.18, 0.75], [MEET + 0.38, 0])(u);
  // Quad grows with probeLength so arms never clip against the quad edge at max reach.
  const S = R * (1.2 + 1.45 * fx.p.probeLength);
  const body = R / S;
  const reach = (1.25 * R * fx.p.probeLength) / S;
  const armWidth = (0.095 * R * Math.sqrt(chunk)) / S;
  const closing = { size: shrink };
  // The tissue stands back in space behind the channel; the sentinel's probing arms sit behind its body, and
  // the invader and alert ring stand upright at their own depths, so the scene has thickness while the 2D
  // projection stays the same drawing.
  const tissueTilt = 0.38;
  const zTissue = -0.42;
  const zArms = -0.2 * R;
  const zInvader = -0.08 * R;
  const zGlow = -0.62 * R;
  const zAlert = -0.1 * R;
  const depthPos = (z: number) => (u: number): Vec3 => {
    const q = sentinelPos(u);
    return [q[0], q[1], z];
  };

  // The crowd of tissue cells either side of the channel, leaning back in depth.
  fx.shape(immuneTissue, {
    name: 'tissue', size: [HW, HH], pos: [0, 0, zTissue], facing: [0, Math.sin(tissueTilt), Math.cos(tissueTilt)],
    color: 'secondary', color2: 'accent', glow: 0.2,
    p: { hw: HW, hh: HH, cells: fx.p.crowd, gap, bend, width: chunk, drift: calm ? 0 : 1 }, close: closing,
  });

  // The foreign shape vanishes early on stop so it never floats outside the shrinking channel.
  const closeEarly = { size: (e: number): number => 1 - ease.in(clamp(e / 0.55)) };
  fx.shape(immuneInvader, {
    name: 'invader', pos: [invader[0], invader[1], zInvader], facing: [0.22, 0, 0.976], size: R * 0.8, color: 'accent', color2: 'core', glow: 0.7,
    p: { radius: 0.8, spikes: 6, sharp: 2.2, width: 1 }, close: closeEarly,
  });

  // A soft pool of light under the sentinel, for soft-light themes.
  if (soft) {
    fx.shape(glow, {
      name: 'sentinel', pos: depthPos(zGlow), facing: 'upright', size: R * 1.9, color: 'core', color2: 'primary', glow: 1,
      alpha: (u) => 0.3 + 0.2 * tight(u), p: { power: 1.6 }, close: closing,
    });
  }

  // The sentinel: raised arms behind, body and nucleus in front, both standing upright in space.
  const sentinelP = {
    body, reach, arms: fx.p.probes, aim, lock: (u: number) => lock(u) * Math.min(1, 0.3 + sense), tight,
    turn: (u: number) => (calm ? 0.12 : 0.4) * Math.sin(2 * Math.PI * u), width: armWidth, drift: calm ? 0.2 : 1,
  };
  fx.shape(immuneSentinel, {
    name: 'sentinel', pos: depthPos(zArms), facing: [-0.1, 0, 0.995], size: S, color: 'primary', color2: 'primary', color3: 'secondary', glow: 0.5,
    p: { ...sentinelP, part: 1 }, close: closing,
  });
  fx.shape(immuneSentinel, {
    name: 'sentinel', pos: depthPos(0), facing: [0.16, 0, 0.987], size: S, color: 'core', color2: 'primary', color3: 'secondary', glow: 0.5,
    p: { ...sentinelP, part: 2 }, close: closing,
  });

  // Foreign specks drifting through the channel, fanned out through its depth.
  fx.sprites({
    name: 'germs', sprite: 'shard', rate: fx.p.germs * n * (calm ? 0 : 1), life: [1, PERIOD / 2],
    from: { shape: 'box', w: A + R, h: gap * 0.9, at: [0, 0] }, speed: [0.1, 0.4], drag: 0.4,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.8 * R,
    size: [0.09, 0.16], sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 1], [1, 0]), rot: [0, 6.28], spin: [-1, 1], color: 'accent', glow: 0.6,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  // The flinch where it touches: a ring that spreads and thins away. Flat themes get the solid ring, which thins out.
  const pulse = (u: number): number => clamp((u - (MEET - 0.03)) / 0.3);
  const ringSize = (u: number): number => (pulse(u) > 0 && pulse(u) < 1 ? R * (1.6 + 1.2 * sense) * ROOM : 0);
  if (soft) {
    fx.shape(ring, {
      name: 'alert', pos: [meet[0], meet[1], zAlert], facing: 'upright', size: ringSize, color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => sense * bump(0.15)(pulse(u)) * (calm ? 0.6 : 1),
      p: { radius: (u) => (0.3 + 0.65 * ease.outCubic(pulse(u))) / ROOM, width: (u) => 0.14 * (1 - pulse(u)) / ROOM + 0.02, bloom: 0.85 }, close: closing,
    });
  } else {
    fx.shape(solidRing, {
      name: 'alert', pos: [meet[0], meet[1], zAlert], facing: 'upright', size: ringSize, color: 'accent', color2: 'core', glow: 0,
      p: { radius: (u) => 0.3 + 0.65 * ease.outCubic(pulse(u)), width: (u) => 0.09 * chunk * sense * (1 - pulse(u)) }, close: closing,
    });
  }

  fx.light({ name: 'light', pos: [0, 0], color: 'primary', intensity: (u) => 0.4 + 0.4 * tight(u), radius: 2.2 + R });
  fx.sound('rise', { loop: true, volume: 0.25 });
  fx.sound('sparkle', { when: 'stop', volume: 0.4 });
}

// Rings that spread past the cell get a quad this much bigger, with their radius and width scaled down to match.
const ROOM = 1.25;

export default defineEffect({
  id: 'ambient.immune-system',
  title: 'Roaming sentinel',
  category: 'ambient',
  kind: 'figure',
  objects: ['tissue'],
  use: 'A watchful white cell patrols the gap between crowded tissue cells and flinches when it meets something foreign: for a body, infection or biology scene. Play it centred on the channel and stop it when the scene moves on.',
  find: {
    en: [
      'immune system', 'white blood cell', 'macrophage', 'sentinel cell', 'patrol', 'infection', 'pathogen', 'antibody',
      'tissue', 'body at work', 'cell patrol',
    ],
    zh: ['免疫系统', '白细胞', '巨噬细胞', '病原体', '感染', '细胞巡逻'],
  },
  events: ['buff.regen', 'debuff.poison'],
  source: 'immune-system/roaming-sentinel',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.1,
  extentMax: 7.2,
  params: {
    patrol: { default: 1.2, min: 0.5, max: 2.5, about: 'How far the sentinel roams along the channel each lap, in units: how fast it drifts.' },
    probes: { default: 5, min: 2, max: 8, about: 'How many thin probing arms it has. Rounded to a whole number.' },
    probeLength: { default: 1, min: 0.5, max: 1.6, about: 'How far its arms reach, as a share of the usual length.' },
    sensitivity: { default: 0.8, min: 0.2, max: 1, about: 'How strongly it flinches at the foreign shape: its outline tightens, its arms reach and a ring spreads.' },
    crowd: { default: 2.6, min: 1.6, max: 4.5, about: 'How many tissue cells fit in a unit: few is big loose cells, many is a packed fine tissue.' },
    cellSize: { default: 0.7, min: 0.45, max: 1.2, about: 'Radius of the sentinel cell, in units; the channel and the foreign shape follow.' },
    germs: { default: 8, min: 0, max: 24, about: 'Foreign specks drifting through the channel each second; 0 for none.' },
  },
  variants: {
    inflamed: {
      about: 'An infected tissue: a red, angry channel with a fast sentinel and many foreign specks.',
      colors: ['#ff5a4d', '#7a1b2a', '#ff9d3d', '#fff0e6'], params: { patrol: 1.8, germs: 22, sensitivity: 1 },
    },
    scout: {
      about: 'A small scout cell with eight long probing arms, feeling its way through fine, packed tissue.',
      params: { cellSize: 0.5, probes: 8, probeLength: 1.5, crowd: 4 },
    },
    quiet: {
      about: 'A healthy resting tissue: a slow sentinel, loose big cells and no foreign specks at all.',
      colors: ['#6fb7d8', '#35577a', '#a8e3a0', '#f5fbff'], params: { patrol: 0.6, germs: 0, crowd: 1.8 }, parts: { alert: { off: true } },
    },
    hunter: {
      about: 'A big, restless hunter: a wide patrol, a broad body and a strong flinch at every touch.',
      params: { cellSize: 1.05, patrol: 2.2, sensitivity: 1, probeLength: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
