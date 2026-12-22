import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Params = 'length' | 'width' | 'height' | 'bow' | 'ribs' | 'strands' | 'weave' | 'cane';

function smoothstep(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

/** Build the woven hull. `calm` draws the finished closed hull without the motion of weaving (reduced motion). */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flatSolid = fx.look.solid > 0;
  const D = fx.duration;
  const L = p.length, W = p.width, H = p.height;
  const nRibs = Math.max(3, Math.round(p.ribs));
  const N = Math.max(6, Math.round(p.strands / 2) * 2);
  const m = N / 2;
  const cane = p.cane * k;
  const amp = p.weave * k;
  const halfL = L / 2;

  // Every play sits a little differently: a slight twist to the strands, a sheer to the deck and a weave phase.
  const twist = fx.rand.range(-0.3, 0.3);
  const sheer = fx.rand.range(-0.1, 0.1);
  const weaveSign = fx.rand.range(0, 1) < 0.5 ? 1 : -1;

  // Cross-section of the hull along its length: pointed at bow and stern, full amidships.
  const taper = (x: number): number => Math.pow(Math.max(0, 1 - (2 * x / L) ** 2), p.bow);
  const topAt = (x: number): number => H * (0.4 + 0.6 * taper(x)) * (1 + sheer * (2 * x / L));
  // Point on the closed oval cross-section at x. phi 0 is the keel, phi pi the crown; off is a radial offset.
  const oval = (x: number, phi: number, off = 0): [number, number, number] => {
    const t = taper(x);
    const top = topAt(x);
    const z = (W * t + off * t) * Math.sin(phi);
    const y = top * 0.5 * (1 - Math.cos(phi)) - off * t * Math.cos(phi);
    return [x, Math.max(0.015, y), z];
  };

  // ---- Ribs: hoops around the cross-section joined along the keel on the ground, one continuous path.
  const ribSpan = 0.84;
  const x0 = -ribSpan * halfL, x1 = ribSpan * halfL;
  const ribGap = nRibs > 1 ? (x1 - x0) / (nRibs - 1) : 1;
  const cw = 0.08;
  const ribUnit = 1 + cw;
  const ribTotal = nRibs * ribUnit - cw;
  const ribPoint = (s: number): [number, number, number] => {
    const q = clamp01(s) * ribTotal;
    const i = Math.min(nRibs - 1, Math.floor(q / ribUnit));
    const r = q - i * ribUnit;
    const xi = x0 + i * ribGap;
    if (r <= 1 || i >= nRibs - 1) return oval(xi, TAU * clamp01(r));
    return oval(xi + ribGap * clamp01((r - 1) / cw), 0);
  };

  // ---- Weaving strands: longitudinal strands around the oval, zigzagging bow to stern and round the stem.
  // Right and left layers climb from the keel to the crown together, so the hull closes at the top seam.
  const strandPhi = (j: number, left: boolean): number =>
    left ? TAU * (N - 1 - j + 0.5) / N : TAU * (j + 0.5) / N;
  const surf = (x: number, phiBase: number, j: number): [number, number, number] => {
    const phi = phiBase + twist * (2 * x / L);
    // Over-under against the ribs: at rib i, strand j passes outside when i + j is even.
    const wave = weaveSign * Math.cos(Math.PI * ((x - x0) / ribGap + j));
    return oval(x, phi, amp * wave);
  };
  const cs = 0.09;
  const strandUnit = 1 + cs;
  const strandTotal = m * strandUnit - cs;
  const strandPoint = (left: boolean) => (s: number): [number, number, number] => {
    const q = clamp01(s) * strandTotal;
    const j = Math.min(m - 1, Math.floor(q / strandUnit));
    const r = q - j * strandUnit;
    const dir = j % 2 === 0 ? 1 : -1;
    const phiJ = strandPhi(j, left);
    if (r <= 1 || j >= m - 1) return surf(dir * (-halfL + L * clamp01(r)), phiJ, j);
    // Round the bow or stern stem into the next strand; the strands meet on the vertical stem line.
    const f = clamp01((r - 1) / cs);
    const phiNext = strandPhi(j + 1, left);
    const phiEnd = phiJ + twist * dir;
    const phiStart = phiNext - twist * dir;
    return oval(dir * halfL, phiEnd + (phiStart - phiEnd) * f, 0);
  };

  // ---- Timing: ribs rise, the two strand layers weave up and meet at the crown, then the hull dissolves.
  const ribGrow = 0.3;
  const weaveAt = 0.45;
  const weaveDur = 1.95;
  const fadeAt = 2.72;
  const fadeLen = D - fadeAt;
  const fadeRibs = (u: number): number => 1 - smoothstep((u * D - fadeAt) / fadeLen);
  const fadeWeave = (u: number): number => 1 - smoothstep((weaveAt + u * (D - weaveAt) - fadeAt) / fadeLen);
  const calmEnv = (u: number): number => smoothstep(u / 0.2) * smoothstep((1 - u) / 0.18);
  const ribHead = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u * D) / (ribGrow * D))));
  const weaveHead = (u: number): number =>
    calm ? 1 : ease.inOut(clamp01(((u * (D - weaveAt)) / weaveDur)));

  // ---- 1. In soft styles a soft contact shadow pools under the keel in the ground plane (no flat-theme ghosts).
  if (!flatSolid) {
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [0, 0.02], size: [halfL * 0.96, W * 1.08],
      color: 'secondary', color2: 'secondary',
      alpha: (u) => 0.32 * (calm ? calmEnv(u) : smoothstep(u * D / (ribGrow * D)) * fadeRibs(u)),
      glow: 0, p: { radius: 0.82, hole: -0.1, bloom: 0.3 },
    });
  }

  // ---- 2. Ribs and keel: one ribbon rising hoop after hoop around the hull.
  const ribSeg = Math.min(160, Math.ceil(ribTotal * 13));
  fx.ribbon({
    name: 'ribs', segments: ribSeg, path: (s) => ribPoint(s),
    head: ribHead, tail: 0,
    width: (u) => cane * 0.8 * (calm ? calmEnv(u) : fadeRibs(u)),
    taper: () => 1, color: ['secondary', 'primary', 'secondary'],
    alpha: (u) => (calm ? calmEnv(u) : fadeRibs(u)), glow: 0.14,
  });

  // ---- 3. Weaving strands: two interlaced layers climbing the sides and meeting at the crown.
  // About two samples per half rib gap, so the over-under wave is drawn without aliasing.
  const strandSamples = Math.max(8, Math.min(22, Math.ceil(2.4 * (nRibs - 1))));
  const weavSeg = Math.min(190, Math.ceil(strandTotal * strandSamples));
  for (const left of [false, true]) {
    fx.ribbon({
      name: 'weaving', at: weaveAt, dur: D - weaveAt, segments: weavSeg,
      path: strandPoint(left), head: weaveHead, tail: 0,
      width: (u) => cane * 1.15 * (calm ? calmEnv(u) : fadeWeave(u)),
      taper: () => 1,
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: (u) => (calm ? calmEnv(u) : fadeWeave(u)), glow: 0.22,
    });
  }

  // ---- 4. Crown spine: a closing band stitches bow to stern along the seam where the layers meet.
  const spineAt = weaveAt + weaveDur - 0.36;
  const spineDur = 0.36;
  const spineFade = (u: number): number => 1 - smoothstep((spineAt + u * (D - spineAt) - fadeAt) / fadeLen);
  fx.ribbon({
    name: 'weaving', at: spineAt, dur: D - spineAt, segments: 8,
    path: (s) => {
      const x = (s * 2 - 1) * halfL * 0.996;
      return [x, topAt(x) + amp + 0.025, 0];
    },
    head: (u) => (calm ? 1 : ease.inOut(clamp01((u * (D - spineAt)) / spineDur))), tail: 0,
    width: (u) => cane * 1.35 * (calm ? calmEnv(u) : spineFade(u)),
    taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.35),
    color: ['accent', 'core', 'accent'], alpha: (u) => (calm ? calmEnv(u) : spineFade(u)), glow: 0.38,
  });

  // ---- 5. Wicker flecks flicked off the growing strands, spatial and buoyant.
  if (!calm) {
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.round(38 * fx.intensity), at: 0.35, emit: 2.05,
      life: [0.35, 0.65], from3d: { shape: 'box', w: L * 0.72, h: H * 0.8, d: W * 1.4, at: [0, H * 0.45, 0] },
      speed: [0.25, 0.8], gravity: -0.22, drag: 1.25, size: [0.024 * k, 0.052 * k],
      sizeOver: (u) => 1 - 0.55 * u, alphaOver: (u) => Math.min(1, u / 0.12) * (1 - smoothstep((u - 0.55) / 0.45)),
      color: ['core', 'accent', 'primary'], glow: 0.55, flow: { strength: 0.3, scale: 0.5, scroll: 0.8 },
    });
  }

  // ---- Sounds: a long sweep as the weave runs, a tick per finished strand, a soft close at the crown.
  fx.sound('sweep', { at: 0.06, volume: 0.28, pitch: 0.9 });
  const tickPitch = 0.82;
  for (let j = 0; j < m; j++) {
    fx.sound('tick', { at: weaveAt + weaveDur * (j + 1) / m, volume: 0.07, pitch: tickPitch + 0.28 * (j / m) });
  }
  fx.sound('chime', { at: weaveAt + weaveDur, volume: 0.22, pitch: 0.72 });
  fx.sound('pop', { at: weaveAt + weaveDur, volume: 0.18, pitch: 0.8 });
}

export default defineEffect({
  id: 'vehicle.wicker-hull-shut',
  title: 'Wicker hull weaving shut',
  category: 'vehicle',
  use: 'Place at the centre of a wicker boat hull or basket shell resting on the ground when it weaves itself shut into a sealed hull.',
  find: {
    en: ['wicker hull weaving itself shut', 'woven wicker hull closing', 'basket hull weaving shut', 'cane hull sealing itself', 'wicker hull stitch close'],
    zh: ['藤编船壳自己合拢', '编织藤壳闭合', '藤条织成船壳', '柳条船壳合拢'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.2,
  extent: 2.05,
  extentMax: 2.55,
  kind: 'growth',
  objects: [],
  params: {
    length: { default: 3.4, min: 2.6, max: 4.2, about: 'Length of the wicker hull from bow to stern.' },
    width: { default: 1.05, min: 0.78, max: 1.32, about: 'Half-width of the hull amidships.' },
    height: { default: 1.5, min: 1.05, max: 1.85, about: 'Height of the closed hull from keel to crown.' },
    bow: { default: 0.62, min: 0.38, max: 0.95, about: 'Sharpness of the taper at the bow and stern.' },
    ribs: { default: 7, min: 5, max: 9, about: 'Number of cross-section hoops forming the woven hull.' },
    strands: { default: 16, min: 10, max: 16, about: 'Number of longitudinal weaving strands drawn around the hull.' },
    weave: { default: 0.055, min: 0.02, max: 0.1, about: 'How far each strand passes over and under the ribs.' },
    cane: { default: 0.14, min: 0.09, max: 0.18, about: 'Thickness of the wicker strands.' },
  },
  variants: {
    barge: { about: 'A long low barge hull with thick cane and broad weave rows.', params: { length: 4.05, width: 1.28, height: 1.18, bow: 0.5, ribs: 6, strands: 14, weave: 0.082, cane: 0.175 } },
    pod: { about: 'A short, tall, round basket pod with many fine strands and a tight weave.', params: { length: 2.7, width: 1.26, height: 1.82, bow: 0.82, ribs: 9, strands: 16, weave: 0.04, cane: 0.105 } },
    rush: { about: 'A lighter willow hull woven quickly in green-gold cane.', colors: ['#9db06a', '#4d6b3a', '#f2d16b', '#fff6c8'], speed: 1.45, params: { length: 3.0, ribs: 8, strands: 16, weave: 0.06, cane: 0.145 } },
    stout: { about: 'A heavy dark wicker hull that takes its time to close.', colors: ['#8a5a3b', '#3d2416', '#e0a15a', '#ffe9c4'], speed: 0.82, params: { width: 1.3, height: 1.65, bow: 0.45, ribs: 6, strands: 12, weave: 0.085, cane: 0.18 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
