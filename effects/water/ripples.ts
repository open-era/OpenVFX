import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { waterHighlights, waterRings } from '../../shapes/ripples.ts';

type Params = 'area' | 'rate' | 'ringSize' | 'ringLife' | 'thickness' | 'echoes' | 'highlight' | 'glints';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Seconds after stop() for the last rings already on the water to spread out and vanish.
const RELEASE = 0.9;
// Release fraction at which every remaining ring has thinned/faded to zero; the empty quad closes right after so
// stepped themes never hold a non-empty last frame.
const SHUT = 0.76;

const closeOpen = keys([0, 1], [SHUT, 0]);
const closeQuad = keys([0, 1], [SHUT, 1], [0.8, 0]);

/** Shared builder for both normal and reduced-motion versions (`calm` halves ring rate and softens motion). */
function make(fx: Fx<Params>, calm: boolean): void {
  const area = fx.p.area;
  const ringSize = fx.p.ringSize;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  // Flat themes have hard edges and coarse pixel grids: give rings a slightly firmer stroke there so thin crests
  // never break into stray dots.
  const weight = 1 + 0.35 * (fx.look.chunk - 1);

  // Quad half-size leaves clean room outside the widest possible ring plus its soft halo, so quad edges never clip.
  const quad = (area + ringSize) * 1.08 + 0.14;
  const uArea = area / quad;
  const uRing = ringSize / quad;
  const baseWidth = (0.068 * fx.p.thickness * weight) / quad;
  const lifeFrac = fx.p.ringLife / PERIOD;
  const totalRings = Math.max(2, Math.min(24, Math.round(fx.p.rate * PERIOD * (calm ? 0.5 : 1) * k)));
  const batches = Math.ceil(totalRings / 8);

  const shared = {
    count: totalRings,
    area: uArea,
    ring: uRing,
    life: lifeFrac,
    open: 1,
    solid: flat ? 1 : 0,
  };
  const close = { p: { open: closeOpen }, size: closeQuad };

  // Trailing concentric inner echo rings, drawn beneath the leading crests in secondary colour.
  if (fx.p.echoes > 0) {
    const echoWidth = baseWidth * (0.72 + 0.14 * fx.p.echoes);
    for (let b = 0; b < batches; b += 1) {
      fx.shape(waterRings, {
        name: 'echoes',
        space: 'ground',
        size: quad,
        color: 'secondary',
        color2: 'primary',
        glow: 0.28,
        p: { ...shared, batch: b, width: echoWidth, echo: fx.p.echoes, bloom: 0.65 },
        close,
      });
    }
  }

  // Primary leading ripple crests spreading outward across the water surface.
  for (let b = 0; b < batches; b += 1) {
    fx.shape(waterRings, {
      name: 'rings',
      space: 'ground',
      size: quad,
      color: 'primary',
      color2: 'core',
      glow: 0.38,
      p: { ...shared, batch: b, width: baseWidth, echo: 0, bloom: 0.78 },
      close,
    });
  }

  // Directional specular highlight arcs riding the lit side of each expanding wave crest.
  if (fx.p.highlight > 0) {
    const hiWidth = baseWidth * (0.78 + 0.16 * fx.p.highlight);
    for (let b = 0; b < batches; b += 1) {
      fx.shape(waterHighlights, {
        name: 'highlights',
        space: 'ground',
        size: quad,
        color: 'accent',
        color2: 'core',
        glow: 0.5,
        p: { ...shared, batch: b, width: hiWidth, lightAngle: 2.25, strength: calm ? fx.p.highlight * 0.75 : fx.p.highlight },
        close,
      });
    }
  }

  // Calm surface-contact glints flickering flat on the water where drops touch down (no upward spray).
  // Longest life (0.5 s) divides the 2 s period so the stream loops seamlessly.
  if (fx.p.glints > 0) {
    const glintRate = fx.p.rate * 0.75 * fx.p.glints * (calm ? 0.5 : 1) * fx.intensity;
    fx.sprites({
      name: 'glints',
      space: 'ground',
      flat: true,
      sprite: 'mote',
      rate: glintRate,
      life: [0.25, 0.5],
      from: area > 0 ? { shape: 'disc', r: area } : { shape: 'point' },
      speed: 0,
      size: [0.05 * (0.75 + 0.25 * fx.p.thickness), 0.085 * (0.75 + 0.25 * fx.p.thickness)],
      sizeOver: flat ? keys([0, 0.45], [0.22, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.2], [0.22, 1], [1, 0.1]),
      alpha: flat ? 1 : 0.82,
      alphaOver: flat ? 1 : fade(0.15, 0.55),
      color: ['core', 'accent', 'secondary'],
      glow: 0.48,
      close: { size: keys([0, 1], [0.4, 0]) },
    });
  }

  // Gentle water-surface reflection light for hosts with dynamic lighting.
  fx.light({
    name: 'light',
    color: 'primary',
    intensity: (u) => (0.38 + (calm ? 0.04 : 0.1) * Math.cos(u * TAU)) * k,
    radius: quad * 1.4,
    close: { alpha: keys([0, 1], [SHUT, 0]) },
  });

  // Gentle ambient water-patter loop; stops cleanly when the game stops the ripples.
  fx.sound('rain', { loop: true, volume: Math.min(0.65, 0.2 + 0.04 * fx.p.rate), pitch: 1.08 });
}

export default defineEffect({
  id: 'water.ripples',
  title: 'Ripples',
  category: 'water',
  kind: 'rings',
  objects: [],
  use: 'Calm rings spreading across a water surface from rain or a bobbing object: play it on the water floor and stop it when the surface stills.',
  find: {
    en: ['ripples', 'water ripples', 'rain ripples', 'pond rings', 'water rings', 'puddle ripples', 'concentric ripples', 'water surface'],
    zh: ['涟漪', '水波纹', '水面波纹', '雨滴涟漪', '水圈', '水花纹', '池塘波纹'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.2,
  // At max area (3.5) and max ringSize (1.8), quad half-size is (3.5 + 1.8) * 1.08 + 0.14 = 5.86.
  extentMax: 6,
  params: {
    area: {
      default: 1.6,
      min: 0,
      max: 3.5,
      about: 'Radius of the water surface where rings appear, in units; 0 places every ring at the origin for a bobbing object.',
    },
    rate: {
      default: 4,
      min: 1,
      max: 12,
      about: 'New ripple rings appearing per second across the surface: 1 is sparse drops, 12 a busy shower.',
    },
    ringSize: {
      default: 1.15,
      min: 0.35,
      max: 1.8,
      about: 'Maximum radius each expanding ring reaches before fading out, in units.',
    },
    ringLife: {
      default: 1.45,
      min: 0.6,
      max: 1.8,
      about: 'Seconds each ring takes to spread and dissipate: shorter feels brisk, longer leaves wide overlapping wakes.',
    },
    thickness: {
      default: 1,
      min: 0.5,
      max: 2.4,
      about: 'Width of each ripple crest: 0.5 draws delicate hairlines, 2.4 draws bold stylized rings.',
    },
    echoes: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Strength of the trailing concentric inner echo rings following each leading crest; 0 for none.',
    },
    highlight: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Arc length and strength of the specular highlight riding each ring crest; 0 for none.',
    },
    glints: {
      default: 1,
      min: 0,
      max: 2.5,
      about: 'Calm surface dimples flickering where drops touch the water; 0 for none.',
    },
  },
  variants: {
    bobbing: {
      about: 'Steady concentric ripples radiating from a single floating or bobbing object at the origin.',
      params: { area: 0, rate: 2.5, ringSize: 1.4, ringLife: 1.6, echoes: 1.6, glints: 0 },
    },
    downpour: {
      about: 'Busy overlapping raindrop ripples across a wide water surface with lively surface glints.',
      params: { area: 2.6, rate: 10, ringSize: 0.7, ringLife: 0.9, glints: 2 },
      volume: 1.2,
    },
    moonlit: {
      about: 'Slow silver-blue ripples with long bright specular highlights for calm water at night.',
      colors: ['#68a8ff', '#2858a8', '#eef7ff'],
      speed: 0.7,
      params: { rate: 2.5, ringSize: 1.3, ringLife: 1.7, thickness: 0.75, highlight: 1.8 },
    },
    toxic: {
      about: 'Thick glowing acid-green ripples spreading sluggishly across a poisoned pool.',
      colors: ['#7dff38', '#2a7d1e', '#f2ff7a'],
      speed: 0.65,
      glow: 1.4,
      params: { rate: 3, thickness: 1.9, echoes: 1.7, glints: 1.5 },
    },
    stretchedPlastic: {
      about: 'Pearly ripples spread in quick succession across taut plastic film.',
      colors: ['#c6c0d8', '#66898f', '#fff9ec'],
      speed: 1.65,
      glow: 0,
      volume: 0,
      params: { area: 0.19, rate: 3, ringSize: 1.8, ringLife: 1.4, thickness: 1.24, echoes: 0.95, highlight: 2, glints: 0 },
      parts: { light: { off: true } },
    },
    luminousCrossings: {
      about: 'Wide turquoise rings brighten where their expanding crests overlap.',
      colors: ['#23badb', '#3558ae', '#bcfff4'],
      glow: 1.65,
      speed: 0.85,
      volume: 0,
      params: { area: 1.02, rate: 4, ringSize: 1.7, ringLife: 1.8, thickness: 1.65, echoes: 0, highlight: 0.6, glints: 0 },
    },
    stillPond: {
      about: 'Quiet, sparse, wide delicate rings on calm water with no surface glints.',
      speed: 0.75,
      volume: 0.5,
      params: { area: 2.2, rate: 1.5, ringSize: 1.5, ringLife: 1.8, thickness: 0.65 },
      parts: { glints: { off: true } },
    },
    singleBubble: {
      about: 'One lone ripple spreading slowly from a single bubble breaking the surface of a calm lake.',
      colors: ['#7cc8e8', '#2a628c', '#f4fcff'],
      speed: 0.75,
      params: { area: 0, rate: 1, ringSize: 1.55, ringLife: 1.8, thickness: 0.85, echoes: 1.15, highlight: 1.3, glints: 0.45 },
    },
    bottleRipple: {
      about: 'A single crisp ripple spreading once across the small water surface inside a glass bottle.',
      colors: ['#1f9fba', '#10566c', '#eefcff'],
      speed: 0.8,
      volume: 0.25,
      glow: 1.3,
      params: { area: 0, rate: 1, ringSize: 1.35, ringLife: 0.9, thickness: 1.45, echoes: 0, highlight: 1.5, glints: 0 },
      parts: { glints: { off: true } },
    },
    syncedTanks: {
      about: 'Crisp concentric ripple pulses start from the centre of every tank at the same steady rhythm.',
      colors: ['#4fd6e8', '#1a6a9c', '#eefcff'],
      params: { area: 0, rate: 3, ringSize: 1.2, ringLife: 1.4, thickness: 1.2, echoes: 1.3, highlight: 1.5, glints: 0 },
      parts: { glints: { off: true } },
    },
    stillCircle: {
      about: 'One calm ring holds close around a centred subject in still water, with no overlapping wakes or falling drops.',
      colors: ['#3fc9b8', '#1d6f6b', '#f2fffb'],
      speed: 0.3,
      glow: 1.1,
      volume: 0.3,
      params: { area: 0, rate: 1, ringSize: 1.1, ringLife: 0.8, thickness: 1.7, echoes: 0, highlight: 1.2, glints: 0 },
      parts: { glints: { off: true } },
    },
  },
  source: 'rain/concentric-under-rain',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
