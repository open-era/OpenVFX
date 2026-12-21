import { defineEffect, type Vec2 } from '../../core/index.ts';
import { gatheredPouch, pouchInert, pouchTie } from '../../shapes/pouch-inflate-collapse.ts';

// Base turned profile of the inflated pouch (radius and height in half-widths): rounded base, full belly,
// gathered neck and flared ruffled crown. Height 1.91 keeps the flat projection at the drawn bag's proportions.
const POUCH_BASE: readonly Vec2[] = [
  [0, 0], [0.25, 0.029], [0.48, 0.12], [0.66, 0.254], [0.78, 0.41], [0.85, 0.602], [0.86, 0.71],
  [0.844, 0.852], [0.757, 1.016], [0.593, 1.18], [0.392, 1.344], [0.276, 1.464], [0.244, 1.525],
  [0.3, 1.6], [0.38, 1.69], [0.445, 1.78], [0.44, 1.83], [0.36, 1.87], [0.2, 1.895], [0, 1.91],
];
const SHOULDER_Z0 = 0.95;
const NECK_Z = 1.525;
const RUFFLE_Z0 = 1.464;
const RUFFLE_Z1 = 1.91;
const SEGMENTS = 18;
// Low turned heap for the deflated bag, standing on the floor under the collapsing pouch.
const HEAP_PROFILE: readonly Vec2[] = [
  [0, 0], [0.34, 0.014], [0.62, 0.05], [0.8, 0.115], [0.86, 0.19], [0.79, 0.25], [0.58, 0.3], [0.27, 0.332], [0, 0.34],
];
const HEAP_SOLID = { kind: 'lathe', profile: HEAP_PROFILE, segments: 16 } as const;
// Keep the mesh item alive (just above the draw threshold) after it has deflated so its 2D fallback shape still draws.
const KEEP = 0.0035;

/** Linear radius of the base profile at height z. */
function profileAt(z: number): number {
  if (z <= POUCH_BASE[0]![1]) return POUCH_BASE[0]![0];
  for (let i = 1; i < POUCH_BASE.length; i += 1) {
    const a = POUCH_BASE[i - 1]!, b = POUCH_BASE[i]!;
    if (z <= b[1]) return a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]);
  }
  return 0;
}

/** Turned body and ruffled crown, with gathered ripples whose count follows `folds`. */
function pouchProfiles(folds: number): { body: readonly Vec2[]; ruffle: readonly Vec2[] } {
  const k = Math.max(3, Math.min(8, Math.round(folds)));
  const body: Vec2[] = POUCH_BASE.filter(([, z]) => z <= 0.9).map(([r, z]) => [r, z]);
  const m = k + 3;
  for (let i = 0; i < m; i += 1) {
    const t = i / (m - 1);
    const z = SHOULDER_Z0 + (NECK_Z - SHOULDER_Z0) * t;
    const wave = Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * k * t);
    body.push([profileAt(z) * (1 + 0.045 * wave), z]);
  }
  const ruffle: Vec2[] = [];
  const n = 2 * k + 4;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const z = RUFFLE_Z0 + (RUFFLE_Z1 - RUFFLE_Z0) * t;
    const wave = Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * k * t);
    const r = profileAt(z) * (1 + 0.14 * wave);
    ruffle.push([i === n ? 0 : Math.max(0.001, r), z]);
  }
  return { body, ruffle };
}

function smooth(u: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.pouch-inflate-collapse',
  title: 'Pouch balloons then collapses',
  category: 'ambient',
  use: 'Place at the base of a drawstring bag when it swells with trapped air and crumples flat as the air escapes.',
  find: {
    en: ['pouch balloons then collapses', 'drawstring bag inflates and deflates', 'sack swells then falls flat', 'coin purse puffs up and crumples'],
    zh: ['袋子鼓起后瘪下去', '布袋充气后塌下', '钱袋膨胀后泄气', '束口袋变扁'],
  },
  events: ['pickup.item', 'pickup.coin'],
  timing: 'once', duration: 1.8, center: [0, 0.92], extent: 1.52, extentMax: 2.33,
  kind: 'deform', objects: ['cloth', 'drawstring'],
  params: {
    radius: { default: 1, min: 0.7, max: 1.22, about: 'Half-width of the fully inflated pouch.' },
    height: { default: 1.08, min: 0.86, max: 1.27, about: 'Height of the full bag relative to its width.' },
    release: { default: 0.49, min: 0.38, max: 0.58, about: 'Fraction of the play when the air starts escaping.' },
    folds: { default: 5, min: 3, max: 8, about: 'Number of gathers in the cloth just below the tie.' },
    neck: { default: 0.24, min: 0.18, max: 0.32, about: 'Width of the bunched mouth and its knotted cord.' },
    flatness: { default: 0.16, min: 0.1, max: 0.22, about: 'Fraction of full height left in the collapsed heap.' },
    jets: { default: 8, min: 3, max: 15, about: 'Number of short breath streaks escaping the mouth.' },
  },
  variants: {
    coinPurse: { about: 'A small gold purse with a wide mouth lets go almost immediately.', scale: 0.76, speed: 1.3, colors: ['#fcaf39', '#9e3920', '#ffe79a'], params: { release: 0.38, neck: 0.31, height: 0.9 } },
    overstuffed: { about: 'A tall sack strains at a tight knot before a long hiss.', colors: ['#d9576c', '#612642', '#ffce78'], params: { radius: 1.15, height: 1.2, neck: 0.19, jets: 15, release: 0.58 } },
    silk: { about: 'Soft violet silk gathers into many fine pleats and settles nearly flush.', speed: 0.8, colors: ['#ad79ed', '#472782', '#85efff'], params: { folds: 8, flatness: 0.1, jets: 3 } },
  },
  build(fx) {
    const { radius, height, release, folds, neck, flatness, jets } = fx.p as Record<'radius' | 'height' | 'release' | 'folds' | 'neck' | 'flatness' | 'jets', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const lean = (fx.rand.next() - 0.5) * 0.16;
    const calm = fx.reduced;
    const full = scale * height * (calm ? 0.86 : 1);
    const fill = (u: number) => smooth(u, 0.07, release - 0.06);
    const drop = (u: number) => smooth(u, release, release + (calm ? 0.24 : 0.17));
    const pressure = (u: number) => fill(u) * (1 - drop(u));
    const size = (u: number) => (0.72 + 0.28*smooth(u, 0, 0.08)) * (1 - smooth(u, 0.82, 0.97));
    const bounce = (u: number) => calm ? 0 : smooth(u, release+0.16, release+0.2) * (1-smooth(u, release+0.2, release+0.25));
    const w = (u: number) => scale * size(u) * (0.57 + 0.59*pressure(u) + 0.46*drop(u) - 0.07*bounce(u));
    const h = (u: number) => full * size(u) * (0.49 + 0.51*pressure(u) - (0.49-flatness)*drop(u) + 0.06*bounce(u));
    const tilt = (u: number) => lean + (calm ? 0 : 0.075*drop(u));

    // The pouch is a turned solid standing on the floor at the effect origin, in depth only: the body and its ruffled
    // crown swell with pressure, the bag shrinks away as it deflates and a low heap takes its place on the floor.
    // Flat themes erode the leaving solid instead of fading a ghost; smooth themes crossfade the two solids.
    const flatLook = fx.look.solid > 0;
    const prof = pouchProfiles(folds);
    const bodySolid = { kind: 'lathe' as const, profile: prof.body, segments: SEGMENTS };
    const ruffleSolid = { kind: 'lathe' as const, profile: prof.ruffle, segments: SEGMENTS };
    const bagSize = (u: number) => w(u) * Math.max(0.04, 1 - 1.05 * drop(u));
    const bagAlpha = (u: number) => flatLook ? 1 : Math.max(KEEP, 1 - drop(u) ** 3);
    const bagErode = (u: number) => flatLook ? Math.min(0.999, drop(u) ** 2) : 0;
    const leanAngle = (u: number) => -tilt(u) / 1.91;
    // More gathers bunch the ruffled crown a little fuller.
    const crown = 1 + 0.02 * (folds - 5);

    fx.mesh({
      name: 'cloth', geometry: HEAP_SOLID, pos: [0, 0, 0], size: w,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.18,
      alpha: u => flatLook ? 1 : drop(u), erode: u => flatLook ? 1 - drop(u) : 0,
      fallback: { shape: pouchInert, spec: { size: 1, color: 'primary' } },
    });
    fx.mesh({
      name: 'cloth', geometry: bodySolid, pos: [0, 0, 0], size: bagSize, tilt: leanAngle,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.58, emissive: 0.22,
      alpha: bagAlpha, erode: bagErode,
      fallback: { shape: gatheredPouch, spec: {
        size: [w,h], pos: u => [0, 0.88*h(u)], color: 'primary', color2: 'secondary', color3: 'accent',
        p: { pressure, folds, lean: tilt, mouth: neck, crumple: drop },
      } },
    });
    fx.mesh({
      name: 'cloth', geometry: ruffleSolid, pos: [0, 0, 0], size: u => bagSize(u) * crown, tilt: leanAngle,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.2,
      alpha: bagAlpha, erode: bagErode,
      fallback: { shape: pouchInert, spec: { size: 1, color: 'primary' } },
    });
    // Stitched seam across the lower belly, following the turned surface in depth and the drawn seam arc in 2D.
    fx.ribbon({
      name: 'cloth', segments: 24,
      width: u => 0.036 * w(u) * Math.max(0, 1 - drop(u)),
      alpha: u => drop(u) >= 1 ? 0 : 1,
      color: ['accent', 'accent', 'accent'], glow: 0.55,
      taper: s => smooth(1 - Math.abs(2 * s - 1), 0.18, 0.46),
      path: (s, u): [number, number, number] => {
        const xuv = 0.95 * (2 * s - 1);
        const X = xuv * w(u);
        const Y = h(u) * (0.21 + 0.28 * xuv * xuv);
        const solidSize = Math.max(w(u) * Math.max(0.04, 1 - 1.05 * drop(u)), 0.02);
        const rad = profileAt(Math.min(1.9, Math.max(0, Y / solidSize)));
        const depth = Math.sqrt(Math.max(0, rad * rad * solidSize * solidSize - X * X));
        return [X, Y, depth + 0.012 * solidSize];
      },
    });
    const tie = (u: number) => 2.18*neck*w(u);
    fx.shape(pouchTie, {
      name: 'drawstring', pos: u => [tilt(u)*w(u), 1.37*h(u), 0.255*w(u) + 0.02], facing: 'upright',
      size: [tie, u => tie(u)*(0.94-0.57*drop(u))],
      color: 'accent', color2: 'secondary', color3: 'core', p: { swing: u => 0.12 + (calm ? 0 : 0.32*Math.sin(13*u)*pressure(u)) },
    });
    const breathY = 1.68 * full;
    fx.sprites({
      name: 'breath', at: release*1.8, sprite: 'spark', count: jets*fx.intensity, life: [0.16,0.31], emit: 0.055,
      from: { shape: 'box', w: 1.55*neck*w(release), h: 0.06*full, at: [lean*w(release), breathY] },
      flight: { from3d: { shape: 'sphere', at: [lean*w(release), breathY / 0.866, 0], r: 0.2*full }, tilt: 0.22, dragZ: 4 },
      depthOffset: p => (p.r[3] - 0.5) * 0.36 * full * p.u,
      dir: Math.PI/2, spread: 2.55,
      speed: [1.5*scale,2.95*scale], gravity: -0.5*scale, drag: 4, size: [0.043*scale,0.07*scale],
      aspect: [1.8,3.4], sizeOver: u => (1-u*u), color: ['core','accent','primary'], glow: 0.3,
    });
    fx.sound('pop', { at: release*1.8, pitch: 0.83, volume: 0.48 });
    fx.sound('hit', { at: (release+0.17)*1.8, pitch: 0.65, volume: 0.22 });
  },
});
