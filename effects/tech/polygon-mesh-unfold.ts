import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cuboidCrossNet, unfoldWorkGrid } from '../../shapes/tech-polygon-mesh-unfold.ts';

type Params =
  | 'hingeSpeed'
  | 'panelGap'
  | 'edgeGlow'
  | 'meshSize'
  | 'tiltAngle'
  | 'arcWidth'
  | 'vertexSparks'
  | 'dataMotes';

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const hSpeed = fx.p.hingeSpeed;
  const pGap = fx.p.panelGap;
  const eGlow = fx.p.edgeGlow;
  const sc = fx.p.meshSize;
  const tilt = fx.p.tiltAngle;
  const arcW = fx.p.arcWidth;
  const sparksN = Math.round(fx.p.vertexSparks);
  const motesN = Math.round(fx.p.dataMotes);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Unfold timing window responds briskly to hingeSpeed: faster speed opens earlier and holds level longer.
  const openSpan = Math.max(0.16, Math.min(0.36, 0.28 / hSpeed));
  const uStart = 0.12;
  const uFlat = uStart + openSpan;
  const uRefoldStart = Math.max(uFlat + 0.08, 0.72 - openSpan * 0.45);
  const uClosed = Math.min(0.86, uRefoldStart + openSpan * 0.85);

  // Smooth fold curve: 1 = closed 3D cuboid -> 0 = level 6-panel cross net -> 1 = refolded cuboid.
  const foldCurve = (u: number): number => {
    if (u <= uStart) return 1;
    if (u < uFlat) return 1 - ease.inOut((u - uStart) / (uFlat - uStart));
    if (u <= uRefoldStart) return 0;
    if (u < uClosed) return ease.inOut((u - uRefoldStart) / (uClosed - uRefoldStart));
    return 1;
  };

  const meshQuad = 1.82 * sc;
  const padW = 1.62 * sc;
  const padH = 0.68 * sc;
  const padY = -0.26 * sc;

  // 1. Hollow geometric blueprint calibration frame grounding the cuboid and flat cross net.
  fx.shape(unfoldWorkGrid, {
    name: 'tableGrid',
    at: 0,
    dur: 0.96,
    pos: [0, padY],
    size: [
      (u) => padW * (u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.10)),
      (u) => padH * (u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.10)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.38 : 0,
    alpha: flat ? 1 : keys([0, 0.25], [0.10, 0.92], [0.78, 0.88], [0.92, 0]),
    p: {
      open: keys([0, 0.28], [0.09, 1], [0.78, 1], [0.86, 0]),
      glow: keys([0, 0.3], [uFlat, 1.15 * eGlow], [uRefoldStart, 0.82 * eGlow], [0.90, 0]),
    },
  });

  // 2. Crisp geometric settle pulse ring expanding outward when the six panels lock flat into the cross net.
  const settleAt = Math.min(0.44, uFlat * 0.96);
  fx.shape(ring, {
    name: 'settlePulse',
    at: settleAt,
    dur: calm ? 0.24 : 0.28,
    pos: [0, 0],
    size: [1.75 * sc, 0.78 * sc],
    color: 'accent',
    color2: 'primary',
    glow: soft ? 0.56 : 0,
    alpha: flat ? 1 : keys([0, 0.4], [0.18, 0.95], [0.68, 0.45], [0.92, 0]),
    p: {
      radius: ramp(0.20, 0.60, ease.outCubic),
      width: flat
        ? keys([0, 0.16], [0.22, 0.20], [0.56, 0.15], [0.64, 0])
        : keys([0, 0.12], [0.20, 0.16], [0.68, 0.08], [0.90, 0]),
      bloom: soft ? 0.68 : 0,
    },
  });

  // 3. Hero 3D-projected six-face glass-tinted cuboid unfolding into a flat cross of square panels and refolding.
  fx.shape(cuboidCrossNet, {
    name: 'cuboidNet',
    at: 0,
    dur: 0.96,
    pos: [0, 0.04 * sc],
    size: (u) => meshQuad * (u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.10)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.44 : 0,
    alpha: flat ? 1 : keys([0, 0.25], [0.08, 1], [0.78, 1], [0.92, 0]),
    p: {
      open: keys([0, 0.28], [0.09, 1], [0.78, 1], [0.86, 0]),
      fold: calm ? (u) => 0.15 + 0.85 * foldCurve(u) : foldCurve,
      gap: pGap,
      edgeGlow: eGlow,
      tilt,
      yaw: calm ? 0.26 : (u) => 0.32 + Math.sin(u * Math.PI) * 0.22,
    },
  });

  fx.light({
    name: 'cuboidNet',
    at: 0.04,
    dur: 0.88,
    pos: [0, 0.08 * sc],
    color: own('cuboidNet') ? 'primary' : 'accent',
    intensity: keys([0, 0.2], [uFlat, 1.35 * eGlow * k], [uClosed, 0.95 * k], [1, 0]),
    radius: 2.3 * sc,
  });

  // 4. Four cardinal luminous hinge-sweep arcs tracing the outward 90-degree unfold of the cuboid faces.
  const arcDur = Math.max(0.20, Math.min(0.36, openSpan * 1.15));
  const arcHead = ramp(0, 1, ease.outCubic);
  const arcTail = keys([0, 0], [0.28, 0], [0.92, 1]);
  const dirs: readonly [number, number][] = [
    [-1, 0],
    [1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let i = 0; i < dirs.length; i++) {
    const dir = dirs[i];
    if (dir !== undefined) {
      const dx = dir[0];
      const dy = dir[1];
      const liftX = -dy * 0.16 * sc;
      const liftY = dx !== 0 ? 0.24 * sc : 0.14 * sc;
      const reach = (dx !== 0 ? 0.88 : dy < 0 ? 1.12 : 0.78) * sc;
      const arcPath = (s: number, _u: number): [number, number] => {
        const r = 0.28 * sc + s * reach;
        const arch = Math.sin(s * Math.PI) * (calm ? 0.45 : 1);
        return [dx * r + liftX * arch, dy * r * 0.88 + liftY * arch + 0.04 * sc];
      };
      fx.ribbon({
        name: 'hingeArcs',
        at: uStart * 0.92,
        dur: arcDur,
        path: arcPath,
        head: arcHead,
        tail: arcTail,
        width: keys([0, arcW * 0.85], [0.38, arcW * 1.15], [0.86, 0]),
        color: i % 2 === 0
          ? (soft ? ['secondary', 'primary', 'accent'] : ['primary', 'accent'])
          : (soft ? ['accent', 'primary', hot('hingeArcs')] : ['secondary', 'accent']),
        alpha: flat ? 1 : keys([0, 0.3], [0.22, 0.92], [0.82, 0.5], [0.95, 0]),
        glow: soft ? 0.65 : 0,
        segments: 20,
      });
    }
  }

  // 5. Crisp geometric vertex sparks popping off the lit fold hinges as the net unfolds (real downward gravity!).
  const sCount = Math.round(sparksN * k * (calm ? 0.45 : 1));
  if (sCount > 0) {
    fx.sprites({
      name: 'seamSparks',
      at: settleAt * 0.82,
      emit: 0.11,
      sprite: 'spark',
      count: sCount,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: 0.68 * sc, at: [0, 0.04 * sc] },
      spread: 0.8,
      speed: calm ? [0.65, 1.2] : [1.15 * hSpeed, 2.25 * hSpeed],
      drag: 2.2,
      gravity: 1.55,
      rot: 'velocity',
      size: pixel
        ? [0.048 * Math.sqrt(sc), 0.068 * Math.sqrt(sc)]
        : [0.052 * Math.sqrt(sc), 0.084 * Math.sqrt(sc)],
      aspect: flat ? [1.5, 2.2] : [2.2, 3.6],
      sizeOver: keys([0, 0.75], [0.25, 1], [0.76, 0.35], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
      color: [hot('seamSparks'), 'accent', 'primary'],
      glow: soft ? 0.88 : 0,
    });
  }

  // 6. Buoyant wireframe data motes rising off the level unfolded cross sheet (negative real gravity!).
  const mCount = Math.round(motesN * k * (calm ? 0.5 : 1));
  if (mCount > 0) {
    fx.sprites({
      name: 'meshMotes',
      at: settleAt,
      emit: 0.12,
      sprite: 'mote',
      count: mCount,
      life: [0.18, 0.28],
      from: { shape: 'box', w: 1.25 * sc, h: 1.35 * sc, at: [0, 0.02 * sc] },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.25, 0.75],
      drag: 2.0,
      gravity: -1.35,
      size: flat
        ? [0.052 * Math.sqrt(sc), 0.082 * Math.sqrt(sc)]
        : [0.062 * Math.sqrt(sc), 0.105 * Math.sqrt(sc)],
      sizeOver: keys([0, 0.35], [0.28, 1], [0.76, 0.6], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.45, ease.out) }),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.62 : 0,
    });
  }

  // Crisp holographic fold, lock-flat chime and refold audio cues.
  if (!calm) {
    fx.feel({ at: settleAt, shake: 0.05, zoom: 0.014 });
  }
  fx.sound('sweep', { at: uStart * 0.9, pitch: 0.95 + 0.18 * hSpeed, volume: 0.62 });
  fx.sound('sparkle', { at: settleAt, pitch: 1.12, volume: 0.65 });
  fx.sound('pop', { at: uClosed * 0.96, pitch: 0.92, volume: 0.52 });
}

export default defineEffect({
  id: 'tech.polygon-mesh-unfold',
  title: 'Polygon Mesh Unfolding',
  category: 'tech',
  kind: 'peel',
  objects: ['cuboidNet'],
  source: 'polygon-mesh-unfold/cuboid-cross-net-unfold',
  use: 'Play on a hologram table, CAD terminal or sci-fi construct reveal: a glass-tinted 3D cuboid hinges open along glowing wireframe seams into a flat cross net of six square panels, settles level, and refolds closed.',
  find: {
    en: ['polygon', 'mesh unfold', 'cube net', 'cuboid', 'cross net', 'origami', 'wireframe', 'hinge', 'hologram', 'CAD'],
    zh: ['多边形展开', '立方体展开图', '网格折叠', '线框铰链', '全息几何', '十字展开'],
  },
  events: ['ui.select', 'spawn', 'teleport.in'],
  timing: 'once',
  duration: 1.06,
  extent: 2.3,
  extentMax: 3.4,
  elemental: true,
  params: {
    hingeSpeed: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'How briskly the six cuboid faces hinge outward into the flat cross net and refold closed.',
    },
    panelGap: {
      default: 0.024,
      min: 0.005,
      max: 0.06,
      about: 'Seam gap separating adjacent square panels along each fold hinge, in shape units.',
    },
    edgeGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and emphasis of the glowing wireframe fold hinges and polygon triangulation creases.',
    },
    meshSize: {
      default: 1.25,
      min: 0.75,
      max: 1.68,
      about: 'Overall scale of the unfolding 3D cuboid, flat cross net and calibration pad, in units.',
    },
    tiltAngle: {
      default: 0.55,
      min: 0.15,
      max: 0.95,
      about: 'Camera viewing pitch over the cuboid: 0.15 looks nearly flat overhead, 0.95 shows a steep isometric angle.',
    },
    arcWidth: {
      default: 0.08,
      min: 0.03,
      max: 0.16,
      about: 'Thickness of the four luminous hinge-sweep arcs tracing the unfolding face edges, in units.',
    },
    vertexSparks: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Number of crisp geometric hinge sparks bursting off the fold seams on unfold; 0 for none.',
    },
    dataMotes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Number of buoyant wireframe data motes rising off the unfolded cross sheet; 0 for none.',
    },
  },
  variants: {
    blueprintCad: {
      about: 'Precision cyan-indigo CAD schematic: wide panel seams, steep isometric pitch, intense wireframe glow and brisk hinge snap.',
      colors: ['#47d7ff', '#28458a', '#b8f4ff'],
      params: { panelGap: 0.045, edgeGlow: 1.55, tiltAngle: 0.78, hingeSpeed: 1.35, vertexSparks: 26 },
    },
    amberPrism: {
      about: 'Warm stained-glass amber cuboid: tight welded seams, oversized unhurried unfold, broad golden arcs and rising motes.',
      colors: ['#ffb638', '#8a3e1b', '#fff0a6'],
      speed: 0.8,
      params: { meshSize: 1.52, panelGap: 0.01, hingeSpeed: 0.65, dataMotes: 28, arcWidth: 0.13 },
    },
    dullAmberMesh: {
      about: 'A dull amber glow traces the triangular seams of a slowly unfolding mesh.',
      colors: ['#78481e', '#342117', '#dc9941'],
      speed: 0.72,
      intensity: 0.8,
      params: { meshSize: 1.58, panelGap: 0.009, tiltAngle: 0.38, edgeGlow: 0.9, vertexSparks: 0, dataMotes: 0 },
      parts: { tableGrid: { off: true }, hingeArcs: { off: true }, settlePulse: { off: true } },
    },
    emeraldWire: {
      about: 'Vivid wireframe matrix emerald: near-overhead schematic view, maximum edge glow, bold sweep arcs and rapid unfold.',
      colors: ['#38f29c', '#185e4b', '#ccffea'],
      speed: 1.2,
      params: { tiltAngle: 0.25, edgeGlow: 1.75, arcWidth: 0.14, hingeSpeed: 1.6, vertexSparks: 30 },
    },
    cleanPaper: {
      about: 'Minimal origami net study: compact ivory-slate cube unfolding cleanly with soft seams and no loose sparks, motes or settle ring.',
      colors: ['#c8d4e0', '#5a6878', '#f2f7fc'],
      params: { meshSize: 0.88, edgeGlow: 0.45, panelGap: 0.018, vertexSparks: 0, dataMotes: 0 },
      parts: { settlePulse: { off: true } },
    },
    seamGlowGrid: {
      about: 'Dark mesh grid bending slowly along bright neon magenta seams, with the arcs, sparks, motes and rings stripped away.',
      colors: ['#4a1238', '#2f1248', '#ffb4e8'],
      speed: 0.85,
      params: {
        hingeSpeed: 0.5,
        panelGap: 0.006,
        edgeGlow: 1.8,
        meshSize: 1.42,
        tiltAngle: 0.42,
        arcWidth: 0.03,
        vertexSparks: 0,
        dataMotes: 0,
      },
      parts: {
        tableGrid: { off: true },
        settlePulse: { off: true },
        hingeArcs: { off: true },
        seamSparks: { off: true },
        meshMotes: { off: true },
      },
    },
    emberHinge: {
      about: 'Ember-lit fold seams glow on the wing panels while thick hinge arcs sweep along them as they fold shut, with the grid, sparks and motes stripped away.',
      colors: ['#ff5a14', '#2e0d07', '#ffc24d'],
      speed: 0.9,
      glow: 1.35,
      intensity: 1.05,
      params: {
        hingeSpeed: 0.78,
        panelGap: 0.024,
        edgeGlow: 1.8,
        meshSize: 1.38,
        tiltAngle: 0.68,
        arcWidth: 0.16,
        vertexSparks: 0,
        dataMotes: 0,
      },
      parts: {
        tableGrid: { off: true },
        settlePulse: { off: true },
        hingeArcs: { delay: 0.42 },
        seamSparks: { off: true },
        meshMotes: { off: true },
      },
    },
    glitchWireframe: {
      about: 'Unstable holographic wireframe: a nearly flat bright mesh snaps open and shut fast, stretched wide and twisting while its sparks jump erratically and the projection jolts.',
      colors: ['#35b6d8', '#121a55', '#ff5ae0'],
      speed: 1.35,
      intensity: 1.15,
      glow: 1.45,
      jitter: 1,
      spin: 2.4,
      shake: 4,
      zoom: 4,
      stretch: [1.16, 0.84],
      params: {
        hingeSpeed: 1.8,
        panelGap: 0.006,
        edgeGlow: 1.8,
        meshSize: 1.24,
        tiltAngle: 0.22,
        arcWidth: 0.03,
        vertexSparks: 34,
        dataMotes: 26,
      },
      parts: {
        tableGrid: { off: true },
        settlePulse: { off: true },
        hingeArcs: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
