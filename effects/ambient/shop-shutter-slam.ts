import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { shopShutterFace } from '../../shapes/shop-shutter-slam.ts';

type Param =
  | 'dropTime'
  | 'span'
  | 'slats'
  | 'rattle'
  | 'echoes'
  | 'echoGap'
  | 'ringReach'
  | 'dustPuffs'
  | 'puff'
  | 'grit'
  | 'speed'
  | 'rattleTime';

/** The whole play, in seconds. */
const DURATION = 2.25;
/** Length of the contact seam ribbon, in seconds. */
const SEAM_DUR = 0.46;
/** Longest life of one floor reverberation ring, in seconds. */
const RING_DUR = 0.72;
/** The face shape keeps its drawn body inside 75% of its quad so the soft edge fades before the quad border. */
const FACE_SCALE = 1 / (0.76 * 0.99);

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** A closed batch of axis-aligned boxes as one indexed solid; local axes are right, away and up. */
function boxMesh(boxes: Box[]): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => {
    const base = positions.length / 3;
    for (const v of [a, b, c, d]) positions.push(v[0], v[1], v[2]);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  for (const { x0, x1, y0, y1, z0, z1 } of boxes) {
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
    quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]);
    quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]);
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
  }
  return { kind: 'custom', positions, indices };
}

/** The corrugated roller-shutter curtain with its bottom rail, bottom edge resting at z = 0. */
function curtainSolid(span: number, slats: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const halfW = 0.95 * span;
  const H = 2.12 * span;
  const T = 0.075 * span;
  const railH = 0.13 * span;
  const topH = 0.07 * span;
  const n = Math.max(2, Math.round(slats));
  const boxes: Box[] = [];
  // Recessed backing sheet that shows through the grooves between slats.
  boxes.push({ x0: -halfW, x1: halfW, y0: -T * 0.32, y1: T * 0.32, z0: railH * 0.5, z1: H - topH * 0.5 });
  const zStart = railH + 0.012 * span;
  const zEnd = H - topH - 0.012 * span;
  const pitch = (zEnd - zStart) / n;
  const gapZ = Math.min(0.014 * span, pitch * 0.22);
  for (let i = 0; i < n; i++) {
    const z0 = zStart + i * pitch + gapZ * 0.5;
    const z1 = zStart + (i + 1) * pitch - gapZ * 0.5;
    const bulge = T * (i % 2 === 0 ? 1.0 : 0.72);
    boxes.push({ x0: -halfW, x1: halfW, y0: -bulge, y1: bulge, z0, z1 });
  }
  boxes.push({ x0: -halfW - 0.045 * span, x1: halfW + 0.045 * span, y0: -T * 1.15, y1: T * 1.15, z0: 0, z1: railH });
  boxes.push({ x0: -halfW - 0.02 * span, x1: halfW + 0.02 * span, y0: -T * 1.05, y1: T * 1.05, z0: H - topH, z1: H });
  return boxMesh(boxes);
}

/** The fixed shopfront shutter frame parts, each a separate solid so its flat silhouette stays a bar. */
function frameParts(span: number): {
  left: { kind: 'custom'; positions: number[]; indices: number[] };
  right: { kind: 'custom'; positions: number[]; indices: number[] };
  hood: { kind: 'custom'; positions: number[]; indices: number[] };
} {
  const halfW = 0.95 * span;
  const H = 2.12 * span;
  const T = 0.075 * span;
  const top = H + 1.25 * span + 0.06 * span;
  return {
    left: boxMesh([{ x0: -halfW - 0.15 * span, x1: -halfW - 0.035 * span, y0: -T * 1.2, y1: T * 1.2, z0: 0, z1: top - 0.01 * span }]),
    right: boxMesh([{ x0: halfW + 0.035 * span, x1: halfW + 0.15 * span, y0: -T * 1.2, y1: T * 1.2, z0: 0, z1: top - 0.01 * span }]),
    hood: boxMesh([{ x0: -halfW - 0.2 * span, x1: halfW + 0.2 * span, y0: -T * 2.0, y1: T * 2.0, z0: H - 0.02 * span, z1: top }]),
  };
}

/** Shared builder for the full and the calm (reduced motion) version. */
function draw(calm: boolean) {
  return (fx: Fx<Param>): void => {
    const { dropTime, span, slats, rattle, echoes, echoGap, ringReach, dustPuffs, puff, grit, speed, rattleTime } = fx.p;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const calmK = calm ? 0.28 : 1;
    const kick = speed * k * (calm ? 0.75 : 1);
    const slam = Math.min(D * 0.45, Math.max(0.08, dropTime));
    const gap = Math.max(0.05, echoGap);
    const halfW = 0.95 * span;
    const H = 2.12 * span;
    const startGap = 1.25 * span;
    const tauD = Math.max(0.1, rattleTime * 0.42);
    const fadeStart = D - 0.36;
    const fadeSpan = 0.24;
    const frame = frameParts(span);

    const tOf = (u: number): number => u * D;
    const shrink = (u: number): number => 1 - ease.inCubic(clamp01((tOf(u) - fadeStart) / fadeSpan));

    // The bottom rail height above the floor: an accelerating fall, then damped bouncing hops to rest.
    const bottomAt = (u: number): number => {
      const t = tOf(u);
      if (t < slam) {
        const q = clamp01(t / slam);
        return startGap * (1 - q * q);
      }
      const tau = t - slam;
      const env = clamp01((rattleTime - tau) / 0.12);
      return rattle * span * 1.1 * calmK * Math.exp(-tau / tauD) * Math.abs(Math.sin(Math.PI * tau / gap)) * env;
    };
    // Sideways shiver and rocking of the hanging curtain while the slats rattle.
    const shakeAt = (u: number): number => {
      const t = tOf(u);
      if (t <= slam) return 0;
      const tau = t - slam;
      const env = clamp01((rattleTime - tau) / 0.14);
      return rattle * span * 0.6 * calmK * Math.exp(-tau / (tauD * 0.85)) * env * Math.sin(TAU * tau / (gap * 1.35));
    };
    const tiltAt = (u: number): number => {
      const t = tOf(u);
      if (t <= slam) return 0;
      const tau = t - slam;
      const env = clamp01((rattleTime - tau) / 0.14);
      return rattle * 0.8 * calmK * Math.exp(-tau / tauD) * env * Math.sin(TAU * tau / (gap * 1.35));
    };
    // Decaying beat pulse on each floor contact of the rattle.
    const beatAt = (t: number): number => {
      if (t <= slam) return 0;
      const tau = t - slam;
      const env = clamp01((rattleTime - tau) / 0.12);
      return clamp01(Math.exp(-tau / tauD) * env * (0.4 + 0.6 * (0.5 + 0.5 * Math.cos(TAU * tau / gap))));
    };

    // 1. The roller shutter curtain: drops from inside the top hood, slams the floor, then hops and rocks.
    fx.mesh({
      name: 'shutter', geometry: curtainSolid(span, slats), dur: D, size: shrink,
      pos: (u): Vec3 => [shakeAt(u), 0, bottomAt(u)],
      tilt: tiltAt,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.08, fallback: 'none',
    });
    // 1b. The corrugated face of the curtain: slat grooves, lit tops and the bottom rail, in the shutter plane.
    fx.shape(shopShutterFace, {
      name: 'shutter', facing: 'upright', dur: D,
      pos: (u): Vec3 => [shakeAt(u), bottomAt(u) + 0.5 * H * shrink(u), 0.1 * span],
      size: [(u: number): number => halfW * shrink(u) * FACE_SCALE, (u: number): number => 0.5 * H * shrink(u) * FACE_SCALE],
      color: 'primary', color2: 'accent', color3: 'secondary',
      p: { bands: Math.max(2, Math.round(slats)), rail: 0.13, beat: u => beatAt(tOf(u)) },
    });

    // 2. The fixed shopfront frame: two side guide rails and the roller hood the curtain drops out of.
    for (const part of [frame.left, frame.right]) {
      fx.mesh({
        name: 'frame', geometry: part, dur: D, size: shrink, pos: [0, 0, 0],
        color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.5, emissive: 0.05, fallback: 'none',
      });
    }
    fx.mesh({
      name: 'frame', geometry: frame.hood, dur: D, size: shrink, pos: [0, 0, 0],
      color: 'accent', color2: 'secondary', color3: 'primary',
      rim: 0.62, emissive: 0.08, fallback: 'none',
    });

    // 3. Ground shock ring and its decaying reverberation echoes, one per rattle beat.
    const nEcho = Math.max(1, Math.round(echoes));
    const ringDur = Math.min(RING_DUR, Math.max(0.2, D - slam - 0.1));
    for (let i = 0; i < nEcho; i++) {
      const main = i === 0;
      const reach = ringReach * (1 - 0.1 * i);
      fx.shape(ring, {
        name: 'echo', space: 'ground', at: slam + i * gap, dur: ringDur,
        size: [reach * k, reach * k],
        color: main ? 'primary' : i % 2 === 1 ? 'accent' : 'secondary',
        color2: main ? 'core' : 'primary',
        alpha: keys([0, 0], [0.05, main ? 1 : 0.82], [0.4, main ? 0.64 : 0.46], [1, 0]),
        glow: main ? 0.55 : 0.35,
        p: { radius: ramp(0.1, 0.9, ease.outCubic), width: keys([0, 0.34], [0.25, 0.15], [1, 0.02]), bloom: 1 },
      });
    }

    // 4. The dust cloud rolling out from under the bottom rail, a thick upright volume.
    const dustDur = Math.max(0.45, D - slam - 0.12);
    fx.volume({
      name: 'dust', material: 'earth', fallback: billow, at: slam, dur: dustDur,
      pos: (u): [number, number] => [0, (0.12 + 0.18 * ease.outCubic(u)) * span],
      size: u => puff * k * span * (0.5 + 0.9 * ease.outCubic(u)),
      thickness: 0.85, density: 1.05, turbulence: 1, flow: 0.6,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      alpha: keys([0, 0], [0.07, 0.74], [0.55, 0.6], [1, 0]),
      p: { age: u => u, light: keys([0, 2.4], [0.45, 1.7], [1, 0.75]), relief: 1 },
    });

    // 5. Dust puffs kicked out sideways and toward the viewer in 3D from under the rail.
    const sideCount = Math.max(1, Math.round(dustPuffs * 0.34 * fx.intensity));
    for (const side of [-1, 1] as const) {
      const dir = side === 1 ? 0 : Math.PI;
      const lean = fx.rand.range(-0.09, 0.09);
      const load = fx.rand.range(0.9, 1.1);
      fx.field({
        name: 'dust', sprite: 'puff', at: slam, emit: 0.14,
        count: sideCount, life: [0.5, 0.98],
        from3d: { shape: 'box', w: 0.22 * span, h: 0.16 * span, d: 0.24 * span, at: [side * 0.72 * halfW, 0.11 * span, 0.05 * span] },
        dir: dir + side * lean, spread: 1.05, tilt: 0.42,
        speed: [kick * 0.3, kick * load],
        gravity: -0.45, drag: 2.3, dragZ: 1.9,
        flow: { strength: 0.22, scale: 0.62, scroll: 1.2, z: 0.24 },
        size: [puff * 0.46 * k, puff * (flat ? 1.05 : 1.4) * k],
        sizeOver: keys([0, 0.16], [0.16, 0.66], [0.42, 1], [0.72, 0.9], [1, 0]),
        alphaOver: keys([0, 0], [0.08, 0.92], [0.55, 0.7], [1, 0]),
        color: ['secondary', 'primary', 'core'], glow: 0,
      });
    }
    fx.field({
      name: 'dust', sprite: 'puff', at: slam, emit: 0.16,
      count: Math.max(1, Math.round(dustPuffs * 0.3 * fx.intensity)),
      life: [0.52, 1.0],
      from3d: { shape: 'box', w: 1.5 * halfW, h: 0.16 * span, d: 0.16 * span, at: [0, 0.1 * span, 0.08 * span] },
      dir: Math.PI / 2, spread: 0.55, tilt: 1.12,
      speed: [kick * 0.25, kick * 0.8],
      gravity: -0.5, drag: 2.4, dragZ: 1.8,
      flow: { strength: 0.2, scale: 0.58, scroll: 1.1, z: -0.12 },
      size: [puff * 0.46 * k, puff * (flat ? 1.05 : 1.4) * k],
      sizeOver: keys([0, 0.16], [0.16, 0.66], [0.42, 1], [0.72, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 0.92], [0.55, 0.7], [1, 0]),
      color: ['secondary', 'primary', 'core'], glow: 0,
    });

    // 6. Grit shaken loose from the slats and face of the curtain, falling in 3D.
    fx.field({
      name: 'grit', sprite: 'mote', at: slam, emit: 0.14,
      count: Math.max(1, Math.round(grit * fx.intensity)),
      life: [0.3, 0.68],
      from3d: { shape: 'box', w: 1.74 * halfW, h: 1.7 * span, d: 0.14 * span, at: [0, 1.0 * span, 0.05 * span] },
      dir: 0, spread: TAU, tilt: 0.28,
      speed: [kick * 0.2, kick * 0.62],
      gravity: 4.4, drag: 1.6,
      size: [0.032 * k, 0.072 * k],
      sizeOver: keys([0, 0.5], [0.22, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 0.95], [0.6, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.15,
    });

    // 7. The bright contact seam along the floor edge, pulsing with each rattle beat.
    fx.ribbon({
      name: 'seam', at: slam, dur: SEAM_DUR,
      path: (s, u): Vec3 => [
        (s - 0.5) * (2 * halfW + 0.12 * span),
        (0.045 + 0.055 * Math.sin(Math.PI * u)) * span,
        0.11 * span,
      ],
      head: ramp(0.12, 1, ease.outCubic),
      width: u => (0.07 + 0.1 * beatAt(slam + u * SEAM_DUR)) * span * k,
      taper: s => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)),
      color: ['core', 'primary', 'accent'],
      alpha: u => clamp01((1 - u) / 0.25) * (0.25 + 0.75 * beatAt(slam + u * SEAM_DUR)),
      glow: 0.7, segments: 12,
    });

    // The fall whoosh, the slam, the metal ring and the decaying rattle ticks.
    fx.sound('whoosh', { at: Math.max(0, slam - 0.16), pitch: 0.85, volume: 0.3 });
    fx.sound('heavy', { at: slam, pitch: 0.72, volume: 0.78 });
    fx.sound('boom', { at: slam + 0.015, pitch: 0.68, volume: 0.45 });
    for (let i = 0; i < nEcho; i++) {
      fx.sound('click', { at: slam + i * gap, pitch: 0.82 - 0.04 * i, volume: 0.34 / (1 + 0.45 * i) });
    }
    fx.feel({ at: slam, shake: 0.14, hitstop: 10 });
  };
}

export default defineEffect<Param>({
  id: 'ambient.shop-shutter-slam',
  title: 'Shop shutter slam',
  category: 'ambient',
  use: 'Place at a shopfront when its roller shutter drops, slams shut on the floor and reverberates with rattling slats, kicked dust and echoing shock rings.',
  find: {
    en: ['shop shutter drops and reverberates', 'shop shutter slam', 'roller shutter slams shut', 'metal shutter drops and rattles', 'shutter reverberates echo'],
    zh: ['店铺卷帘门砸下', '卷帘门落下回响', '卷帘门砰地关上', '铁卷门下落震动', '商店卷帘门摔落'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  extentMax: 3.9,
  center: [0, 0.65],
  kind: 'rings',
  objects: ['shutter', 'frame'],
  params: {
    dropTime: { default: 0.36, min: 0.2, max: 0.55, about: 'Seconds the shutter falls before it hits the floor.' },
    span: { default: 1, min: 0.82, max: 1.2, about: 'Overall size of the shutter, its frame and the dust it throws.' },
    slats: { default: 8, min: 4, max: 14, about: 'Number of corrugated slats on the shutter curtain.' },
    rattle: { default: 0.15, min: 0.05, max: 0.28, about: 'Height in units of the bouncing and rocking after the slam.' },
    echoes: { default: 3, min: 1, max: 4, about: 'Number of floor reverberation rings rolled out after contact.' },
    echoGap: { default: 0.13, min: 0.07, max: 0.2, about: 'Seconds between each rattle beat and its echo ring.' },
    ringReach: { default: 1.9, min: 1.2, max: 2.6, about: 'Reach of the first shock ring on the floor, in units.' },
    dustPuffs: { default: 30, min: 8, max: 38, about: 'How many dust puffs are kicked out along the floor.' },
    puff: { default: 0.5, min: 0.32, max: 0.64, about: 'Half size of the dust cloud and its puffs, in units.' },
    grit: { default: 30, min: 10, max: 56, about: 'How many grit grains are shaken loose from the slats.' },
    speed: { default: 3.6, min: 2.2, max: 4.8, about: 'Speed the dust and grit fly out from the shutter, in units per second.' },
    rattleTime: { default: 0.56, min: 0.28, max: 0.78, about: 'Seconds the slats keep hopping and rocking after contact.' },
  },
  variants: {
    heavySteel: {
      about: 'A slow heavy steel curtain drops hard with a long deep rattle, wide dust and four echoing rings.',
      colors: ['#b9c4cf', '#434d58', '#ffcf87', '#fff8ee'],
      params: { dropTime: 0.5, span: 1.16, slats: 12, rattle: 0.24, echoes: 4, echoGap: 0.17, ringReach: 2.5, dustPuffs: 36, puff: 0.62, grit: 54, speed: 4.7, rattleTime: 0.74 },
    },
    snapShut: {
      about: 'A small quick shutter snaps down with a short sharp rattle and two tight rings.',
      params: { dropTime: 0.21, span: 0.86, slats: 6, rattle: 0.08, echoes: 2, echoGap: 0.08, ringReach: 1.35, dustPuffs: 14, puff: 0.36, grit: 16, speed: 2.6, rattleTime: 0.3 },
    },
    dustyRack: {
      about: 'A grimy shutter throws out a thick dust cloud and heavy grit while the echo stays short.',
      colors: ['#d8b98a', '#6b4a2e', '#ffd89a', '#fff6e6'],
      params: { dropTime: 0.4, slats: 6, rattle: 0.12, echoes: 1, ringReach: 1.4, dustPuffs: 38, puff: 0.64, grit: 56, speed: 4.4, rattleTime: 0.62 },
    },
    bareSlam: {
      about: 'The slam, dust, grit and echoing rings alone, for a shopfront the game draws itself.',
      parts: { shutter: { off: true }, frame: { off: true } },
      params: { echoes: 4, echoGap: 0.15, dustPuffs: 32 },
    },
  },
  build: draw(false),
  reduced: draw(true),
});
