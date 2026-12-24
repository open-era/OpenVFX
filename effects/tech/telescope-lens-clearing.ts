import { clamp01, defineEffect, ease, keys, type Fx, type Vec2 } from '../../core/index.ts';
import { clearRim, contactShadow, glassShine, lensFog } from '../../shapes/telescope-lens-clearing.ts';

type Controls = 'radius' | 'bezel' | 'clearTime' | 'ragged' | 'folds' | 'drift' | 'density' | 'puffs' | 'droplets' | 'sheen';

const ROUND = 22;
/** Seconds before the fog begins to retreat from the rim. */
const START = 0.25;

/** Closed round outline of `n` points for an extruded solid. */
function circleOutline(n: number, r: number): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** A ring as a simple outline: outer arc, a hairline slit, then the inner arc back. */
function ringOutline(outer: number, inner: number, n: number): Vec2[] {
  const gap = 0.014;
  const a0 = -Math.PI / 2 + gap / 2;
  const sweep = Math.PI * 2 - gap;
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * outer, Math.sin(a) * outer]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * inner, Math.sin(a) * inner]);
  }
  return pts;
}

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows swirl, drift and lift. */
function compose(fx: Fx<Controls>, calm: boolean): void {
  const { radius, bezel, clearTime, ragged, folds, drift, density, puffs, droplets, sheen } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.35 : 1;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lensR = radius * k;
  const lensY = lensR;
  const phase = fx.rand.next();
  const innerR = Math.max(0.62, 1 - bezel);
  const glassR = Math.min(0.985, innerR + 0.025);
  const dur = fx.duration;

  // Clearing front as a fraction of the lens radius: 1.03 at the rim, 0 once the centre is clear.
  const retreat = (u: number) => ease.smooth(clamp01((u * dur - START) / clearTime));
  const frontAt = (u: number) => 1.03 * (1 - retreat(u));
  // The eyepiece holds still while the rim clears, then shrinks away after the glass is clear.
  const open = keys([0, 1], [0.86, 1], [0.945, 0.7], [0.985, 0]);
  const openSize = (u: number) => lensR * open(u);
  const blobSize = (u: number) => lensR * frontAt(u);
  const glassFace = innerR * 0.99;

  // 1. Contact shadow lying on the floor beneath the standing eyepiece.
  fx.shape(contactShadow, {
    name: 'lens', space: 'ground', pos: [0, 0.02 * k],
    size: [u => lensR * 1.12 * open(u), u => lensR * 0.34 * open(u)],
    color: 'secondary', color2: 'primary', color3: 'secondary',
    alpha: soft ? 0.55 : 1,
    p: { flat: flat ? 1 : 0 },
  });

  // 2. Eyepiece solids standing upright in space: barrel tube behind, glass disc, metal bezel ring in front.
  const barrel = { kind: 'extrude' as const, outline: ringOutline(0.9, 0.72, ROUND), depth: 0.66, bevel: 0.03 };
  const rimSolid = { kind: 'extrude' as const, outline: ringOutline(1, innerR, ROUND), depth: 0.2, bevel: 0.03 };
  const glassSolid = { kind: 'extrude' as const, outline: circleOutline(ROUND, glassR), depth: 0.11, bevel: 0.035 };
  fx.mesh({
    name: 'lens', geometry: barrel, size: openSize,
    pos: u => [0, 0.43 * lensR * open(u), lensY],
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.08,
    fallback: 'none',
  });
  fx.mesh({
    name: 'lens', geometry: glassSolid, size: openSize,
    pos: u => [0, 0.03 * lensR * open(u), lensY],
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.9, emissive: 0.34,
    fallback: 'none',
  });
  fx.mesh({
    name: 'lens', geometry: rimSolid, size: openSize, pos: [0, 0, lensY],
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.12,
    fallback: 'none',
  });

  // 3. Slanted reflection and rim glint on the glass, revealed only where the fog has already cleared.
  fx.shape(glassShine, {
    name: 'lens', facing: 'upright', pos: [0, lensY, 0.055 * lensR],
    size: openSize, color: 'core', color2: 'accent', color3: 'primary',
    alpha: soft ? keys([0, 0], [0.16, 1], [0.9, 0.92], [0.98, 0]) : 1,
    glow: soft ? 0.5 : 0,
    p: { front: u => 0.84 * frontAt(u), glass: glassFace, phase, sheen, flat: flat ? 1 : 0 },
  });

  // 4. Fog body: a ray-marched 3D slab of steam over the glass that shrinks evenly with the clearing front,
  //    with a ragged round mist bank as its ordinary fallback.
  fx.volume({
    name: 'fog', material: 'steam', fallback: lensFog,
    pos: [0, lensY, 0.13 * lensR],
    size: blobSize, thickness: 0.16,
    density: u => (0.8 + 0.4 * density) * (0.45 + 0.55 * frontAt(u)),
    turbulence: 0.9 + 0.08 * (density - 1),
    flow: (0.34 + 0.14 * drift) * motion,
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: soft ? 0.85 : 1, glow: soft ? 0.15 : 0,
    p: {
      folds, drift: drift * motion, phase, radius: 0.84,
      ragged: 0.06 + 0.24 * ragged, density: 0.7 + 0.45 * density, flat: flat ? 1 : 0,
    },
  });

  // 5. Clear rim: a tight ring of light riding the front from the lens rim inward to the centre.
  const rimSpan = 1.3;
  fx.shape(clearRim, {
    name: 'clearRim', facing: 'upright', pos: [0, lensY, 0.18 * lensR],
    size: u => lensR * rimSpan * open(u), color: 'accent', color2: 'core', color3: 'primary',
    alpha: u => clamp01(frontAt(u) / 0.16),
    glow: soft ? 0.85 : 0,
    p: {
      radius: u => (0.84 / rimSpan) * frontAt(u),
      width: u => (0.075 / rimSpan) * Math.pow(clamp01(frontAt(u)), 0.8),
      ragged: (0.05 + 0.12 * ragged) / rimSpan, phase, twist: drift * motion,
    },
  });

  // 6. Mist puffs: soft puffs spread over the glass in depth that lift and evaporate as the front sweeps them.
  const puffCount = Math.max(3, Math.round(puffs * fx.intensity * (soft ? 1 : 0.25)));
  fx.sprites({
    name: 'fog', sprite: soft ? 'puff' : 'mote', material: 'steam',
    count: puffCount,
    life: [Math.max(0.6, clearTime * 0.8), Math.max(0.9, clearTime * 1.08)],
    from: { shape: 'disc', r: lensR * 0.8, at: [0, lensY] },
    speed: [0.02 * k, 0.12 * k * (0.45 + 0.55 * motion)],
    drag: 1.1,
    gravity: -0.14 * (0.4 + 0.6 * motion),
    size: soft ? [0.3 * lensR, 0.52 * lensR] : [0.06 * lensR, 0.1 * lensR],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.78, 0.96], [1, 0]),
    alpha: soft ? 0.5 : 1,
    alphaOver: soft ? keys([0, 0], [0.16, 1], [0.72, 0.86], [1, 0]) : 1,
    color: ['accent', 'core'],
    glow: soft ? 0.16 : 0,
    depthOffset: p => 0.1 * k + (p.r[3] - 0.5) * 0.34 * k + p.u * 0.14 * k,
    each: p => {
      const r = Math.hypot(p.x, p.y - lensY);
      const fr = 0.84 * lensR * frontAt(p.age / dur);
      const keep = clamp01((fr + 0.12 * lensR - r) / (0.18 * lensR));
      p.size *= keep;
      p.alpha *= keep;
    },
  });

  // 7. Droplets: fine condensation beads lifting off the glass in 3D as the mist clears, born across the lens face.
  const dropCount = Math.max(4, Math.round(droplets * fx.intensity * (calm ? 0.7 : 1)));
  fx.field({
    name: 'droplets', sprite: 'mote', at: 0.1,
    count: dropCount, emit: Math.max(0.45, clearTime * 0.85),
    life: [0.45, 0.95],
    from3d: { shape: 'box', w: lensR * 1.5, h: lensR * 1.5, d: 0.22 * k, at: [0, lensY, 0.19 * lensR] },
    dir: Math.PI / 2, spread: 0.68,
    speed: [0.03 * k, 0.15 * k],
    gravity: -0.1, gravityZ: 0.08, drag: 0.9,
    flow: { strength: 0.04 * drift * motion, scale: 0.5, scroll: 0.5, z: 0.05 },
    size: soft ? [0.028 * k, 0.062 * k] : [0.05 * k, 0.09 * k],
    sizeOver: keys([0, 0.3], [0.25, 1], [1, 0.1]),
    alpha: soft ? 0.92 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.68, 0.82], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.9 : 0,
  });

  // 8. Light gathering in the cleared glass.
  fx.light({
    name: 'lens', pos: [0, lensY, 0.5 * lensR], color: 'accent',
    intensity: u => keys([0, 0.1], [0.16, 0.28], [0.7, 0.85], [0.9, 0.55], [1, 0])(u),
    radius: 2.6 * lensR,
  });

  // Sound: the soft sweep of clearing mist, and a small chime as the centre clears.
  fx.sound('sweep', { at: 0.06, volume: 0.3, pitch: 0.92 });
  fx.sound('sparkle', { at: START + clearTime * 0.82, volume: 0.2, pitch: 1.1 });
}

export default defineEffect({
  id: 'tech.telescope-lens-clearing',
  title: 'Telescope lens clearing',
  category: 'tech',
  use: 'Place over a fogged telescope eyepiece as the mist retreats from the rim inward and the glass clears.',
  find: {
    en: [
      'fogged telescope clearing from edges',
      'fogged lens clearing from the rim',
      'eyepiece mist retreating inward',
      'scope lens defog from edges',
      'telescope lens fog clearing',
    ],
    zh: ['望远镜镜片雾气从边缘退去', '目镜起雾从边缘消散', '镜片雾从边缘向内清除', '望远镜镜片除雾'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 3,
  extent: 2.25, extentMax: 2.85, center: [0, 1.72],
  kind: 'fog', objects: ['lens'], elemental: true,
  params: {
    radius: { default: 1.72, min: 1.35, max: 2.15, about: 'Outer radius of the eyepiece bezel in units.' },
    bezel: { default: 0.16, min: 0.1, max: 0.24, about: 'Width of the metal bezel ring as a share of the radius.' },
    clearTime: { default: 2, min: 1.2, max: 2.25, about: 'Seconds for the fog to retreat from the rim to the centre.' },
    ragged: { default: 0.45, min: 0.15, max: 0.85, about: 'How ragged and uneven the mist edge and clearing rim are.' },
    folds: { default: 4.5, min: 2.5, max: 8, about: 'Number of billow folds across the mist.' },
    drift: { default: 1, min: 0.25, max: 2, about: 'Speed of the mist swirl and of the puffs lifting off.' },
    density: { default: 1, min: 0.65, max: 1.45, about: 'Thickness and opacity of the fog bank.' },
    puffs: { default: 16, min: 8, max: 30, about: 'Number of soft mist puffs over the glass.' },
    droplets: { default: 14, min: 6, max: 26, about: 'Number of condensation droplets lifting off the glass.' },
    sheen: { default: 0.85, min: 0.35, max: 1.3, about: 'Brightness of the reflection on the cleared glass.' },
  },
  variants: {
    heavy: {
      about: 'A thick cold bank of fog clings to the lens and lifts slowly from the rim inward.',
      colors: ['#c3d4e6', '#587291', '#eef6ff'],
      params: { clearTime: 2.25, density: 1.35, folds: 6.5, ragged: 0.75, puffs: 26, droplets: 18, drift: 0.7, sheen: 0.65 },
      speed: 0.85,
    },
    quickClear: {
      about: 'A fast clean clearing of thin mist with a bright rim of light racing to the centre.',
      colors: ['#9ff2e0', '#2b716e', '#f4fffd'],
      params: { clearTime: 1.2, density: 0.72, folds: 3, ragged: 0.2, puffs: 9, droplets: 8, sheen: 1.15 },
      speed: 1.15,
    },
    dewy: {
      about: 'Heavy condensation beads glitter and lift off the glass as a soft mist thins.',
      colors: ['#a9dcff', '#3d5f9c', '#f1f9ff'],
      params: { clearTime: 2, droplets: 26, puffs: 20, ragged: 0.55, density: 0.95, sheen: 1.25 },
    },
    brassScope: {
      about: 'A warm brass eyepiece with a wide bezel clears under a thin amber haze.',
      colors: ['#ffd488', '#8f5a2c', '#fff3d9'],
      params: { bezel: 0.23, clearTime: 1.6, folds: 3.6, drift: 1.3, sheen: 0.9 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
