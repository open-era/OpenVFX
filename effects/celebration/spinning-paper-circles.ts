import { defineEffect, ease, fade, TAU, type Fx, type Role } from '../../core/index.ts';
import { paperRound } from '../../shapes/celebration-spinning-paper-circles.ts';
import { paperPair } from '../../shapes/celebration-spinning-paper-circles-depth.ts';

type Knob = 'count' | 'radius' | 'spread' | 'drop' | 'sway' | 'turns' | 'tilt' | 'curl' | 'opening';
const cuts = [
  ['smallDots', 'secondary', 'accent', 0.76],
  ['rounds', 'primary', 'secondary', 1],
  ['largeDots', 'accent', 'primary', 1.22],
] as const;

// Depth design: the strip releases the cutouts across a floor-level shower volume (x and depth z), they
// flutter forward and back along z as they tumble, and a mild perspective projects that depth onto the
// flat view (near discs a little larger, far ones smaller, rear ones drawn first). Fine punched paper
// dust is emitted from the same volume with from3d so the shower also fills the scene in three.js.
const DEPTH_BAND = 0.4;
/** Share of the release half-width used as half-depth of the strip. */
const DEPTH_STEP = 0.7548776662;
/** Incommensurate lane step so depth and across spread evenly without lining up. */
const DEPTH_PERSPECTIVE = 0.085;
/** Perspective gain per unit of depth. */
const DUST_PER_DISC = 2.6;

interface Cutout {
  name: (typeof cuts)[number][0];
  color: Role;
  color2: Role;
  at: number;
  dur: number;
  x: number;
  y: number;
  z: number;
  size: number;
  angle: number;
  phase: number;
  spin: number;
  drift: number;
  flutter: number;
  fall: number;
  hand: number;
  driftZ: number;
  phaseZ: number;
}

function build(fx: Fx<Knob>) {
  const { count, radius, spread, drop, sway, turns, tilt, curl, opening } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const n = Math.round(count * (calm ? 0.7 : 1));
  const scale = Math.cbrt(fx.intensity);
  const offset = fx.rand.range(0, 1);
  const depthOffset = fx.rand.range(0, 1);
  const travel = calm ? 0.32 : 1;
  const { gravity, wind, lift, floor } = fx.look;
  const depthBand = spread * DEPTH_BAND;
  const cutsOut: Cutout[] = [];
  for (let i = 0; i < n; i++) {
    const [name, color, color2, weight] = cuts[i % cuts.length]!;
    // Interleave distant columns in release order so each small handful spans the shower.
    const lane = (offset + i * 0.618034) % 1;
    const laneZ = (depthOffset + i * DEPTH_STEP) % 1;
    const delay = i / n;
    const at = delay * 0.93;
    const dur = fx.rand.range(1.49, 1.91) - 0.25 * delay * delay;
    const x = (2 * lane - 1) * spread;
    const z = (2 * laneZ - 1) * depthBand;
    const y = (1.36 + fx.rand.range(-0.39, 0.39)) * travel;
    const size = radius * scale * weight * fx.rand.range(0.86, 1.14) / 0.7;
    const angle = fx.rand.angle();
    const phase = fx.rand.angle();
    const spin = turns * TAU * fx.rand.range(0.71, 1.23) * (calm ? 0.09 : 1);
    const drift = fx.rand.range(0.52, 1) * sway * travel;
    const flutter = TAU * fx.rand.range(0.76, 1.45) * (calm ? 0.36 : 1);
    const fall = drop * fx.rand.range(0.85, 1.05) * travel;
    const hand = fx.rand.sign();
    const driftZ = fx.rand.range(0.45, 1) * sway * travel;
    const phaseZ = fx.rand.angle();
    cutsOut.push({ name, color, color2, at, dur, x, y, z, size, angle, phase, spin, drift, flutter, fall, hand, driftZ, phaseZ });
  }
  // Painter's order through the shower: far cutouts first, near ones overlap them.
  cutsOut.sort((a, b) => a.z - b.z);
  const perspAt = (d: Cutout, u: number): number => {
    // Depth coordinate: the release lane plus a slow fore-aft flutter as the paper rocks in the air.
    const pz = d.z + d.driftZ * Math.sin(d.phaseZ + d.flutter * 0.82 * u);
    return 1 / Math.max(0.4, 1 - pz * DEPTH_PERSPECTIVE);
  };
  const posAt = (d: Cutout, u: number): [number, number, number] => {
    // Integrate a constant force against air resistance; terminal speed replaces free fall.
    const t = u * d.dur;
    const push = (t - (1 - Math.exp(-4 * t)) / 4) / 4;
    const descent = (u - (1 - Math.exp(-5 * u)) / 5) / 0.80135;
    const px = d.x + d.drift * Math.sin(d.phase + d.flutter * u) + wind * push;
    let py = d.y - d.fall * gravity * descent + lift * push;
    if (floor && py < floor.y) {
      const over = floor.y - py;
      py = floor.y + floor.bounce * over * Math.exp(-5 * over);
    }
    const persp = perspAt(d, u);
    return [px * persp, py * persp, persp];
  };
  // Tumble face-on to back; the fore-aft rock also leans the paper a little as it flutters in depth.
  const faceAt = (d: Cutout, u: number): number =>
    1 - tilt * (calm ? 0.22 : 1) * (1 - Math.cos(d.phase + d.spin * u + 0.12 * Math.sin(d.phaseZ + d.flutter * 0.82 * u)));
  const rotAt = (d: Cutout, u: number): number =>
    d.angle + d.hand * (d.spin * 0.44 * u + 0.36 * Math.sin(d.phase + d.flutter * u));
  const sizeAt = (d: Cutout, u: number, persp: number): number =>
    d.size * persp * ease.outCubic(Math.min(1, u / 0.16)) * ease.smooth(Math.min(1, (1 - u) / 0.23));
  const emitSingle = (d: Cutout): void => {
    fx.shape(paperRound, {
      name: d.name, at: d.at, dur: d.dur,
      pos: u => { const p = posAt(d, u); return [p[0], p[1]]; },
      color: d.color, color2: d.color2, color3: 'core', glow: 0,
      size: u => { const p = posAt(d, u); return sizeAt(d, u, p[2]); },
      rot: u => rotAt(d, u),
      p: {
        face: u => faceAt(d, u),
        curl, opening: opening - 0.1, grain: opening / 0.7,
      },
    });
  };
  // Above fifteen cutouts two same-part discs share one draw item (paperPair) so the shower stays inside
  // the 16-item draw budget while drawing every disc with the same paper shader detail. Pick the pair whose
  // on-screen boxes stay tightest together through the run so the shared quad stays compact.
  let pair: readonly [number, number] | null = null;
  if (n > 15) {
    let bestArea = Infinity;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = cutsOut[i]!, b = cutsOut[j]!;
        if (a.name === b.name) {
          let worst = 0;
          for (let k = 1; k <= 24; k++) {
            const t = (k / 24) * fx.duration;
            const ua = (t - a.at) / a.dur, ub = (t - b.at) / b.dur;
            const va = ua > 0 && ua < 1, vb = ub > 0 && ub < 1;
            if (va || vb) {
              const pa = posAt(a, Math.min(1, Math.max(0, ua)));
              const pb = posAt(b, Math.min(1, Math.max(0, ub)));
              const ea = va ? sizeAt(a, ua, pa[2]) * 0.8 : 0;
              const eb = vb ? sizeAt(b, ub, pb[2]) * 0.8 : 0;
              let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
              if (va) { x0 = Math.min(x0, pa[0] - ea); x1 = Math.max(x1, pa[0] + ea); y0 = Math.min(y0, pa[1] - ea); y1 = Math.max(y1, pa[1] + ea); }
              if (vb) { x0 = Math.min(x0, pb[0] - eb); x1 = Math.max(x1, pb[0] + eb); y0 = Math.min(y0, pb[1] - eb); y1 = Math.max(y1, pb[1] + eb); }
              worst = Math.max(worst, (x1 - x0) * (y1 - y0));
            }
          }
          if (worst < bestArea) { bestArea = worst; pair = [i, j]; }
        }
      }
    }
  }
  if (pair) {
    const a = cutsOut[pair[0]]!, b = cutsOut[pair[1]]!;
    const span = fx.duration;
    const uiOf = (d: Cutout, u: number): number => (u * span - d.at) / d.dur;
    interface Box { cx: number; cy: number; hw: number; hh: number; ax: number; ay: number; as: number; arot: number; aface: number; bx: number; by: number; bs: number; brot: number; bface: number; front: number; }
    let boxU = NaN;
    let box: Box = { cx: 0, cy: 0, hw: 0.001, hh: 0.001, ax: 0, ay: 0, as: 0, arot: 0, aface: 1, bx: 0, by: 0, bs: 0, brot: 0, bface: 1, front: 0 };
    const boxAt = (u: number): Box => {
      if (u === boxU) return box;
      boxU = u;
      const ua = uiOf(a, u), ub = uiOf(b, u);
      const uac = Math.min(1, Math.max(0, ua)), ubc = Math.min(1, Math.max(0, ub));
      const pa = posAt(a, uac), pb = posAt(b, ubc);
      const va = ua > 0 && ua < 1, vb = ub > 0 && ub < 1;
      const sa = va ? sizeAt(a, uac, pa[2]) : 0, sb = vb ? sizeAt(b, ubc, pb[2]) : 0;
      const ea = sa * 0.8, eb = sb * 0.8;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      if (sa > 1e-5) { x0 = Math.min(x0, pa[0] - ea); x1 = Math.max(x1, pa[0] + ea); y0 = Math.min(y0, pa[1] - ea); y1 = Math.max(y1, pa[1] + ea); }
      if (sb > 1e-5) { x0 = Math.min(x0, pb[0] - eb); x1 = Math.max(x1, pb[0] + eb); y0 = Math.min(y0, pb[1] - eb); y1 = Math.max(y1, pb[1] + eb); }
      if (x0 > x1) { x0 = pa[0] - 0.001; x1 = pa[0] + 0.001; y0 = pa[1] - 0.001; y1 = pa[1] + 0.001; }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      box = {
        cx, cy, hw: Math.max((x1 - x0) / 2, 0.001), hh: Math.max((y1 - y0) / 2, 0.001),
        ax: pa[0] - cx, ay: pa[1] - cy, as: sa, arot: rotAt(a, uac), aface: faceAt(a, uac),
        bx: pb[0] - cx, by: pb[1] - cy, bs: sb, brot: rotAt(b, ubc), bface: faceAt(b, ubc),
        front: pa[2] >= pb[2] ? 0 : 1,
      };
      return box;
    };
    fx.shape(paperPair, {
      name: a.name, at: 0, dur: span,
      pos: u => { const k = boxAt(u); return [k.cx, k.cy]; },
      size: [u => boxAt(u).hw, u => boxAt(u).hh],
      alpha: u => { const k = boxAt(u); return k.as > 1e-5 || k.bs > 1e-5 ? 1 : 0; },
      color: a.color, color2: a.color2, color3: 'core', glow: 0,
      p: {
        curl, opening: opening - 0.1, grain: opening / 0.7,
        halfW: u => boxAt(u).hw, halfH: u => boxAt(u).hh, front: u => boxAt(u).front,
        dx0: u => boxAt(u).ax, dy0: u => boxAt(u).ay, s0: u => boxAt(u).as, rot0: u => boxAt(u).arot, face0: u => boxAt(u).aface,
        dx1: u => boxAt(u).bx, dy1: u => boxAt(u).by, s1: u => boxAt(u).bs, rot1: u => boxAt(u).brot, face1: u => boxAt(u).bface,
      },
    });
    for (let i = 0; i < n; i++) if (pair[0] !== i && pair[1] !== i) emitSingle(cutsOut[i]!);
  } else {
    for (const d of cutsOut) emitSingle(d);
  }
  // Fine paper dust (tiny punched round flecks) born through the same 3D shower volume: real depth in the
  // scene, streaming down with the cutouts and blown by the same wind and gravity. Its part name follows
  // the smallest cutouts, so the effect keeps its three parts and every part switch and recolour still works.
  const dust = Math.max(6, Math.round(n * DUST_PER_DISC));
  fx.field({
    name: 'smallDots', sprite: 'disc', count: Math.round(dust * fx.intensity),
    emit: calm ? 0.5 : 0.78, life: [1.0, 1.68],
    from: { shape: 'box', w: 2 * spread * 0.86, h: 0.74, at: [0, 1.36 * travel] },
    from3d: { shape: 'box', w: 2 * spread * 0.86, h: 0.74, d: 2 * depthBand, at: [0, 1.36 * travel, 0] },
    dir: -Math.PI / 2, spread: 0.85,
    speed: [0.08 * travel, 0.5 * travel],
    gravity: 3.9 * travel, drag: 1.8, dragZ: 1.8,
    flow: { strength: 0.24 * travel, scale: 0.55, scroll: 1.1, z: 0.32 * travel },
    size: [0.022, 0.055],
    sizeOver: u => 0.78 + 0.22 * Math.sin(u * Math.PI),
    spin: [-2.4, 2.4],
    color: ['secondary', 'accent', 'primary'],
    alphaOver: fade(0.08, 0.42),
    glow: 0.15,
  });
  fx.sound('pop', { volume: 0.32, pitch: 1.18 });
  fx.sound('whoosh', { at: 0.24, volume: 0.14, pitch: 1.55 });
}

export default defineEffect({
  id: 'celebration.spinning-paper-circles',
  title: 'Falling paper circles',
  category: 'celebration',
  use: 'Place at the centre of a prize reveal to shower it with spinning round paper cutouts.',
  find: {
    en: ['spinning paper circles falling', 'round confetti shower', 'fluttering paper discs', 'falling paper dots', 'tumbling circle cutouts'],
    zh: ['旋转飘落的圆纸片', '圆形彩纸雨', '圆形纸屑翻飞', '彩色圆点飘落'],
  },
  events: ['victory', 'level.complete', 'reward.big'],
  timing: 'once', duration: 2.6, extent: 2.25, extentMax: 3.2,
  kind: 'motes', objects: [],
  params: {
    count: { default: 13, min: 7, max: 16, about: 'Number of paper circles in the shower.' },
    radius: { default: 0.222, min: 0.125, max: 0.28, about: 'Radius of a medium cutout before it tips.' },
    spread: { default: 1.65, min: 0.88, max: 2.18, about: 'Half-width of the strip releasing the discs.' },
    drop: { default: 3.42, min: 2.25, max: 4.12, about: 'Distance a disc falls under normal gravity.' },
    sway: { default: 0.32, min: 0.07, max: 0.56, about: 'Sideways reach of a loose circle in the air.' },
    turns: { default: 1.85, min: 0.32, max: 3, about: 'Full rotations during a typical descent.' },
    tilt: { default: 1, min: 0.04, max: 1, about: 'How far the paper turns from face-on to showing its back.' },
    curl: { default: 0.44, min: 0.06, max: 0.58, about: 'Depth of the bent lip across a disc.' },
    opening: { default: 0, min: 0, max: 0.7, about: 'Open and roughen the centre like a dry stamp, or use 0 for solid paper.' },
  },
  variants: {
    inkStamps: {
      about: 'Worn circular ink impressions drift slowly down a page.', speed: 0.53,
      colors: ['#343057', '#584471', '#265671', '#797599'],
      params: { opening: 0.68, tilt: 0.06, turns: 0.45, curl: 0.06, radius: 0.265, count: 12, sway: 0.16 },
    },
    sugarDots: {
      about: 'A lively shower of tiny candy-coloured dots for a party.', speed: 1.25,
      colors: ['#ff5579', '#4adbc9', '#ffd04c'], params: { count: 16, radius: 0.15, turns: 2.75, sway: 0.52 },
    },
    largePetals: {
      about: 'Broad rose-paper rounds glide in a narrow column over a gift.',
      colors: ['#f47993', '#b33b64', '#ffbc96'], params: { count: 10, radius: 0.28, spread: 1.04, curl: 0.56, turns: 0.86 },
    },
  },
  build,
  reduced: build,
});
