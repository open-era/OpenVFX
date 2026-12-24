import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { jointSeam, lightPeel } from '../../shapes/joint-peel.ts';

type Params = 'peels' | 'reach' | 'curl' | 'film' | 'peelTime' | 'seam' | 'flakes' | 'drift' | 'jointSize';

// Geometry of the peel shader: its curl centre (0.2, -0.16) and the root angle a0 = -2.42 rad.
// The root sits at C + R * (sin a0, cos a0) in the shape's uv space, mirrored when `side` is -1.
const ROOT_SIN = Math.sin(-2.42);
const ROOT_COS = Math.cos(-2.42);

function make(fx: Fx<Params>, calm: boolean): void {
  const peels = fx.p.peels;
  const reach = fx.p.reach;
  const curl = fx.p.curl;
  const film = fx.p.film;
  const peelTime = fx.p.peelTime;
  const seam = fx.p.seam;
  const flakes = fx.p.flakes;
  const drift = fx.p.drift;
  const jt = fx.p.jointSize;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const salt = fx.rand.range(0.5, 9);
  const motion = calm ? 0.5 : 1;

  // ---- 1. Joint object: two short limbs meeting at a pivot, as solid ground meshes in space.
  const exit = (u: number): number => (u < 0.8 ? 1 : 1 - ease.in(clamp01((u - 0.8) / 0.2)));
  const limbA = 1.16 * jt;
  const limbB = 1.08 * jt;
  const limb = {
    name: 'joint',
    geometry: 'column' as const,
    count: 1,
    pos: [0, 0, 0] as const,
    variation: 0,
    gravity: 0,
    color: 'secondary' as const,
    color2: 'primary' as const,
    color3: 'accent' as const,
    rim: 0.55,
    emissive: 0.1,
    erode: keys([0, 0], [0.74, 0], [1, 1]),
    fallback: 'none' as const,
  };
  fx.mesh({ ...limb, size: (u: number) => limbA * exit(u), rot: 0, tilt: 0.5 });
  fx.mesh({ ...limb, size: (u: number) => limbB * exit(u), rot: Math.PI, tilt: 2.066 });

  // ---- 2. Seam: the glowing ring around the pivot where the thin light film lifts off.
  const seamScale = 0.42 + 0.18 * seam;
  const seamAlpha = 0.45 + 0.55 * clamp01(seam);
  const seamSize = (u: number): number => seamScale * jt * k * (0.82 + 0.18 * ease.outCubic(clamp01(u / 0.18)))
    * (1 - 0.22 * ease.in(clamp01((u - 0.82) / 0.18)));
  fx.shape(jointSeam, {
    name: 'seam',
    space: 'ground',
    pos: [0, 0],
    size: seamSize,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.6,
    alpha: (u: number) => keys([0, 0], [0.05, 1], [0.55, 0.9], [0.86, 0], [1, 0])(u) * seamAlpha,
    p: {
      wide: 0.35 + 0.75 * seam,
      tear: (u: number) => 0.1 + 0.8 * ease.smooth(clamp01(u / 0.72)),
      open: (u: number) => u * 2.2,
      salt,
    },
  });

  // ---- 3. Peels: thin sheets of light lifting off the seam and rolling out into curls.
  const n = Math.max(1, Math.round(peels * fx.intensity));
  for (let i = 0; i < n; i += 1) {
    const t = (i + fx.rand.range(0.15, 0.85)) / n;
    const phi = -2.35 + 4.7 * t;
    const sizeFactor = 0.72 + 0.55 * fx.rand.range(0, 1);
    const rootR = 0.31 * jt * k * (0.92 + 0.16 * fx.rand.range(0, 1));
    const sizeBase = 0.6 * reach * k * sizeFactor;
    const rad0 = 0.78 - 0.34 * curl;
    const rad = rad0 * (0.9 + 0.2 * fx.rand.range(0, 1));
    const arcMax = Math.min(4.0, (2.5 + 1.4 * fx.rand.range(0, 1)) * (0.82 + 0.18 * reach));
    const widthBase = 0.26 * film * (0.7 + 0.55 * fx.rand.range(0, 1));
    const side = fx.rand.range(0, 1) < 0.5 ? 1 : -1;
    const sway = fx.rand.range(0, 1) * 2 - 1;
    const rot0 = phi - Math.PI / 2 + fx.rand.range(-0.22, 0.22);
    const spin = 0.42 * motion * (fx.rand.range(0, 1) * 2 - 1);
    const at = 0.04 + 0.5 * t;
    const dur = Math.min(fx.duration - at - 0.05, peelTime * (0.85 + 0.2 * fx.rand.range(0, 1)));
    const driftDist = (0.24 + 0.32 * fx.rand.range(0, 1)) * reach * k * motion;
    const rootX = rootR * Math.cos(phi);
    const rootY = rootR * Math.sin(phi);
    const outX = Math.cos(phi);
    const outY = Math.sin(phi);
    const radiusCurve = (u: number): number => rad * (1 - 0.12 * ease.outCubic(u));
    const rotCurve = (u: number): number => rot0 + spin * u;
    const sizeCurve = (u: number): number => sizeBase * (0.45 + 0.55 * ease.outCubic(clamp01(u / 0.22)));
    const posCurve = (u: number): [number, number] => {
      const sz = sizeCurve(u);
      const s = ease.outCubic(clamp01(u / 0.62));
      const rNow = radiusCurve(u);
      const ruX = 0.2 - side * ROOT_SIN * rNow;
      const ruY = -0.16 - ROOT_COS * rNow;
      const rot = rotCurve(u);
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      return [rootX + outX * driftDist * s - sz * (ruX * c - ruY * sn), rootY + outY * driftDist * s - sz * (ruX * sn + ruY * c)];
    };
    fx.shape(lightPeel, {
      name: 'peels',
      at,
      dur,
      pos: posCurve,
      size: sizeCurve,
      rot: rotCurve,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.55 : 0.2,
      alpha: (u: number) => keys([0, 0], [0.07, 1], [0.66, 1], [1, 0])(u),
      p: {
        arc: (u: number) => arcMax * (0.22 + 0.78 * ease.outCubic(clamp01(u / 0.34))),
        radius: radiusCurve,
        width: (u: number) => widthBase * (0.5 + 0.5 * ease.outCubic(clamp01(u / 0.2)))
          * (1 - ease.in(clamp01((u - 0.6) / 0.4))),
        side,
        sway,
      },
    });
  }

  // ---- 4. Flakes: fine shards of light shed from the seam in 3D, drifting up and outward.
  fx.field({
    name: 'flakes',
    sprite: 'spark',
    at: 0.03,
    emit: 0.65,
    count: Math.max(1, Math.round(flakes * fx.intensity)),
    life: [0.55, 1.0],
    from3d: { shape: 'sphere', r: 0.36 * jt * k, at: [0, 0, 0] },
    speed: [0.4 * drift * k, 1.4 * drift * k],
    gravity: -0.55,
    drag: 1.6,
    dragZ: 1.6,
    flow: { strength: 0.28, scale: 0.5, scroll: 1.1, z: 0.2 },
    size: [0.04, 0.085],
    sizeOver: keys([0, 0.35], [0.1, 1], [0.62, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 0.95], [0.62, 0.85], [1, 0]),
    aspect: [1.4, 2.5],
    rot: 'velocity',
    color: ['core', 'accent', 'primary'],
    glow: 0.45,
  });

  if (!calm) fx.feel({ at: 0.02, shake: 0.05 });
  fx.sound('sweep', { at: 0.03, volume: 0.22, pitch: 1.5 });
  fx.sound('sparkle', { at: 0.16, volume: 0.18 });
}

export default defineEffect({
  id: 'light.joint-peel',
  title: 'Light peeling off a joint',
  category: 'light',
  use: 'Play at a character or machine joint when a thin film of light lifts and peels away from the seam.',
  find: {
    en: ['thin light peeling off a joint', 'light film lifting from a hinge', 'glowing seam peeling away', 'luminous peel off a knuckle', 'light shavings off a joint'],
    zh: ['关节剥落薄光', '光膜从关节掀起', '关节透出薄光', '关节处薄光剥离'],
  },
  events: ['charge.release', 'hit.heavy'],
  timing: 'once',
  duration: 2,
  extent: 1.9,
  extentMax: 2.4,
  center: [0, 0.2],
  kind: 'peel',
  objects: ['joint'],
  elemental: true,
  params: {
    peels: { default: 7, min: 3, max: 12, about: 'Number of thin light peels lifting off the seam.' },
    reach: { default: 1, min: 0.6, max: 1.5, about: 'How far each peel rolls out from the joint.' },
    curl: { default: 0.6, min: 0.1, max: 1, about: 'Tightness of the curl each peel rolls into.' },
    film: { default: 0.55, min: 0.3, max: 1.2, about: 'Thickness of each thin light peel.' },
    peelTime: { default: 0.95, min: 0.5, max: 1.35, about: 'Seconds for a peel to lift and roll out.' },
    seam: { default: 0.7, min: 0.3, max: 1.2, about: 'Size and brightness of the glowing seam around the joint.' },
    flakes: { default: 90, min: 24, max: 140, about: 'Number of thin light flakes shed from the seam.' },
    drift: { default: 0.9, min: 0.4, max: 1.6, about: 'How fast the shed flakes drift away.' },
    jointSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the joint limbs around the pivot.' },
  },
  variants: {
    snap: {
      about: 'Quick sharp peels snap off a hot seam in a bright burst of flakes.',
      params: { peels: 11, peelTime: 0.5, curl: 0.82, film: 0.34, reach: 1.15, flakes: 110, seam: 1.1 },
      speed: 1.25,
    },
    drape: {
      about: 'A few slow wide peels roll lazily away from a cool dim seam.',
      params: { peels: 4, peelTime: 1.35, curl: 0.22, film: 0.95, reach: 1.3, flakes: 38, drift: 0.5, seam: 0.45 },
      speed: 0.85,
    },
    shimmer: {
      about: 'Pale gold light sheds a dense drift of fine flakes from a bright seam.',
      colors: ['#ffe9a8', '#c98f3a', '#fffbe8'],
      params: { peels: 9, film: 0.4, flakes: 140, drift: 1.4, seam: 1, curl: 0.7 },
    },
    bare: {
      about: 'Light peeling off a joint with no limbs, to layer over your own model.',
      objects: false,
      params: { peels: 8, seam: 0.95, flakes: 84 },
    },
    filmEdge: {
      about: 'A thin clear film lifts and curls off the seam while its bright edge catches the light.',
      colors: { primary: '#cfeeff', secondary: '#5b86cf', accent: '#fffbe6' },
      glow: 1.8,
      params: { peels: 7, film: 0.3, reach: 1.5, curl: 0.38, peelTime: 1.1, seam: 0.6, flakes: 36, drift: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
