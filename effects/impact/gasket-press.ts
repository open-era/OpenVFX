import { defineEffect } from '../../core/index.ts';
import { sealArcSlice, sealFoot, sealPane, sealRubber } from '../../shapes/gasket-press.ts';

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'impact.gasket-press',
  title: 'Rubber gasket against glass',
  category: 'impact',
  use: 'Place at the centre of a glass seat as a rubber seal touches down, flattens and beds in.',
  find: {
    en: ['rubber gasket compressing against glass', 'squash O-ring', 'window seal flattening', 'rubber seal seating on pane', 'pressure contact imprint'],
    zh: ['橡胶垫圈压在玻璃上', '密封圈压扁', '玻璃密封垫', '橡胶圈受压变形'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: 1.5,
  extent: 1.65,
  extentMax: 2.12,
  kind: 'rings',
  objects: ['glass'],
  params: {
    size: { default: 1.6, min: 1.15, max: 2.05, about: 'Half-size of the glass and seal assembly in units.' },
    depth: { default: 0.51, min: 0.38, max: 0.66, about: 'Foreshortening of the glass and the circular seal.' },
    gauge: { default: 0.102, min: 0.074, max: 0.13, about: 'Half-width of the uncompressed rubber section relative to the pane.' },
    height: { default: 0.23, min: 0.16, max: 0.29, about: 'Free height of the rubber wall relative to the pane.' },
    squeeze: { default: 0.67, min: 0.36, max: 0.79, about: 'Fraction of the free height lost under load.' },
    pressTime: { default: 0.34, min: 0.16, max: 0.52, about: 'Seconds from first contact to maximum compression.' },
    bevel: { default: 0.05, min: 0.022, max: 0.092, about: 'Thickness of the exposed edge of the glass.' },
  },
  variants: {
    quickSeat: { about: 'A thin small seal seats with a quick, shallow push.', scale: 0.8, speed: 1.3, params: { gauge: 0.075, height: 0.17, pressTime: 0.17, squeeze: 0.44 } },
    heavyClamp: { about: 'A wide seal compresses slowly against thick safety glass.', params: { gauge: 0.13, height: 0.29, bevel: 0.09, pressTime: 0.5, squeeze: 0.78, depth: 0.39 } },
    bareSeal: { about: 'Show the ring and pressure line over an existing window viewed from above.', parts: { glass: { off: true } }, params: { depth: 0.66, gauge: 0.09, squeeze: 0.74 } },
  },
  build(fx) {
    const { size, depth, gauge, height, squeeze, pressTime, bevel } = fx.p as Record<
      'size' | 'depth' | 'gauge' | 'height' | 'squeeze' | 'pressTime' | 'bevel', number>;
    const shine = fx.rand.range(-0.095, 0.095);
    const calm = fx.reduced;
    const reach = size * Math.sqrt(fx.intensity);
    const touch = 0.36;
    const contactWidth = (u: number) => {
      const pressure = load(u) / squeeze;
      const lip = Math.min(0.048, 0.32 * spread(u));
      return smooth((u - 0.21) / 0.08) * (spread(u) * (0.68 + 0.32 * pressure) + lip * pressure);
    };
    const span = (u: number) => reach * smooth(u / 0.12) * (1 - smooth((u - 0.74) / 0.23));
    const gap = (u: number) => (calm ? 0.038 : 0.19) * (1 - smooth((u - 0.08) / 0.16));
    const load = (u: number) => {
      const t = (u * fx.duration - touch) / pressTime;
      return squeeze * (smooth(t) - (calm ? 0 : 0.12 * smooth((t - 1) / 0.32) - 0.045 * smooth((t - 1.32) / 0.31)));
    };
    const radius = (u: number) => 0.465 + 0.047 * load(u);
    const spread = (u: number) => gauge * (1 + 0.78 * load(u));

    // ---- 3D staging: the rubber gasket is a real solid ring lying on the glass, built as radial arc blocks
    // placed around the ring by fx.mesh. The painted glass, contact imprint and rubber drawing stay exactly as
    // before and lie on the ground plane as the printed faces of the scene; flat 2D hosts draw a solid's cutout,
    // so the blocks and the ballistic descent are solved to stay inside the painted rubber band every frame
    // (the see-through glass and the bore stay untouched).
    const COPIES = 16;
    const HALF_ARC = Math.PI / COPIES + 0.04;
    const COS_ARC = Math.cos(HALF_ARC);
    const radiusMax = 0.465 + 0.047 * squeeze;
    // Flat hosts always squash a ground ring's depth by 0.5 while the painted ellipse uses `depth`: solve the
    // radial band that stays inside the painted ring's body for any `depth` param and variant.
    const minK = Math.min(1, 0.5 / depth);
    const maxK = Math.max(1, 0.5 / depth);
    const margin = 0.012 / depth;
    const aLo = (0.465 - gauge + margin) / (0.465 * minK);
    const aHi = (0.465 + gauge - margin) / (0.465 * maxK);
    const ringMid = 0.5 * (aLo + aHi);
    const ringThick = Math.max(0.02, 0.5 * (aHi - aLo) - 0.012);
    const ringRadius = ringMid - COS_ARC + 1;
    // Tallest solid wall that stays inside the painted band at full compression (below the bore lens at the
    // near rim, under the capsule top at the far rim), with a small safety share.
    const spreadMax = gauge * (1 + 0.78 * squeeze);
    const heightMin = height * (1 - squeeze);
    const inner = radiusMax * (ringMid - ringThick);
    const outer = radiusMax * (ringMid + ringThick);
    const hNear = (heightMin - depth * (radiusMax - spreadMax) - margin + 0.5 * inner) / (0.866 * radiusMax);
    const hFar = (heightMin + depth * (radiusMax + spreadMax) - margin - 0.5 * outer) / (0.866 * radiusMax);
    const ringHeight = Math.max(0.05, 0.9 * Math.min(hNear, hFar));
    const ringSlice = sealArcSlice(1, ringThick, ringHeight, HALF_ARC, 2);
    // The painted rubber face's descent is the root-mean-square of two smooth steps; each ballistic mesh layer
    // is a quadratic in effect time, so the descent is split into three consecutive layers that match the
    // painted gap to under 0.01 of the shape's half-size. Constants are (a, b, c) of a + b*T + c*T^2 in T.
    const descent: readonly (readonly [number, number, number, number, number])[] = [
      [0, 0.10, -0.026, 1.3682, 9.6187],
      [0.10, 0.11, -0.3904, 8.6557, -26.81895],
      [0.21, 0.15, 1.0607, -5.1641, 6.0855],
    ];
    const calmK = calm ? 0.2 : 1;
    const reachK = reach / 1.6;
    const shell: 'ink' = 'ink';
    const shellAlpha = fx.look.backdrop === 'light' ? 0.04 : 1;
    const ringAt = (at: number, dur: number, a: number, b: number, c: number, alpha?: (u: number) => number) => {
      fx.mesh({
        name: 'rubber', at, dur, geometry: ringSlice, count: COPIES, variation: 0,
        size: (u: number) => radius((at + u * dur) / fx.duration) * span((at + u * dur) / fx.duration),
        radius: (u: number) => ringRadius * radius((at + u * dur) / fx.duration) * span((at + u * dur) / fx.duration),
        pos: [0, 0, calmK * reachK * (a + b * at + c * at * at)],
        lift: calmK * reachK * (b + 2 * c * at),
        gravity: calmK * reachK * (-2 * c),
        drag: 0, rot: 0, tilt: 0, spin: 0, speed: 0,
        color: shell, color2: shell, color3: 'primary',
        rim: 0.85, emissive: 0.04, alpha: alpha ?? 1, fallback: 'none',
      });
    };
    for (const [at, dur, a, b, c] of descent) {
      ringAt(at, dur, a, b, c, at === 0 ? (u: number) => Math.max(0, Math.min(1, (u - 0.28) / 0.14)) : undefined);
    }
    ringAt(touch, fx.duration - touch, 0, 0, 0);
    fx.shape(sealPane, {
      name: 'glass', space: 'ground', size: span, dur: fx.duration, pos: [0, 0, 0.001],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { depth, bevel, shine, slide: u => (calm ? 0 : 0.12) * load(u) },
    });
    fx.shape(sealFoot, {
      name: 'contact', space: 'ground', size: span, dur: fx.duration, pos: [0, 0, 0.002],
      color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
      p: { depth, radius, load: u => load(u) / squeeze, spread: contactWidth },
    });
    fx.shape(sealRubber, {
      name: 'rubber', space: 'ground', size: span, dur: fx.duration,
      pos: (u: number): [number, number, number] => [0, gap(u) * span(u), -0.03],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { depth, radius, spread, load, shine, height: u => height * (1 - load(u)) },
    });
    fx.feel({ at: touch, shake: 0.044 * squeeze });
    fx.sound('hit', { at: touch, pitch: 0.66, volume: 0.32 });
  },
});
