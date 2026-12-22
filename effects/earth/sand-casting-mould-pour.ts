import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { benchPlank, flaskHalf, locatingPins, partingSeam } from '../../shapes/earth-sand-casting-mould-pour.ts';

// Match the 30-degree virtual camera elevation used for fx.mesh silhouettes in flat 2D hosts.
const TAN15 = 0.2679491924311227;

function flaskOutline(fw: number, halfH: number, side: 1 | -1): Vec2[] {
  const bw = fw * 0.88;
  const lugW = fw * 1.04;
  const lugY0 = side > 0 ? -halfH * 0.92 : halfH * 0.14;
  const lugY1 = side > 0 ? -halfH * 0.14 : halfH * 0.92;
  const ch = Math.min(0.05, halfH * 0.16);
  const pts: Vec2[] = [
    [-bw + ch, -halfH],
    [bw - ch, -halfH],
    [bw, -halfH + ch],
    [bw, lugY0],
    [lugW, lugY0],
    [lugW, lugY1],
    [bw, lugY1],
    [bw, halfH - ch],
    [bw - ch, halfH],
    [-bw + ch, halfH],
    [-bw, halfH - ch],
    [-bw, lugY1],
    [-lugW, lugY1],
    [-lugW, lugY0],
    [-bw, lugY0],
    [-bw, -halfH + ch],
  ];
  return pts;
}

function pinProfile(pinH: number): Vec2[] {
  return [
    [0, -pinH * 0.48],
    [0.16, -pinH * 0.48],
    [0.16, -pinH * 0.26],
    [0.095, -pinH * 0.22],
    [0.088, pinH * 0.34],
    [0.058, pinH * 0.5],
    [0, pinH * 0.52],
  ];
}

type Param =
  | 'liftGap'
  | 'pinGlint'
  | 'sandPuffCount'
  | 'flaskWidth'
  | 'puffRise'
  | 'grainCount'
  | 'sandSize'
  | 'liftSpeed';

/**
 * Cope and drag wooden foundry flask halves resting on a bench in a sand shed, joined by
 * iron locating pins: as the moulder lifts the cope clear of the pins, a fine puff of parting
 * sand rises from the joint and settles back onto the drag. `calm` is the reduced-motion version.
 */
function mouldPour(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const fw = fx.p.flaskWidth * k;
  const liftGap = fx.p.liftGap * k;
  const glint = fx.p.pinGlint;
  const puffRise = fx.p.puffRise;
  const sandScale = fx.p.sandSize * k;
  const speed = fx.p.liftSpeed;
  // Temper chunk enlargement on large sand puffs in flat themes, and give soft themes a plush billow.
  const puffChunk = (fx.look.edge > 0.2 ? 1.35 : 1.0) / Math.sqrt(fx.look.chunk);

  // Timing beats (all inside 1.48 s duration, closing cleanly to zero before 1.38 s):
  const liftStart = 0.12;
  const liftSpan = Math.min(0.68, Math.max(0.24, 0.44 / speed));
  const liftEnd = liftStart + liftSpan;
  const dur = fx.duration;

  // Height of each sturdy wooden flask half; bench rests on z = 0, parting joint sits at y = stand.
  const halfH = 0.40 * k;
  const benchH = 0.18 * k;
  const stand = benchH + 2 * halfH + 0.02 * k;
  const dragY = stand - halfH - 0.02 * k;
  const copeBaseY = stand + halfH + 0.02 * k;
  const pinX = fw * 0.96;
  const zMid = -stand * TAN15;
  const flat = fx.look.solid > 0;
  const flaskDepth = 0.88 * k;
  const bevel = Math.min(0.026 * k, halfH * 0.12);

  // Crisp entry ease; exit uses alpha in soft themes and a clean shrink in flat themes (no ghosting).
  const flaskLifeScale = (u: number): number => (u < 0.07 ? 0.86 + 0.14 * ease.outCubic(u / 0.07) : 1);
  const flaskClose = keys([0, 0], [0.06, 1], [0.84, 1], [0.96, 0], [1, 0]);
  const flaskAlpha = flat ? 1 : flaskClose;
  const flaskMeshSize = (u: number): number => flaskLifeScale(u) * (flat ? flaskClose(u) : 1);

  // 1. Sturdy wooden sand-shed workbench sill directly beneath the drag flask on z = 0.
  const benchY = benchH / 2;
  const benchOutline: Vec2[] = [
    [-fw * 1.18, -benchH / 2],
    [fw * 1.18, -benchH / 2],
    [fw * 1.18, benchH / 2],
    [-fw * 1.18, benchH / 2],
  ];
  fx.mesh({
    name: 'drag',
    geometry: { kind: 'extrude', outline: benchOutline, depth: 1.08 * k, bevel: Math.min(0.022 * k, benchH * 0.2) },
    at: 0,
    dur: dur * 0.90,
    pos: [0, benchY * TAN15, benchY],
    size: flaskMeshSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flaskAlpha,
    emissive: 0.28,
    rim: 0.65,
    fallback: {
      shape: benchPlank,
      spec: {
        at: 0,
        dur: dur * 0.90,
        pos: [0, benchY],
        size: [(u) => fw * 1.18 * flaskLifeScale(u), (u) => 0.16 * k * flaskLifeScale(u)],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        alpha: flaskClose,
        glow: 0.22,
        p: { width: 0.90, thickness: 0.56, dust: 0.65, bloom: 0.38 },
      },
    },
  });

  // 2. Lower extruded wooden drag flask resting on the bench.
  fx.mesh({
    name: 'drag',
    geometry: { kind: 'extrude', outline: flaskOutline(fw, halfH, -1), depth: flaskDepth, bevel },
    at: 0,
    dur: dur * 0.90,
    pos: [0, dragY * TAN15, dragY],
    size: flaskMeshSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: flaskAlpha,
    emissive: 0.34,
    rim: 0.72,
    fallback: {
      shape: flaskHalf,
      spec: {
        at: 0,
        dur: dur * 0.90,
        pos: [0, dragY],
        size: [(u) => fw * 1.22 * flaskLifeScale(u), (u) => halfH * 1.14 * 1.22 * flaskLifeScale(u)],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        alpha: flaskClose,
        glow: 0.30,
        p: {
          half: -1,
          sand: (u) => {
            const t = u * dur * 0.90;
            return t <= liftStart ? 0.14 : Math.min(1, 0.14 + 0.86 * ease.outCubic((t - liftStart) / liftSpan));
          },
          wood: 0.55,
          bloom: 0.48,
        },
      },
    },
  });

  // 3. Paired turned iron locating pins (count: 2, variation: 0) flanking the flask on the drag lugs.
  const pinH = halfH * 1.28 + Math.min(liftGap * 0.42, 0.44 * k);
  const pinY = dragY + halfH * 0.88;
  fx.mesh({
    name: 'pins',
    geometry: { kind: 'lathe', profile: pinProfile(pinH), segments: 12 },
    at: 0,
    dur: dur * 0.89,
    count: 2,
    variation: 0,
    radius: pinX,
    pos: [0, pinY * TAN15, pinY],
    size: flaskMeshSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: flaskAlpha,
    emissive: 0.48,
    rim: 0.82,
    fallback: {
      shape: locatingPins,
      spec: {
        at: 0,
        dur: dur * 0.89,
        pos: [0, dragY + halfH * 0.96],
        size: [(u) => fw * 1.32 * flaskLifeScale(u), (u) => pinH * 1.24 * flaskLifeScale(u)],
        color: 'accent',
        color2: 'core',
        color3: 'secondary',
        alpha: flaskClose,
        glow: 0.68,
        p: {
          span: 0.591,
          height: 0.63,
          radius: 0.11,
          glint: (u) => {
            const t = u * dur * 0.89;
            const peak = liftStart + liftSpan * 0.42;
            const env = Math.exp(-Math.pow((t - peak) / (calm ? 0.32 : 0.22), 2));
            return glint * (0.28 + 0.85 * env);
          },
          slide: (u) => {
            const t = u * dur * 0.89;
            if (t <= liftStart) return 0.08;
            return Math.min(1, 0.08 + 0.88 * ease.outCubic((t - liftStart) / Math.max(liftSpan, 0.1)));
          },
        },
      },
    },
  });

  // 4. Upper extruded wooden cope flask: holds briefly then lifts smoothly clear of the locating pins.
  const copeDur = dur * 0.89;
  const copeOutline = flaskOutline(fw, halfH, 1);
  const copeDrag = 3.2 * speed;
  const copeLiftVel = calm ? liftGap * copeDrag * 0.78 : liftGap * copeDrag;
  const liftTotal = Math.max(0.1, copeDur - liftStart);
  const copePreSize = (u: number): number => flaskMeshSize((u * liftStart) / copeDur);
  const copePostSize = (u: number): number => flaskMeshSize((liftStart + u * liftTotal) / copeDur);
  const copePostAlpha = (u: number): number => (flat ? 1 : flaskClose((liftStart + u * liftTotal) / copeDur));
  fx.mesh({
    name: 'cope',
    geometry: { kind: 'extrude', outline: copeOutline, depth: flaskDepth, bevel },
    at: 0,
    dur: liftStart,
    pos: [0, copeBaseY * TAN15, copeBaseY],
    size: copePreSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (flat ? 1 : flaskClose((u * liftStart) / copeDur)),
    emissive: 0.38,
    rim: 0.76,
    fallback: 'none',
  });
  fx.mesh({
    name: 'cope',
    geometry: { kind: 'extrude', outline: copeOutline, depth: flaskDepth, bevel },
    at: liftStart,
    dur: liftTotal,
    pos: [0, copeBaseY * TAN15, copeBaseY],
    lift: copeLiftVel,
    gravity: 0,
    drag: copeDrag,
    size: copePostSize,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: copePostAlpha,
    emissive: 0.38,
    rim: 0.76,
    fallback: {
      shape: flaskHalf,
      spec: {
        at: 0,
        dur: copeDur,
        pos: (u) => [0, copeBaseY + (u * copeDur <= liftStart ? 0 : liftGap * ease.outCubic(Math.min(1, (u * copeDur - liftStart) / liftSpan)))],
        size: [(u) => fw * 1.22 * flaskLifeScale(u), (u) => halfH * 1.14 * 1.22 * flaskLifeScale(u)],
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: flaskClose,
        glow: 0.38,
        p: { half: 1, sand: 0, wood: 0.65, bloom: 0.52 },
      },
    },
  });

  // 5. Crisp lamp-light specular glints pinned directly to the left and right iron locating pins.
  const glintDur = calm ? 0.50 : 0.36;
  const glintAt = liftStart + liftSpan * 0.14;
  const glintMaxSize = (0.26 + 0.24 * glint) * k;
  const glintRot = fx.rand.range(-0.25, 0.25);
  for (const side of [-1, 1] as const) {
    fx.shape(burst, {
      name: 'pinGlint',
      at: glintAt + (side > 0 ? 0.04 : 0),
      dur: glintDur,
      facing: 'upright',
      pos: (u) => [side * pinX, stand + 0.08 * k + liftGap * 0.30 * ease.outCubic(u), zMid],
      size: (u) => glintMaxSize * (calm ? bump(0.45)(u) : bump(0.28)(u)),
      rot: glintRot + (side > 0 ? 0.18 : -0.18),
      color: 'accent',
      color2: 'core',
      alpha: calm ? keys([0, 0], [0.35, 0.85], [0.75, 0.55], [1, 0]) : keys([0, 0], [0.22, 1], [0.65, 0.72], [1, 0]),
      glow: 0.95,
      p: { spikes: 4, sharp: 2.8, inner: 0.14, jitter: 0.08, radius: 0.92 },
    });
  }

  // 6. Parting-dust seam along the joint between cope and drag + shed lamp light.
  fx.shape(partingSeam, {
    name: 'partingSeam',
    at: liftStart - 0.02,
    dur: 0.66,
    facing: 'upright',
    pos: (u) => [0, stand + 0.02 * k + Math.min(liftGap * 0.22, 0.20 * k) * bump(0.36)(u), zMid],
    size: [fw * 0.88, 0.22 * k],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: keys([0, 0], [0.18, 0.95], [0.56, 0.72], [0.94, 0], [1, 0]),
    glow: 0.72,
    p: {
      width: ramp(0.84, 0.94, ease.outCubic),
      thickness: keys([0, 0.08], [0.22, 0.32], [0.62, 0.18], [1, 0]),
      bow: keys([0, 0], [0.36, Math.min(0.28, 0.12 + liftGap * 0.14)], [1, 0.02]),
      bloom: 0.62,
    },
  });

  fx.light({
    name: 'partingSeam',
    at: liftStart,
    dur: 0.62,
    pos: [0, stand + liftGap * 0.22],
    color: 'accent',
    intensity: keys([0, 0], [0.25, (calm ? 0.9 : 1.4) * (0.65 + 0.35 * glint)], [1, 0]),
    radius: 3.2 * k,
  });

  // 7. Fine parting-sand puff rising gently from the opening joint across the mould depth.
  const puffAt = liftStart + 0.04;
  const puffEmit = Math.min(0.24, liftSpan * 0.45);
  const puffSpeedTop = (calm ? 1.65 : 2.45) * puffRise * k;
  const puffGravity = (calm ? 3.5 : 5.0) * k;

  fx.sprites({
    name: 'sandPuff',
    sprite: 'puff',
    at: puffAt,
    emit: puffEmit,
    count: fx.p.sandPuffCount * n,
    life: [0.62, 0.92],
    depthOffset: (pt) => (pt.r[3]! - 0.5) * flaskDepth * 1.15,
    from: { shape: 'line', from: [-fw * 0.68, stand + 0.02 * k], to: [fw * 0.68, stand + 0.02 * k] },
    dir: Math.PI / 2,
    spread: calm ? 0.65 : 1.05,
    speed: [puffSpeedTop * 0.48, puffSpeedTop],
    drag: calm ? 2.0 : 1.65,
    gravity: puffGravity,
    size: [0.18 * sandScale * puffChunk, 0.31 * sandScale * puffChunk],
    sizeOver: keys([0, 0.35], [0.28, 1.08], [0.72, 0.90], [1, 0.04]),
    rot: [0, 6.28],
    spin: calm ? [-0.4, 0.4] : [-1.2, 1.2],
    wobble: calm ? { amp: 0.02, freq: 1.0 } : { amp: 0.05, freq: 1.8 },
    color: ['core', 'primary', 'primary', 'secondary'],
    alpha: 0.96,
    alphaOver: fade(0.14, 0.32),
    glow: 0.52,
  });

  // 8. Loose parting-sand grains & fine dust motes flicking out across the seam depth.
  if (fx.p.grainCount >= 1) {
    const grainTop = (calm ? 1.90 : 3.00) * puffRise * k;
    const grainGravity = (calm ? 4.3 : 6.3) * k;

    fx.sprites({
      name: 'sandGrains',
      sprite: 'mote',
      at: puffAt + 0.02,
      emit: puffEmit * 0.9,
      count: fx.p.grainCount * 0.65 * n,
      life: [0.54, 0.88],
      depthOffset: (pt) => (pt.r[3]! - 0.5) * flaskDepth * 1.25,
      from: { shape: 'line', from: [-fw * 0.72, stand + 0.03 * k], to: [fw * 0.72, stand + 0.03 * k] },
      dir: Math.PI / 2,
      spread: calm ? 0.85 : 1.35,
      speed: [grainTop * 0.42, grainTop],
      drag: 1.25,
      gravity: grainGravity,
      size: [0.062 * sandScale, 0.105 * sandScale],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.78, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fall(0.55, ease.out),
      glow: 0.78,
    });

    fx.sprites({
      name: 'sandGrains',
      sprite: 'shard',
      at: puffAt + 0.04,
      emit: puffEmit * 0.8,
      count: fx.p.grainCount * 0.35 * n,
      life: [0.48, 0.82],
      depthOffset: (pt) => (pt.r[3]! - 0.5) * flaskDepth * 1.2,
      from: { shape: 'line', from: [-fw * 0.68, stand + 0.01 * k], to: [fw * 0.68, stand + 0.01 * k] },
      dir: Math.PI / 2,
      spread: calm ? 0.75 : 1.25,
      speed: [grainTop * 0.36, grainTop * 0.86],
      drag: 1.1,
      gravity: grainGravity * 1.1,
      size: [0.060 * sandScale, 0.095 * sandScale],
      aspect: [1.1, 1.65],
      rot: [0, 6.28],
      spin: [-2.8, 2.8],
      sizeOver: fall(0.45),
      color: ['accent', 'primary', 'secondary'],
      alphaOver: fall(0.52),
      glow: 0.52,
    });
  }

  // Tactile feel and shed-bench sound cues.
  if (!calm) {
    fx.feel({ at: liftStart, shake: 0.08, hitstop: 25 });
  }
  fx.sound('pop', { at: liftStart, pitch: 0.85, volume: 0.65 });
  fx.sound('whoosh', { at: puffAt, pitch: 0.72, volume: 0.5 });
  fx.sound('sparkle', { at: glintAt, pitch: 1.18, volume: 0.36 });
}

export default defineEffect({
  id: 'earth.sand-casting-mould-pour',
  title: 'Sand Casting Mould Pour',
  category: 'earth',
  source: 'sand-casting-mould-pour/cope-and-drag-flask-pins',
  use: 'Play when opening a wooden foundry sand mould, lifting a pinned crate lid, or parting packed earth seams.',
  find: {
    en: ['sand casting', 'mould pour', 'cope and drag', 'flask pins', 'foundry sand', 'parting dust', 'sand puff'],
    zh: ['砂型铸造', '翻砂模具', '上下砂箱', '定位销', '分型砂尘', '起模扬砂'],
  },
  events: ['chest.open', 'item.drop', 'break.wood'],
  timing: 'once',
  duration: 1.48,
  extent: 2.15,
  extentMax: 3.1,
  center: [0, 1.32],
  elemental: true,
  params: {
    liftGap: {
      default: 0.72,
      min: 0.25,
      max: 1.35,
      about: 'How high the upper wooden cope lifts above the drag in units, opening the parting joint.',
    },
    pinGlint: {
      default: 1.0,
      min: 0.2,
      max: 1.9,
      about: 'Strength and reach of the metallic lamp glint along the iron locating pins as the cope lifts.',
    },
    sandPuffCount: {
      default: 18,
      min: 6,
      max: 38,
      about: 'How many fine parting-sand puffs billow from the joint as the cope lifts.',
    },
    flaskWidth: {
      default: 1.35,
      min: 0.85,
      max: 1.85,
      about: 'Half-width of the wooden cope and drag flask halves in units.',
    },
    puffRise: {
      default: 1.0,
      min: 0.45,
      max: 1.65,
      about: 'How high the fine sand puff lifts into the parting gap before gravity settles it back onto the drag.',
    },
    grainCount: {
      default: 26,
      min: 0,
      max: 56,
      about: 'How many loose sand grains and parting-dust motes flick from the seam and settle back down; 0 for none.',
    },
    sandSize: {
      default: 1.0,
      min: 0.55,
      max: 1.6,
      about: 'Coarseness of the sand puffs and loose settling grains: 0.55 for fine silt, 1.6 for coarse foundry sand.',
    },
    liftSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.6,
      about: 'How briskly the moulder breaks the parting seal and lifts the cope clear of the locating pins.',
    },
  },
  variants: {
    drySand: {
      about: 'Dry ochre parting sand: a brisk, wide lift with a billowing dust cloud and heavy loose grains.',
      colors: ['#e8b86d', '#9e6232', '#ffe08a', '#fff6d6'],
      params: { sandPuffCount: 34, grainCount: 50, puffRise: 1.45, sandSize: 1.3, liftGap: 1.05, liftSpeed: 1.35 },
    },
    heavyIron: {
      about: 'A heavy cast-iron foundry flask: wide dark-steel frames, bright pin glints and a slow, deliberate lift.',
      colors: ['#7d8ca3', '#3e4756', '#7ce7ff', '#f0f8ff'],
      params: { flaskWidth: 1.72, liftGap: 0.52, liftSpeed: 0.62, pinGlint: 1.8, sandPuffCount: 12, grainCount: 16 },
      speed: 0.85,
      shake: 1.6,
    },
    smallBench: {
      about: 'A compact benchtop mould box: narrow flask halves, a quick shallow lift and no parting-seam flare.',
      scale: 0.78,
      params: { flaskWidth: 0.95, liftGap: 0.42, sandPuffCount: 10, sandSize: 0.7, grainCount: 14, pinGlint: 0.6 },
      parts: { partingSeam: { off: true } },
    },
    greenSand: {
      about: 'Damp green moulding sand: moss-tinted clay sand with a sticky parting seam and soft settling puffs.',
      colors: ['#7ea862', '#3f6338', '#d4e87c', '#f5ffd4'],
      params: { liftGap: 0.88, puffRise: 0.72, sandPuffCount: 24, sandSize: 1.25, pinGlint: 1.25, liftSpeed: 0.78 },
    },
  },
  build(fx) {
    mouldPour(fx, false);
  },
  reduced(fx) {
    mouldPour(fx, true);
  },
});
