import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glassForm, glassRipple, soundArc } from '../../shapes/glass-ripple-sound.ts';

type Params = 'glassSize' | 'vessel' | 'rippleAmp' | 'rippleCount' | 'rippleSpeed' | 'arcs' | 'arcReach' | 'tremor' | 'glints';

/** Glass quad half-size per unit of glassSize; the glass silhouette spans 0.76 of it. */
const GLASS_QUAD = 1.3;
/** Sound quad half-size per unit of glassSize: holds every arc at the largest arcReach. */
const SOUND_QUAD = 1.72;

/** Same superellipse bowl, stem and foot the glass shape draws, so glints only appear on real glass. */
function insideGlass(x: number, y: number, S: number, vessel: number): boolean {
  const v = clamp01(vessel);
  const qx = x / S;
  const qy = y / S;
  const n = lerp(6, 2.15, v);
  const by = lerp(0, 0.37, v);
  const bw = lerp(0.6, 0.41, v);
  const bh = lerp(0.76, 0.39, v);
  const k = ((Math.abs(qx) / bw) ** n + (Math.abs(qy - by) / bh) ** n) ** (1 / n);
  if (k <= 0.94) return true;
  const sv = ease.smooth(clamp01(v / 0.55));
  if (sv > 0.02) {
    if (Math.abs(qx) <= 0.075 * sv && Math.abs(qy + 0.27 * sv) <= 0.32 * sv) return true;
    const fx2 = Math.abs(qx) / Math.max(0.385 * sv, 1e-3);
    const fy2 = Math.abs(qy + 0.7) / Math.max(0.105 * sv, 1e-3);
    if (fx2 ** 2.3 + fy2 ** 2.3 <= 1) return true;
  }
  return false;
}

/** Both normal and reduced-motion ('calm') plays share one builder so every part, curve and sound stays aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const pr = fx.p;
  const S = pr.glassSize * Math.sqrt(fx.intensity);
  const vessel = clamp01(pr.vessel);
  const amp = clamp01(pr.rippleAmp);
  const bands = Math.max(2, Math.round(pr.rippleCount));
  const arcs = Math.max(2, Math.round(pr.arcs));
  const reach = pr.arcReach;
  const tremor = calm ? pr.tremor * 0.2 : pr.tremor;
  const glints = pr.glints;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const seed = fx.rand.next();

  // Whole cycles per period: the flex, ripple bands and arcs loop without a seam at 12 and 15 drawings a second.
  const cyc = Math.max(1, Math.round(pr.rippleSpeed * 3));
  const arcCyc = Math.max(1, Math.round(pr.rippleSpeed * 2));

  const flex = amp * 0.95;
  const gain = 0.45 + 0.55 * amp;

  // Phases: integer cycles per period plus a seeded start so two plays never draw the same picture.
  const phaseAt = (u: number): number => (calm ? seed + 0.35 : seed + u * cyc);
  const arcPhaseAt = (u: number): number => (calm ? seed + 0.35 : seed + u * arcCyc);

  // The glass rattles on its place with the sound: side to side and a small tilt, zero in calm motion.
  const rattleX = (u: number): number => (calm ? 0 : Math.sin((u * cyc + seed) * TAU) * 0.045 * S * tremor);
  const rattleY = (u: number): number => (calm ? 0 : Math.sin((u * cyc + seed) * TAU * 2 + 1.1) * 0.018 * S * tremor);
  const rattleRot = (u: number): number => (calm ? 0 : Math.sin((u * cyc + seed) * TAU + 0.5) * 0.05 * tremor);

  // On stop() the glass swells once and shrinks away to nothing before the release ends, leaving no ghost.
  const closeSize = keys([0, 1], [0.2, 1.03], [0.72, 0]);
  const quad = GLASS_QUAD * S;

  // ---- 1. The intact glass pane or stemmed goblet flexing in rhythmic waves.
  for (const [zf, af] of [[-0.09, 0.55], [-0.055, 0.62], [-0.02, 0.72], [0.015, 1]] as const) {
    fx.shape(glassForm, {
      name: 'glass',
      facing: 'upright',
      size: [quad, quad],
      pos: (u) => [rattleX(u), rattleY(u), zf * S],
      rot: rattleRot,
      alpha: flat ? 1 : af,
      color: 'primary', color2: 'secondary', color3: 'accent',
      glow: soft ? 0.35 : 0,
      p: { vessel, flex, waves: bands, phase: phaseAt },
      close: { size: closeSize },
    });
  }

  // ---- 2. Travelling sound ripples across the glass face, riding the same flex so the outlines coincide.
  for (const [zf, af] of [[-0.115, 0.55], [0.042, 1]] as const) {
    fx.shape(glassRipple, {
      name: 'ripples',
      facing: 'upright',
      size: [quad, quad],
      pos: (u) => [rattleX(u), rattleY(u), zf * S],
      rot: rattleRot,
      alpha: flat ? 1 : af,
      color: 'core', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.8 : 0,
      p: { vessel, flex, waves: bands, phase: phaseAt, bands, gain },
      close: { size: closeSize },
    });
  }

  // ---- 3. Sound-wave arcs fanning in from the left across the glass; they thin away to nothing on stop().
  for (const [yaw, zf, af] of [[-0.38, -0.18, 0.52], [0, 0.06, 1], [0.38, 0.26, 0.52]] as const) {
    fx.shape(soundArc, {
      name: 'soundWaves',
      facing: [Math.sin(yaw), 0, Math.cos(yaw)],
      pos: [0, 0, zf * S],
      size: [SOUND_QUAD * S, SOUND_QUAD * S],
      alpha: flat ? 1 : af,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.85 : 0,
      p: { phase: arcPhaseAt, reach, count: arcs, thick: 1, gain: 1 },
      close: { size: keys([0, 1], [0.18, 1.05], [0.78, 0]), p: { thick: keys([0, 1], [0.08, 1.3], [0.55, 0]) } },
    });
  }

  // ---- 4. Glints twinkling on the glass, kept to its silhouette by each().
  const gr = pixel ? 1.1 : 1;
  const cover = 1 + 2 * vessel;
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: glints * cover * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: 1.24 * S, h: 1.56 * S },
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0.02 * S], r: 0.45 * S }, tilt: 0.06, dragZ: 2.5, flowZ: 0.04 },
    speed: 0,
    gravity: 0,
    size: [0.080 * S * gr, 0.130 * S * gr],
    sizeOver: bump(0.38),
    alphaOver: fade(0.15, 0.35),
    spin: calm || pixel ? 0 : [-1.6, 1.6],
    color: ['core', 'accent'],
    glow: 0.9,
    close: { size: keys([0, 1], [0.45, 0]) },
    each(p) {
      if (!insideGlass(p.x, p.y, S, vessel)) {
        p.size = 0;
        p.alpha = 0;
      }
    },
  });

  // ---- Sounds: a held tone while the glass rings, a ringing chime opening and a fade-out shimmer on stop.
  const tone = clamp01(0.4 + 0.6 * amp);
  fx.sound('hum', { loop: true, volume: 0.36 * tone, pitch: 1.02 + 0.28 * vessel });
  fx.sound('chime', { at: 0.02, volume: 0.26 * tone, pitch: 1.12 - 0.05 * vessel });
  fx.sound('shimmer', { when: 'stop', volume: 0.34 * tone, pitch: 1.0 + 0.2 * vessel });
  if (!calm) fx.feel({ at: 0.04, shake: 0.02 + 0.08 * tremor });
}

export default defineEffect({
  id: 'energy.glass-ripple-sound',
  title: 'Glass rippling with sound',
  category: 'energy',
  kind: 'rings',
  objects: ['glass'],
  use: 'Sound plays beside an intact pane of glass: the glass flexes in rhythmic waves, ripples run across it and sound arcs fan through it while the tone holds.',
  find: {
    en: ['glass rippling with sound', 'sound ripple glass', 'vibrating glass', 'resonating glass', 'sound wave glass', 'wine glass rattle', 'glass resonance', 'sonic vibration'],
    zh: ['玻璃随声波涟漪', '声波震动玻璃', '玻璃共振', '声音让玻璃起伏', '高脚杯震动', '声波玻璃'],
  },
  events: ['charge.gather', 'absorb'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  attack: 0.28,
  extent: 1.75,
  center: [-0.4, 0],
  extentMax: 2.5,
  elemental: true,
  params: {
    glassSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the glass and the sound waves around it in units.' },
    vessel: { default: 0, min: 0, max: 1, about: 'Shape of the glass: 0 for a flat upright pane, 1 for a stemmed wine goblet.' },
    rippleAmp: { default: 0.6, min: 0.15, max: 1, about: 'How deeply the glass flexes and how bright the ripple bands across it are.' },
    rippleCount: { default: 4, min: 2, max: 8, about: 'Number of ripple bands across the glass and waves along its flex, rounded to a whole number.' },
    rippleSpeed: { default: 1, min: 0.35, max: 2.2, about: 'Tempo of the sound: how fast the flex and ripple bands travel.' },
    arcs: { default: 4, min: 2, max: 6, about: 'Number of sound-wave arcs fanning toward the glass, rounded to a whole number.' },
    arcReach: { default: 1, min: 0.6, max: 1.25, about: 'How far the sound-wave arcs travel across the glass.' },
    tremor: { default: 0.35, min: 0, max: 1, about: 'How hard the whole glass rattles side to side on its place; 0 keeps it held still.' },
    glints: { default: 14, min: 0, max: 28, about: 'Glints per second twinkling on the glass; 0 for none.' },
  },
  variants: {
    wineGlass: {
      about: 'A stemmed wine goblet rattling hard in a bright sound wave, its rim quivering as the arcs strike it.',
      colors: ['#9be8ff', '#5c4fd6', '#ffd166', '#ffffff'],
      params: { vessel: 1, tremor: 0.85, rippleAmp: 0.8, rippleCount: 5, arcs: 4, arcReach: 1.05, glints: 14 },
    },
    deepRumble: {
      about: 'A slow heavy bass tone swelling thick glass in few wide ripples under sparse sound rings.',
      colors: ['#ff8a5c', '#7a1f3d', '#ffcf5e', '#fff2e0'],
      params: { rippleAmp: 1, rippleCount: 2, rippleSpeed: 0.5, arcs: 2, arcReach: 0.85, glints: 5, tremor: 0.55 },
    },
    highChime: {
      about: 'A fast high crystal chime setting the glass quivering in many tight ripples under a shower of glints.',
      colors: ['#8affd6', '#1f9e97', '#f2ff9e', '#ffffff'],
      params: { rippleAmp: 0.55, rippleCount: 8, rippleSpeed: 2.1, arcs: 6, arcReach: 1.2, glints: 26, tremor: 0.4 },
    },
    mini: {
      about: 'A small compact pane with three quick arcs for a handheld UI or a narrow stage.',
      colors: ['#a9c7ff', '#3b4fb8', '#ff9bd2', '#ffffff'],
      speed: 1.15,
      params: { glassSize: 0.68, rippleAmp: 0.65, rippleCount: 3, arcs: 3, arcReach: 0.9, glints: 8, tremor: 0.3 },
    },
    firelightRing: {
      about: 'A still stemmed goblet glowing in warm firelight, with broad golden rings pulsing slowly through the glass and no sound arcs or glints around it.',
      colors: ['#ffd27a', '#a82d0a', '#ff8a2e', '#fff3c8'],
      params: { vessel: 1, glassSize: 1.15, rippleAmp: 1, rippleCount: 2, rippleSpeed: 0.45, arcs: 2, arcReach: 0.8, tremor: 0, glints: 0 },
      parts: {
        glass: { opacity: 0.88 },
        ripples: { brightness: 1.25, glow: 1.5 },
        soundWaves: { off: true },
        glints: { off: true },
      },
    },
    clockGlass: {
      about: 'A flat rectangular clock-dial pane rattling hard side to side as ripples race across its face and sound arcs press in.',
      colors: ['#c9ecff', '#3f64c4', '#ffd36e', '#ffffff'],
      params: { vessel: 0, rippleAmp: 1, rippleCount: 6, rippleSpeed: 1.5, arcs: 4, arcReach: 1.05, tremor: 1, glints: 18 },
      parts: {
        glass: { brightness: 1.1 },
        ripples: { glow: 1.15 },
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
