import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { edgeGlints, hemSparkle, sailCloth } from '../../shapes/sail-edge-glitter.ts';

type Knob = 'radius' | 'glints' | 'sparkle' | 'specks' | 'spread' | 'waves' | 'glitter' | 'drift';

const CX = 0.05;
const CY = 0.05;
const A0 = -1.117;
const A1 = 1.117;
const DURATION = 3;

/** Shared by the normal and reduced builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const radius = p.radius;
  const waves = Math.max(1, Math.round(p.waves));
  const spread = p.spread;
  const drift = p.drift * (calm ? 0.4 : 1);
  const spin = calm ? 0.25 : 1;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const shrinkOut = { size: keys([0, 1], [0.5, 0], [1, 0]) };

  // The sail itself: a billowed canvas panel whose curved leech is the edge the glitter runs along.
  fx.shape(sailCloth, {
    name: 'sail',
    pos: [0, CY],
    size: [2.4, 2.05],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { radius, waves },
    close: shrinkOut,
  });

  // Big four-point glints spaced along the 3D edge: each sits at a point on the bowing leech,
  // its depth in the sail's billow scaling its size, and fires as the twinkle wave sweeps past.
  const swirl = fx.look.theme.pixel > 0 ? 0 : (0.12 + 0.34 * drift) * spin;
  fx.shape(edgeGlints, {
    name: 'glints',
    pos: [0, CY],
    size: [2.4, 2.05],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.45 : 0.55,
    p: { radius, count: Math.round(p.glints), reach: spread, waves, spark: p.sparkle, swirl, waist: 0.42, diag: 0.62 },
    close: shrinkOut,
  });

  // Fine glitter specks twinkling in a wave all along the stitched hem.
  fx.shape(hemSparkle, {
    name: 'specks',
    pos: [0, CY],
    size: [2.4, 2.05],
    color: 'core', color2: 'accent',
    glow: soft ? 0.6 : 0.35,
    p: { radius, count: Math.round(p.specks), reach: spread, waves, spark: p.sparkle * 0.36 },
    close: shrinkOut,
  });

  // Glitter dust shaken off the curved edge: emitted along the arc (the projection of the 3D
  // sail edge) and given real depth in three.js hosts, following the bow of the cloth and
  // drifting out of the sail plane as each mote ages.
  const aMid = 0.5 * (A0 + A1);
  const aLo = aMid - 0.5 * spread * (A1 - A0);
  const aHi = aMid + 0.5 * spread * (A1 - A0);
  const twinkle = keys([0, 0], [0.14, 1], [0.38, 0.6], [0.62, 1], [0.86, 0.35], [1, 0]);
  const dustFade = keys([0, 0], [0.14, 1], [0.8, 0.95], [1, 0]);
  const dustClose = { size: keys([0, 1], [0.45, 0], [1, 0]) };
  fx.sprites({
    name: 'glitter',
    sprite: 'mote',
    rate: p.glitter * 0.72 * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'arc', r: radius, a0: aLo, a1: aHi, at: [CX, CY] },
    spread: 0.9,
    speed: [0.05, 0.32 * drift],
    gravity: -0.12,
    drag: 1.25,
    wobble: { amp: 0.05 * drift, freq: 1.5 },
    size: [0.045, 0.1],
    sizeOver: twinkle,
    alphaOver: dustFade,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.4 : 0.75,
    each: (q) => {
      const ang = Math.atan2(q.y - CY, q.x - CX);
      const tt = Math.min(1, Math.max(0, (ang - A0) / (A1 - A0)));
      const bow = 0.55 * (radius / 1.55) * Math.sin(Math.PI * tt);
      q.z = bow + (q.r[3] - 0.5) * 0.5 + (q.r[2] - 0.3) * 0.55 * drift * q.age;
    },
    close: dustClose,
  });

  // A looser handful of sparkles lifted off the bow of the sail: a 3D sphere of emission in
  // three.js hosts, with the same disc as its planar projection.
  const apexX = CX + radius;
  fx.sprites({
    name: 'glitter',
    sprite: 'mote',
    rate: p.glitter * 0.22 * fx.intensity,
    life: [0.75, 1.5],
    from: { shape: 'disc', r: 0.36, at: [apexX, CY] },
    flight: { from3d: { shape: 'sphere', at: [apexX, CY, 0.55], r: 0.4 }, tilt: 0.7, dragZ: 1.0, flowZ: 0.24 * drift },
    spread: 1.3,
    speed: [0.06, 0.34 * drift],
    gravity: -0.1,
    drag: 1.2,
    wobble: { amp: 0.05 * drift, freq: 1.7 },
    size: [0.05, 0.11],
    sizeOver: twinkle,
    alphaOver: dustFade,
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.4 : 0.75,
    close: dustClose,
  });

  fx.sound('sparkle', { loop: true, volume: 0.28, pitch: 1.16 });
}

export default defineEffect({
  id: 'ambient.sail-edge-glitter',
  title: 'Sparkling glitter along a sail edge',
  category: 'ambient',
  use: 'Place along the curved edge of a set sail as sun or wind catches the cloth, so glints sparkle and chase down the hem; stop it when the breeze dies.',
  find: {
    en: ['sparkling glitter along sail edge', 'glittering sail hem', 'sparkling sail edge', 'sunlight glints on sail cloth edge', 'magic glitter on a sail'],
    zh: ['帆边闪烁的亮片', '船帆边缘的闪光', '帆脚上的闪粉', '帆布边沿闪光', '船帆镶边亮晶晶'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: 0.6,
  extent: 2.45,
  extentMax: 2.92,
  center: [0.05, 0.05],
  kind: 'glints',
  objects: ['sail'],
  elemental: true,
  params: {
    radius: { default: 1.55, min: 1.25, max: 1.85, about: 'Bow of the curved sail edge, setting how far the leech bulges out.' },
    glints: { default: 8, min: 4, max: 20, about: 'Number of four-point star glints sparkling along the edge.' },
    sparkle: { default: 0.36, min: 0.18, max: 0.5, about: 'Size of the star glints and the fine specks.' },
    specks: { default: 36, min: 12, max: 72, about: 'Number of fine glitter specks twinkling along the hem.' },
    spread: { default: 1, min: 0.55, max: 1, about: 'Fraction of the sail edge covered by glitter; lower keeps it to the middle of the edge.' },
    waves: { default: 2, min: 1, max: 3, about: 'Sweeps of the twinkle wave along the edge in each loop.' },
    glitter: { default: 80, min: 25, max: 170, about: 'Glitter motes per second shaken off the edge into the air.' },
    drift: { default: 1, min: 0.35, max: 1.8, about: 'How fast the dust drifts and curls away from the edge.' },
  },
  variants: {
    sunlit: {
      about: 'Warm golden sun glitter with fuller stars and a quick sparkling sweep along the hem.',
      colors: ['#ffc94a', '#a85a1f', '#ffe7a6', '#fffbe8'],
      params: { glints: 12, sparkle: 0.44, waves: 3, glitter: 130 },
    },
    moonlit: {
      about: 'Pale silver moonlight: small delicate glints and a slow drift of cool dust.',
      colors: ['#8fd4ff', '#25406e', '#d3ebff', '#f6fbff'],
      speed: 0.82,
      params: { glints: 6, sparkle: 0.26, waves: 1, drift: 0.55, glitter: 50 },
    },
    squall: {
      about: 'A squall tears a thick stream of glitter off the edge in fast gusts.',
      speed: 1.2,
      params: { glints: 14, sparkle: 0.46, waves: 3, glitter: 165, drift: 1.75 },
    },
    quiet: {
      about: 'A sparse, quiet shimmer of tiny glints over a short stretch of the edge.',
      speed: 0.72,
      scale: 0.9,
      params: { glints: 4, sparkle: 0.2, specks: 13, spread: 0.6, waves: 1, glitter: 26, drift: 0.45 },
    },
    bare: {
      about: 'Only the sparkling glitter, with no drawn sail cloth, for a game that has its own sail.',
      parts: { sail: { off: true } },
      params: { glints: 14, sparkle: 0.46, specks: 56, glitter: 110 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
