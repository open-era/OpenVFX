import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { MeshSpec } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { doorCasing, roomTunnel } from '../../shapes/liquid-miniature.ts';

const DURATION = 2.4;
/** Share of the play the doorway takes to appear before the room starts to contract. */
const OPEN = 0.12;
/** Share of the play by which everything has closed. */
const SHUT = 0.97;
/** How deep behind the doorway the room recedes, in effect units. */
const ROOM_DEPTH = 1.5;
/** Thickness of the solid doorway frame, along the depth axis, in effect units. */
const FRAME_DEPTH = 0.16;
/** Samples per corner arc and per straight edge of a room layer ring. */
const RING_ARC = 6;
const RING_EDGE = 8;
const RING_SEGMENTS = 4 * RING_ARC + 4 * RING_EDGE;
/** Samples for the room wireframe loop (four corner rails and four connecting edges). */
const RAIL_SEGMENTS = 48;

/** A point on a rounded rectangle boundary, clockwise from the top-right arc, and its outward normal. */
function ringSample(s: number, hw: number, hh: number, radius: number): { x: number; y: number; nx: number; ny: number } {
  const r = Math.max(0, Math.min(radius, hw - 1e-4, hh - 1e-4));
  let t = s * RING_SEGMENTS;
  const near = Math.round(t);
  if (Math.abs(t - near) < 1e-6) t = near;
  const arcs = RING_ARC, edges = RING_EDGE;
  const pieces = [arcs, edges, arcs, edges, arcs, edges, arcs, edges];
  let i = 0;
  while (i < pieces.length - 1 && t >= pieces[i]!) { t -= pieces[i]!; i += 1; }
  const f = Math.min(1, Math.max(0, t / pieces[i]!));
  const arc = (cx: number, cy: number, a0: number, a1: number) => {
    const a = a0 + (a1 - a0) * f;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) };
  };
  const x0 = hw - r, y0 = hh - r;
  switch (i) {
    case 0: return arc(x0, y0, Math.PI / 2, 0);
    case 1: return { x: hw, y: y0 - 2 * y0 * f, nx: 1, ny: 0 };
    case 2: return arc(x0, -y0, 0, -Math.PI / 2);
    case 3: return { x: x0 - 2 * x0 * f, y: -hh, nx: 0, ny: -1 };
    case 4: return arc(-x0, -y0, -Math.PI / 2, -Math.PI);
    case 5: return { x: -hw, y: -y0 + 2 * y0 * f, nx: -1, ny: 0 };
    case 6: return arc(-x0, y0, Math.PI, Math.PI / 2);
    default: return { x: -x0 + 2 * x0 * f, y: hh, nx: 0, ny: 1 };
  }
}

/** The wireframe of the room tunnel: outer rim at the door, four corner rails and the inner window rim. */
function wireLoop(s: number, ox: number, oy: number, wx: number, wy: number, yc: number, back: number): [number, number, number] {
  let t = s * 8;
  const near = Math.round(t);
  if (Math.abs(t - near) < 1e-6) t = near;
  const i = Math.min(7, Math.max(0, Math.floor(t)));
  const f = t - i;
  const O: [number, number, number][] = [[-ox, oy, 0], [ox, oy, 0], [ox, -oy, 0], [-ox, -oy, 0]];
  const W: [number, number, number][] = [[-wx, wy, back], [wx, wy, back], [wx, -wy, back], [-wx, -wy, back]];
  const seg: [[number, number, number], [number, number, number]][] = [
    [O[0]!, W[0]!], [W[0]!, W[1]!], [W[1]!, O[1]!], [O[1]!, O[2]!],
    [O[2]!, W[2]!], [W[2]!, W[3]!], [W[3]!, O[3]!], [O[3]!, O[0]!],
  ];
  const [a, b] = seg[i]!;
  return [a[0] + (b[0] - a[0]) * f, yc + a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Two simple outlines forming the solid band of a rounded rectangular doorway frame (left and right halves). */
function frameHalves(hw: number, hh: number, round: number, band: number, arcs = 5): [number, number][][] {
  const hw2 = Math.max(0.01, hw - band);
  const hh2 = Math.max(0.01, hh - band);
  const r = Math.max(0, Math.min(round, hw - 1e-3, hh - 1e-3));
  const r2 = Math.max(0, r - band);
  const p: [number, number][] = [];
  p.push([0, hh], [-(hw - r), hh]);
  for (let i = 1; i <= arcs; i += 1) {
    const a = Math.PI / 2 + (i / arcs) * (Math.PI / 2);
    p.push([-(hw - r) + r * Math.cos(a), hh - r + r * Math.sin(a)]);
  }
  p.push([-hw, -(hh - r)]);
  for (let i = 1; i <= arcs; i += 1) {
    const a = Math.PI + (i / arcs) * (Math.PI / 2);
    p.push([-(hw - r) + r * Math.cos(a), -(hh - r) + r * Math.sin(a)]);
  }
  p.push([0, -hh], [0, -hh2]);
  if (r2 > 0.0005) {
    p.push([-(hw2 - r2), -hh2]);
    for (let i = 1; i <= arcs; i += 1) {
      const a = -Math.PI / 2 - (i / arcs) * (Math.PI / 2);
      p.push([-(hw2 - r2) + r2 * Math.cos(a), -(hh2 - r2) + r2 * Math.sin(a)]);
    }
    p.push([-hw2, hh2 - r2]);
    for (let i = 1; i <= arcs; i += 1) {
      const a = Math.PI - (i / arcs) * (Math.PI / 2);
      p.push([-(hw2 - r2) + r2 * Math.cos(a), hh2 - r2 + r2 * Math.sin(a)]);
    }
  } else {
    p.push([-hw2, -hh2], [-hw2, hh2]);
  }
  p.push([0, hh2]);
  return [p, p.map(([x, y]) => [-x, y] as [number, number])];
}

export default defineEffect({
  id: 'liquid.miniature-worlds',
  title: 'Doorway shrink pull',
  category: 'liquid',
  objects: ['door'],
  use: 'Shrink a room into a doorway: the doorway keeps its outline while the room behind it is pulled down, like a draining liquid, to a stamp-sized lit window. Place it at the foot of the door.',
  find: {
    en: ['shrink pull', 'doorway shrink', 'miniature room', 'tiny world', 'shrink ray', 'room contracts', 'scale transition'],
    zh: ['缩小', '门洞缩小', '迷你世界', '微缩房间', '缩小射线', '空间收缩'],
  },
  events: ['scene.change', 'level.start', 'level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.7,
  kind: 'vortex',
  params: {
    doorWidth: { default: 2, min: 1.2, max: 3.2, about: 'Width of the doorway in units.' },
    doorHeight: { default: 3.4, min: 2, max: 5, about: 'Height of the doorway in units.' },
    ratio: { default: 0.14, min: 0.05, max: 0.4, about: 'How small the room ends up, as a share of the doorway: 0.05 a speck of a window, 0.4 a small room.' },
    pull: { default: 2.2, min: 1, max: 4, about: 'How the pull builds: 1 contracts at an even pace, 4 lingers and then drags the room in fast.' },
    hold: { default: 0.15, min: 0, max: 0.4, about: 'How long the tiny window stays lit before it closes, as a share of the play: 0 closes at once.' },
    layers: { default: 4, min: 1, max: 6, about: 'How many walls of the room are drawn between the doorway and the window (a whole number).' },
    wobble: { default: 0.5, min: 0, max: 1, about: 'How much the walls ripple while they are pulled, like a thick liquid: 0 for rigid walls.' },
    items: { default: 8, min: 3, max: 20, about: 'How many pieces of furniture slide in to the window.' },
    beads: { default: 14, min: 4, max: 36, about: 'How many drops of liquid are drawn in with the room.' },
    casing: { default: 0.09, min: 0.04, max: 0.18, about: 'Thickness of the doorway frame, as a share of the doorway width.' },
  },
  variants: {
    toybox: { about: 'A bright toy-box room that shrinks to a small window, with plenty of sliding blocks.', colors: ['#ff6b4a', '#2f7bff', '#ffd23f', '#ffffff'], params: { items: 20, ratio: 0.3, wobble: 0.2 } },
    syrup: { about: 'A thick amber syrup pull: heavily rippling walls drawn in slowly, ending in a speck of a window.', colors: ['#ffb43c', '#7a3d00', '#ffe08a', '#fff6d6'], speed: 0.75, params: { wobble: 1, pull: 3.5, ratio: 0.06, beads: 36 } },
    dewdrop: { about: 'A small, quick shrink into a dewdrop window, in cool water colours.', colors: ['#6fd3ff', '#1c5fa8', '#c8f2ff', '#ffffff'], scale: 0.6, speed: 1.4, params: { layers: 2, wobble: 0.8, hold: 0.3 } },
    void: { about: 'A violet void pulling the room in through a tall, thin door with many receding walls.', colors: ['#8a4dff', '#2a0b66', '#ff6bd6', '#f3e8ff'], params: { doorWidth: 1.4, doorHeight: 4.6, layers: 6, casing: 0.14 } },
    unfold: { about: 'The tiny lit window opens outward and the room grows forward toward the viewer to fill the doorway, as a selected room expands.', reverse: true, params: { ratio: 0.07, wobble: 0.25, layers: 5, items: 12 } },
  },
  source: 'miniature-worlds/doorway-shrink-pull',
  build(fx) {
    const { doorWidth, doorHeight, ratio, pull, hold, wobble, items, beads, casing } = fx.p;
    const layers = Math.max(1, Math.min(6, Math.round(fx.p.layers)));
    const half = Math.max(doorWidth, doorHeight) / 2;
    const S = half * 1.4;
    const hw = doorWidth / 2 / S;
    const hh = doorHeight / 2 / S;
    const round = Math.min(0.1, hw * 0.3);
    const k = Math.sqrt(fx.intensity);
    const from = OPEN;
    const to = Math.max(from + 0.25, 0.8 - hold);
    const move = (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** pull : 1 - 0.5 * (2 * (1 - x)) ** pull);
    /** The window's size as a share of the doorway: 1 at first, `ratio` once pulled in, then closing to 0 at the end. */
    const win = (u: number): number => {
      if (u <= from) return 1;
      const shrunk = 1 - (1 - ratio) * move(Math.min(1, (u - from) / (to - from)));
      return u < 0.93 ? shrunk : shrunk * Math.max(0, 1 - (u - 0.93) / (SHUT - 0.93));
    };
    /** How hard the walls are being pulled: the window's speed, scaled to about 1. */
    const agit = (u: number): number => Math.min(1.5, Math.abs(win(u + 0.01) - win(u - 0.01)) * 25);
    const fade = keys([0, 0], [OPEN, 1], [0.97, 1], [1, 0]);
    const body = { hw, hh, round, width: casing * doorWidth / S };
    // Keep the doorway centred on its original play point (no y lift): depth recedes along -z and the
    // draining floor ripples lie horizontally at the foot of the doorway.
    const hx = hw * S;
    const hy = hh * S;
    const rad = round * S;
    const bandW = casing * doorWidth;
    const soft = !((fx.look.solid ?? 0) > 0);
    const smooth = (e0: number, e1: number, x: number): number => {
      const t = clamp01((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    };
    const alive = (u: number): number => (win(u) > 0.004 ? 1 : 0);
    const windowVis = (u: number): number => {
      const s = win(u);
      if (s <= 0.004) return 0;
      return soft ? smooth(0.995, 0.85, s) : (s <= 0.93 ? 1 : 0);
    };
    /** Whether a layer ring of share sj has moved inside the doorway opening. */
    const ringInside = (sj: number): number => smooth(0, 0.05, (1 - sj) * Math.min(hx, hy) - 0.9 * bandW);
    const ringFrac = (j: number): number => (j + 1) / (layers + 1);

    // The room behind the doorway: nested outlines of the doorway receding to the lit window, each a ring in space.
    for (let j = 0; j < layers; j += 1) {
      const pj = ringFrac(j);
      fx.ribbon({
        name: 'room', dur: DURATION, segments: RING_SEGMENTS, width: 0.4 * bandW, taper: () => 1,
        color: 'primary', glow: 0.55,
        alpha: (u: number): number => {
          const s = win(u);
          return s > 0.004 ? fade(u) * ringInside(Math.pow(s, pj)) : 0;
        },
        path: (s: number, u: number): [number, number, number] => {
          const w0 = win(u);
          const sj = Math.pow(Math.max(w0, 0.004), pj);
          const pt = ringSample(s, hx * sj, hy * sj, rad * sj);
          const uvx = pt.x / S;
          const uvy = pt.y / S;
          const wv = wobble * agit(u) * 0.03 * Math.sin(Math.hypot(uvx, uvy) * 16 - u * DURATION * 9 + Math.atan2(uvy, uvx) * 3);
          const inset = wv * sj * S;
          const t = Math.abs(1 - w0) < 1e-4 ? pj : (1 - sj) / (1 - w0);
          return [pt.x - pt.nx * inset, pt.y - pt.ny * inset, -ROOM_DEPTH * t];
        },
      });
    }
    // The four corner rails and the two rims of that room, joining the doorway corners to the window corners.
    fx.ribbon({
      name: 'room', dur: DURATION, segments: RAIL_SEGMENTS, width: 0.32 * bandW, taper: () => 1,
      color: 'primary', glow: 0.55,
      alpha: (u: number): number => fade(u) * alive(u) * clamp01((1 - win(u)) / 0.02),
      path: (s: number, u: number): [number, number, number] => {
        const w0 = win(u);
        return wireLoop(s, hx * 0.97, hy * 0.97, hx * w0, hy * w0, 0, -ROOM_DEPTH);
      },
    });
    // The lit window the room contracts to, on the back wall of the room.
    fx.shape(roomTunnel, {
      name: 'room', dur: DURATION, size: (u: number): number => S * win(u),
      pos: [0, 0, -ROOM_DEPTH], facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.5,
      alpha: (u: number): number => fade(u) * windowVis(u),
      p: { hw, hh, round, s: win, wobble, agit, lit: 0.8 },
    });
    // The doorway itself: a solid frame around the opening, with its detailed front face.
    // In flat themes a fade by alpha ghosts a solid, so the frame stays solid there and the casing thins instead.
    const frameAlpha = (u: number): number => (soft ? fade(u) : 1);
    const halves = frameHalves(hx, hy, rad, bandW);
    for (const outline of halves) {
      const geometry: MeshSpec['geometry'] = { kind: 'extrude', outline, depth: FRAME_DEPTH };
      fx.mesh({
        name: 'door', dur: DURATION, geometry, size: 1, pos: [0, 0, 0],
        color: 'accent', color2: 'secondary', color3: 'core',
        rim: 0.5, emissive: 0.15, variation: 0, fallback: 'none', alpha: frameAlpha,
      });
    }
    fx.shape(doorCasing, {
      name: 'door', dur: DURATION, size: S, pos: [0, 0, FRAME_DEPTH / 2 + 0.006], facing: 'upright',
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0.6, alpha: fade,
      p: { ...body, s: win, wobble, agit, width: (u) => body.width * (u < 0.9 ? 1 : Math.max(0, 1 - (u - 0.9) / 0.07)) },
    });
    // The floor at the doorway's foot draining: rings drawn inward to the window.
    for (let i = 0; i < 3; i += 1) {
      fx.shape(ring, {
        name: 'ripples', facing: 'floor', pos: [0, -doorHeight * 0.45, 0], at: (from + 0.04 + i * 0.09) * DURATION, dur: 0.55 * DURATION,
        size: doorWidth * 0.7, color: 'primary', color2: 'core', alpha: bump(0.3), glow: 0.3,
        p: { radius: ramp(0.7, 0.08, ease.inCubic), width: ramp(0.12, 0.03, ease.out) },
      });
    }
    // Furniture sliding in a row along the floor into the window, and drops of liquid drawn in with the room.
    const rowY = -doorHeight * 0.38;
    fx.sprites({
      name: 'furniture', sprite: 'shard', count: items * fx.intensity, at: from * DURATION, emit: 0.3 * DURATION,
      life: [0.5 * DURATION, 0.62 * DURATION], from: { shape: 'line', from: [-doorWidth * 0.45, rowY], to: [doorWidth * 0.45, rowY] },
      depthOffset: (p) => -ROOM_DEPTH * 0.9 * p.u + (p.r[3] - 0.5) * 0.5 * (1 - p.u),
      dir: 0, spread: 0, speed: 0, size: [0.1 * k, 0.18 * k], sizeOver: keys([0, 1], [0.7, 0.7], [1, 0]),
      pull: { to: [0, 0], over: ramp(0, 1, ease.inOut) }, rot: [-0.4, 0.4], color: ['secondary', 'primary', 'accent'],
    });
    fx.sprites({
      name: 'drops', sprite: 'mote', count: beads * fx.intensity, at: from * DURATION, emit: 0.4 * DURATION,
      life: [0.4 * DURATION, 0.6 * DURATION], from: { shape: 'box', w: doorWidth * 0.8, h: doorHeight * 0.8 },
      depthOffset: (p) => -ROOM_DEPTH * p.u + (p.r[3] - 0.5) * 0.6 * (1 - p.u),
      speed: 0, size: [0.06 * k, 0.13 * k], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
      pull: { to: [0, 0], over: ramp(0, 1, ease.inCubic) }, color: ['core', 'primary', 'accent'], glow: 1, alphaOver: fall(0.6),
    });
    fx.signal('shrunk', DURATION * to);
    fx.sound('sweep', { at: from * DURATION, pitch: 0.6, volume: 0.7 });
    fx.sound('pop', { at: 0.9 * DURATION, pitch: 1.4, volume: 0.5 });
  },
});
