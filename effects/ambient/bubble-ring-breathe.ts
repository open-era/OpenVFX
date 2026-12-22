import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { floatingFilm } from '../../shapes/floating-film.ts';

type Params = 'count' | 'ringRadius' | 'bubbleSize' | 'squeeze' | 'depth' | 'wobble' | 'tightAt' | 'rim';
type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

/** Height of the ring's centre: high enough that its lowest bubble never sinks below the floor. */
const CENTRE_Y = 1.25;
/** Floating-film draws its skin at 0.669 of the quad's half-size; the rest of the quad is room for the spread. */
const SKIN = 0.669;

/** Both versions share one builder; `calm` is the reduced-motion one: less squeeze, no wobble. */
function breathe(fx: Builder, calm: boolean): void {
  const { count, ringRadius, bubbleSize, squeeze, depth, wobble, tightAt, rim } = fx.p as Record<Params, number>;
  const playTime = fx.duration;
  const beads = Math.max(3, Math.min(14, Math.round(count)));
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const tight = Math.min(0.86, Math.max(0.18, squeeze));
  const share = calm ? 0.62 : 1;
  const wob = calm ? 0 : wobble;
  // The ring tightens to its smallest radius at `tightAt`, opens quickly and settles wide again before it leaves.
  const a = Math.min(0.6, Math.max(0.28, tightAt));
  const widenEnd = Math.min(0.87, a + 0.4);
  const contract = (u: number): number => {
    if (u <= 0) return 0;
    if (u < a) return ease.smooth(u / a);
    if (u < widenEnd) return 1 - ease.outCubic((u - a) / (widenEnd - a));
    return 0;
  };
  const ratioAt = (u: number): number => 1 - (1 - tight) * contract(u) * share;
  const radiusAt = (u: number): number => ringRadius * ratioAt(u);
  const popIn = (u: number): number => ease.outCubic(Math.min(1, Math.max(0, u / 0.08)));
  const leave = (u: number): number => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.85) / 0.13)));
  // Bubbles bunch and shrink together as the ring tightens, so the necklace stays one closed chain of beads.
  const girth = Math.pow(Math.max(0.01, fx.intensity), 0.3);
  const rimThick = 0.09 * rim * (flat ? 1.6 : 1.15);
  const turn = fx.rand.range(0, TAU);
  const layout: { theta: number; phase: number; sizeJit: number; zJit: number }[] = [];
  for (let i = 0; i < beads; i++) {
    layout.push({
      theta: turn + (TAU * i) / beads,
      phase: fx.rand.range(0, TAU),
      sizeJit: fx.rand.range(0.88, 1.08),
      zJit: fx.rand.range(-0.08, 0.08),
    });
  }
  // Draw the far half of the ring first, so nearer bubbles sit in front of farther ones in a 3D view.
  layout.sort((p, q) => Math.sin(p.theta) - Math.sin(q.theta));
  for (const bead of layout) {
    const sinT = Math.sin(bead.theta);
    const cosT = Math.cos(bead.theta);
    // Keep a gap between neighbours at the widest ring whatever the bubble size and count.
    const baseR = Math.min(bubbleSize * girth * bead.sizeJit, 0.44 * (TAU * ringRadius) / beads);
    const depthSize = 1 + depth * 0.16 * sinT;
    const bobAmp = wob * 0.06 * (0.6 + 0.4 * bead.sizeJit);
    const bob = (u: number): number => bobAmp * Math.sin(TAU * 1.4 * u + bead.phase);
    const area = (u: number): number => {
      const r = radiusAt(u);
      const want = baseR * Math.pow(r / ringRadius, 0.72);
      const room = 0.46 * ((TAU * r) / beads);
      const pulse = 1 + wob * 0.05 * Math.sin(TAU * 2.1 * u + bead.phase);
      return Math.min(want, room) * popIn(u) * leave(u) * depthSize * pulse;
    };
    fx.shape(floatingFilm, {
      name: 'bubbles',
      dur: playTime,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat ? 0 : 0.3,
      pos: (u: number): Vec3 => {
        const r = radiusAt(u);
        const dy = bob(u);
        return [r * cosT, CENTRE_Y + r * sinT + dy, depth * r * sinT + bead.zJit * (0.4 + 0.6 * depth) + dy * 0.7];
      },
      size: (u: number): number => area(u) / SKIN,
      p: {
        rim: rimThick,
        blur: (u: number): number => 0.14 + 0.3 * depth * (0.5 - 0.5 * sinT)
          + 0.12 * wob * (0.5 + 0.5 * Math.sin(TAU * 1.4 * u + bead.phase)),
        tilt: (u: number): number => (calm ? 0 : 0.22 * wob) * Math.sin(TAU * 1.4 * u + bead.phase + 0.6) * sinT,
        shine: 1,
      },
    });
  }
  // The ring's contact mark on the floor widens and tightens with it, then closes up as the bubbles leave.
  // Its quad keeps a steady size so the thin ring never becomes sub-pixel; the alpha curve carries its fade
  // (flat themes thin the band instead, so nothing see-through is left).
  const floorQuad = (0.45 * ringRadius) / 0.78;
  const floorIn = (u: number): number => Math.min(popIn(u), leave(u));
  fx.shape(ring, {
    name: 'floorRing',
    space: 'ground',
    dur: playTime,
    color: 'secondary',
    color2: 'primary',
    glow: 0.35,
    size: floorQuad,
    alpha: floorIn,
    p: {
      radius: (u: number): number => 0.78 * ratioAt(u),
      width: 0.06 * (pixel ? 2.6 : flat ? 1.35 : 1),
    },
  });
  // A few shed motes lift off the ring as it draws in and floats out over the widening.
  fx.sprites({
    name: 'sparkles',
    sprite: 'mote',
    at: 0.05 * playTime,
    emit: 0.5 * playTime,
    count: Math.round(16 * fx.intensity),
    life: [0.4, 0.8],
    from: { shape: 'ring', r: ringRadius * 0.9, at: [0, CENTRE_Y] },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.05, 0.24],
    drag: 1.3,
    gravity: -0.32,
    wobble: { amp: calm ? 0.02 : 0.06, freq: 1.2 },
    size: [0.035, 0.075],
    sizeOver: keys([0, 0.1], [0.18, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85,
  });
  fx.sound('bubble', { at: 0.04 * playTime, volume: 0.7 });
  fx.sound('pop', { at: a * playTime, volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.bubble-ring-breathe',
  title: 'Breathing bubble ring',
  category: 'ambient',
  use: 'Place on a character or spot for one intact ring of soap bubbles that draws tight and widens again.',
  find: {
    en: ['bubble ring contracting and expanding', 'contracting and expanding bubble ring', 'shrinking then widening bubble ring', 'breathing soap bubble ring', 'bubbles drawing in and opening out'],
    zh: ['气泡环收缩再扩张', '收缩又扩散的气泡圈', '呼吸气泡环', '肥皂泡环收紧再张开'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 2.4,
  extent: 1.42,
  extentMax: 1.62,
  center: [0, 1.03],
  kind: 'bubbles',
  objects: [],
  elemental: true,
  params: {
    count: { default: 8, min: 5, max: 12, about: 'Bubbles spaced round the intact ring.' },
    ringRadius: { default: 0.78, min: 0.55, max: 0.86, about: 'Radius of the ring when it is widest, in units.' },
    bubbleSize: { default: 0.2, min: 0.13, max: 0.23, about: 'Radius of each bubble at the widest ring, in units.' },
    squeeze: { default: 0.52, min: 0.26, max: 0.68, about: 'Fraction of its widest radius the ring tightens to.' },
    depth: { default: 0.42, min: 0.15, max: 0.65, about: 'How far the ring tips in depth, from nearly upright to a deep tilt.' },
    wobble: { default: 0.4, min: 0, max: 1, about: 'Gentle bob and turn of each bubble; 0 holds the ring perfectly still.' },
    tightAt: { default: 0.42, min: 0.28, max: 0.6, about: 'Share of the play when the ring is drawn tightest.' },
    rim: { default: 1, min: 0.6, max: 1.5, about: 'Thickness of the soap film at each bubble rim.' },
  },
  variants: {
    quickSqueeze: {
      about: 'A quick, tight squeeze snaps open wide with ten bright beads for a fast cue.',
      speed: 1.3, hue: -30, params: { squeeze: 0.3, tightAt: 0.34, count: 10, wobble: 0.15, rim: 1.25 },
    },
    slowFoam: {
      about: 'A slow, generous breath of twelve small bubbles drifts gently in and out.',
      speed: 0.72, hue: 50, params: { count: 12, bubbleSize: 0.15, squeeze: 0.64, tightAt: 0.52, wobble: 0.85, ringRadius: 0.72 },
    },
    fewLarge: {
      about: 'Five large clear bubbles breathe without shed sparkles for a quiet marker.',
      hue: 120, params: { count: 5, bubbleSize: 0.23, squeeze: 0.42, tightAt: 0.44, ringRadius: 0.82, rim: 0.75 },
      parts: { sparkles: { off: true } },
    },
    deepDrift: {
      about: 'A tilted ring of seven thick-film bubbles rolls slowly through deep space.',
      speed: 0.86, hue: 180, params: { ringRadius: 0.62, squeeze: 0.55, count: 7, bubbleSize: 0.18, depth: 0.64, tightAt: 0.48, rim: 1.4, wobble: 1 },
    },
  },
  build(fx) { breathe(fx, false); },
  reduced(fx) { breathe(fx, true); },
});
