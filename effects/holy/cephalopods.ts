import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { cephalopodEye, chromatophores, mantle, pigmentBand } from '../../shapes/holy-cephalopod.ts';
import { solidRing } from '../../shapes/solid.ts';

/** Seconds the whole play takes: a whole number of frames at 12 and 15 drawings a second. */
const DURATION = 3;
/** The eye wakes (the pupil opens, a ring goes out) before the band sets off. */
const START = 0.25;
/** Seconds the band takes to run the mantle at ripple 1. */
const RUN = 1.8;
/** From here the body draws itself in, so nothing is left at the end. */
const SHRINK_AT = 2.5;
/** The mantle quad's half-height, as a share of the girth: leaves room for the outline. */
const ROOM = 1.06;

export default defineEffect({
  id: 'holy.cephalopods',
  title: 'Mantle ripple',
  category: 'holy',
  kind: 'wave',
  objects: ['mantle', 'eye'],
  use: 'A squid or cuttlefish changes colour: a dark band runs from the eye down the mantle, each skin cell opening like a flower. Play it on the creature, head to the left.',
  find: {
    en: ['squid', 'cuttlefish', 'octopus', 'cephalopod', 'chromatophore', 'skin ripple', 'colour change', 'camouflage', 'pigment wave', 'mantle'],
    zh: ['乌贼', '鱿鱼', '章鱼', '头足类', '色素细胞', '体色变化', '伪装', '皮肤波纹'],
  },
  events: ['enemy.alert', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  center: [-0.35, 0],
  extentMax: 4.3,
  params: {
    ripple: { default: 1, min: 0.8, max: 1.6, about: 'How fast the band runs down the mantle: 0.8 takes a slow two and a half seconds, 1.6 about one.' },
    band: { default: 0.28, min: 0.12, max: 0.5, about: 'Width of the dark band, as a share of the mantle: narrow lights a few cells at a time, wide opens a long stretch at once.' },
    depth: { default: 1, min: 0.5, max: 1.1, about: 'How far each skin cell opens, and so how deep the pigment is: low leaves small dark dots, high fills most of each cell.' },
    length: { default: 1.5, min: 1, max: 2.2, about: 'Half the length of the mantle, in units.' },
    girth: { default: 0.85, min: 0.4, max: 1.1, about: 'Half the width of the mantle at its widest, in units.' },
    spots: { default: 6, min: 4, max: 10, about: 'Skin cells along the mantle: few big flowers or many small ones. Rounded to a whole number.' },
    petals: { default: 5, min: 3, max: 9, about: 'Petals of each flower as it opens. Rounded to a whole number.' },
    glint: { default: 0.8, min: 0, max: 1.5, about: 'How bright the ring of light is as each cell shuts behind the band; 0 for none.' },
    eyeSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the eye the band starts from.' },
    flecks: { default: 6, min: 0, max: 16, about: 'Specks of pigment the eye flicks off as the band sets out; 0 for none.' },
  },
  variants: {
    cuttlefish: {
      about: 'A cuttlefish flashing: a wide, fast band over many fine cells, in warm brown and cream.',
      colors: ['#8a4b1d', '#c98a4b', '#f2d9a8', '#fff3d6'],
      params: { band: 0.4, ripple: 1.4, spots: 10, depth: 0.8, petals: 7 },
    },
    octopus: {
      about: 'An octopus blushing: a slow band of a few large, deep flowers in red.',
      colors: ['#c2203a', '#ff6b4a', '#ffb199', '#ffe3d6'],
      params: { band: 0.2, ripple: 0.8, spots: 4, depth: 1.1, petals: 4, length: 1.3, girth: 1.05 },
    },
    deepSea: {
      about: 'A deep-sea squid: a long thin body with a bioluminescent blue-green band and bright glints.',
      colors: ['#19e3c7', '#2f6bff', '#8cf5ff', '#ffffff'],
      params: { length: 2.1, girth: 0.45, glint: 1.5, band: 0.3, flecks: 12, eyeSize: 1.4 },
      parts: { mantle: { opacity: 0.8 } },
    },
    mini: {
      about: 'A small quick ripple with no flecks, for a background creature.',
      params: { length: 1, girth: 0.45, spots: 4, flecks: 0, eyeSize: 0.7, ripple: 1.5 },
    },
    fishGloss: {
      about: 'A narrow silver highlight sweeps from head to tail over blue fish scales.',
      colors: ['#efffff', '#1767a1', '#77d1e9', '#ffffff'],
      params: { length: 1.7, girth: 0.64, band: 0.17, ripple: 1.2, spots: 10, depth: 0.55, glint: 1.3, flecks: 0, eyeSize: 0.6 },
      parts: {
        eye: { offset: [0.81, 0.05], size: 0.7 }, wave: { off: true },
        band: { colors: ['#efffff', '#efffff'] }, spots: { opacity: 0.55 },
      },
    },
    crimsonBelly: {
      about: 'A pale fish belly flushes crimson in a wave from head to tail.',
      colors: ['#be0035', '#689ab0', '#d8ede9', '#fff4dc'],
      params: { length: 1.72, girth: 0.82, band: 0.5, ripple: 0.8, spots: 9, petals: 8, depth: 1.05, glint: 0.25, flecks: 0, eyeSize: 0.6 },
      parts: {
        eye: { offset: [0.8, 0.12], size: 0.85 }, wave: { off: true },
        band: { colors: ['#cd0032', '#cd0032'], size: 0.66, offset: [-0.09, -0.26] },
        spots: { colors: ['#bc0030', '#ffe8cc', '#fff1dd', '#ffe2cf'], size: 0.66, offset: [-0.09, -0.26] },
      },
    },
    warmBodyWave: {
      about: 'A broad orange wave rolls from head to tail, leaving a trail of gold glints on the skin.',
      colors: ['#ffaf27', '#86334a', '#ff9878', '#ffed88'],
      params: { length: 1.86, girth: 0.72, band: 0.42, ripple: 0.83, spots: 10, petals: 8, depth: 0.85, glint: 1.1, flecks: 0, eyeSize: 0.65 },
      parts: {
        eye: { offset: [0.83, 0.04], size: 0.75 }, wave: { off: true },
        band: { colors: ['#ff6816', '#ff6816'] }, spots: { opacity: 0.66 },
      },
    },
    blueRingFlash: {
      about: 'Neon blue rings flare across the golden skin of an octopus.',
      colors: ['#008cff', '#b27328', '#37241a', '#5edfff'],
      scale: 1.35, glow: 1.6,
      params: { length: 1.36, girth: 1.1, spots: 5, petals: 9, depth: 0.65, glint: 1.5, band: 0.5, ripple: 0.8, flecks: 0, eyeSize: 0.85 },
      parts: {
        eye: { offset: [0.15, 0] }, wave: { off: true }, band: { off: true },
        spots: { colors: ['#007bff', '#070c20', '#040612', '#67faff'] },
      },
    },
    pigmentDabs: {
      about: 'Dark ink blooms in separate dabs across a patch of warm skin.',
      colors: ['#1b0e14', '#bd714e', '#ffc092', '#2c1017'],
      params: { length: 1.45, girth: 1.06, band: 0.5, ripple: 0.83, spots: 5, petals: 9, depth: 1.1, glint: 0, flecks: 0 },
      parts: {
        eye: { off: true }, wave: { off: true }, band: { off: true },
        spots: { colors: ['#130a10', '#190c16', '#15070d', '#120508'] },
      },
    },
    frogStripes: {
      about: 'A bright lime frog back flashes a dark-green stripe in a wave, with pale glints along it.',
      colors: ['#061b0b', '#77c73a', '#e8ff6e', '#ffffff'],
      params: { length: 1.55, girth: 0.95, band: 0.24, ripple: 0.9, spots: 6, petals: 3, depth: 0.6, glint: 1.4, flecks: 0, eyeSize: 0.6 },
      glow: 1.15,
      parts: {
        eye: { off: true }, wave: { off: true }, spots: { opacity: 0.6 },
      },
    },
  },
  build(fx) {
    const hL = fx.p.length;
    const hG = fx.p.girth;
    const band = fx.p.band;
    const cols = Math.round(fx.p.spots);
    const petals = Math.round(fx.p.petals);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const run = RUN / fx.p.ripple;
    const quadY = hG * ROOM;
    // The share of the mantle quad's half-height the body fills.
    const fillY = 1 / ROOM;
    const eyeR = 0.34 * fx.p.eyeSize;
    const eyeX = -hL - 0.2 - 0.25 * fx.p.eyeSize;

    // Where the band's front is on the mantle, 0 at the head and 1 at the tail, over the play. It starts at the head
    // and ends past the tail by the whole band and the glint behind it.
    const endFront = 1 + 1.75 * band;
    const front = (u: number): number => {
      const k = Math.min(1, Math.max(0, (u * DURATION - START) / run));
      return endFront * (0.75 * k + 0.25 * ease.inOut(k));
    };
    // 1 while the body stands, falling to 0 as it draws itself in at the end.
    const stand = (u: number): number => 1 - ease.in(Math.min(1, Math.max(0, (u * DURATION - SHRINK_AT) / (DURATION - 0.2 - SHRINK_AT))));
    const standing = (u: number): number => (stand(u) < 0.08 ? 0 : stand(u));
    const quad = [hL, quadY] as const;
    const girth = (u: number): number => fillY * standing(u);

    // The mantle: a pale body with an outline. Flat themes have no see-through paint, so there its skin is a solid
    // pale fill beneath the flowers; soft themes lay it faintly.
    fx.shape(mantle, {
      name: 'mantle', size: quad, color: flat ? 'secondary' : 'accent', color2: flat ? 'accent' : 'secondary', alpha: keys([0, 1], [0.93, 1], [1, 0]), glow: 0.4,
      p: { girth, body: flat ? 1 : 0.4, rim: flat ? 0.03 : 0.014 },
    });

    // The band of pigment: dark at its front, thinning behind. It runs beneath the flowers.
    fx.shape(pigmentBand, {
      name: 'band', size: quad, color: flat ? 'secondary' : 'primary', color2: flat ? 'secondary' : 'primary', alpha: keys([0, 1], [0.93, 1], [1, 0]), glow: 0,
      p: { girth, front, band, strength: 0.85, hard: flat ? 1 : 0 },
    });

    // The skin cells: pale dots that open into dark flowers as the band passes and shut behind it.
    fx.shape(chromatophores, {
      name: 'spots', size: quad, color: 'primary', color2: 'accent', color3: 'core', alpha: keys([0, 1], [0.93, 1], [1, 0]), glow: 0.3,
      p: { girth, front, band, depth: fx.p.depth, cols, petals, glint: fx.p.glint, shrink: standing },
    });

    // The eye the band starts from: the pupil widens as the band sets out and eases after.
    fx.shape(cephalopodEye, {
      name: 'eye', pos: [eyeX, 0.02], size: eyeR, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.5,
      alpha: keys([0, 1], [0.93, 1], [1, 0]),
      p: {
        look: keys([0, 0.1], [START / DURATION, 1], [(START + run * 0.5) / DURATION, 0.7], [0.9, 0.3], [1, 0.3]),
        shrink: (u) => (u < 0.03 ? ease.out(u / 0.03) : standing(u)),
      },
    });

    // A ring goes out from the eye as it wakes.
    const waveAt = START * 0.5;
    if (flat) {
      fx.shape(solidRing, {
        name: 'wave', at: waveAt, dur: 0.7, pos: [eyeX, 0.02], size: eyeR * 2.4, color: 'accent', color2: 'core', glow: 0,
        p: { radius: ramp(0.35, 0.95, ease.outCubic), width: ramp(0.14, 0, ease.out) },
      });
    } else {
      fx.shape(ring, {
        name: 'wave', at: waveAt, dur: 0.7, pos: [eyeX, 0.02], size: eyeR * 2.6, color: 'accent', color2: 'core', glow: 0.8,
        alpha: keys([0, 0], [0.15, 0.8], [1, 0]), p: { radius: ramp(0.3, 0.9, ease.outCubic), width: ramp(0.14, 0.02, ease.out) },
      });
    }

    // Specks of pigment flicked off by the eye.
    fx.sprites({
      name: 'flecks', sprite: 'mote', at: START * 0.6, count: fx.p.flecks * fx.intensity, emit: 0.25, life: [0.5, 0.9],
      from: { shape: 'disc', r: eyeR, at: [eyeX, 0.02] }, spread: 0.4, speed: [0.5, 1.6], drag: 1.6,
      size: [0.04, 0.08], sizeOver: keys([0, 0.5], [0.2, 1], [1, 0]), color: ['primary', 'accent'], glow: soft ? 1 : 0,
    });

    fx.sound('sweep', { at: START });
  },
});
