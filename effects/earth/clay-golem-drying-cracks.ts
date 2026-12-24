import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { clayGolemShell } from '../../shapes/earth-clay-golem-drying-cracks.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'sheenStrength'
  | 'fadeSpeed'
  | 'wetPatchCount'
  | 'crackSpread'
  | 'crackWidth'
  | 'bodyScale'
  | 'vaporCount'
  | 'crumbCount';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// 5/3 s = exact whole frames in stepped themes (25 at 15 fps toon, 20 at 12 fps pixel).
const DUR = 5 / 3;
const ROOM = 1.22;

function make(fx: Fx<Params>, calm: boolean): void {
  const sheen = fx.p.sheenStrength;
  const fSpeed = fx.p.fadeSpeed;
  const patches = Math.round(fx.p.wetPatchCount);
  const spread = fx.p.crackSpread;
  const crackW = fx.p.crackWidth;
  const bScale = fx.p.bodyScale;
  const vCount = fx.p.vaporCount;
  const cCount = fx.p.crumbCount;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const seedPhase = fx.rand.next();

  // Drying progress: faster fadeSpeed dries the wet clay patches earlier and opens cracks sooner.
  const shellDur = 1.54;
  const dryWindow = clamp01(0.74 / Math.max(0.5, fSpeed));
  const dryProg = (u: number): number => ease.inOut(clamp01((u - 0.05) / Math.max(0.28, dryWindow)));
  const shellEnv = (u: number): number => {
    if (u < 0.11) return 0.34 + 0.66 * ease.outBack(u / 0.11);
    if (u < 0.74) return 1;
    const c = 1 - ease.inOut(clamp01((u - 0.74) / 0.24));
    return flat && c < 0.08 ? 0 : c;
  };
  const shellQuad = bScale * 1.48 * k;

  // ---- 1. Sculpted wet-to-matte cracking clay golem chest & shoulder plate (`shell`).
  if (soft) {
    fx.shape(glow, {
      name: 'shell',
      at: 0.03,
      dur: 1.44,
      pos: [0, 0.08],
      size: (u) => shellQuad * (1.06 + 0.14 * sheen) * shellEnv(u),
      color: 'secondary',
      color2: 'primary',
      glow: 0.7,
      alpha: (u) => (0.24 + 0.16 * sheen) * fade(0.10, 0.26)(u),
      p: { power: 1.8 },
    });
  }
  fx.shape(clayGolemShell, {
    name: 'shell',
    at: 0,
    dur: shellDur,
    pos: [0, 0.08],
    size: (u) => shellQuad * shellEnv(u),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.68,
    alpha: flat ? 1 : fade(0.08, 0.26),
    p: {
      dry: dryProg,
      sheen,
      patches,
      spread,
      crackW,
      phase: seedPhase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Gliding glossy moisture sheen bands receding off the shoulders & chest (`sheenWaves`).
  const waveCount = calm ? 2 : 3;
  const waveDur = Math.max(0.46, Math.min(1.06, 0.90 / Math.max(0.5, fSpeed)));
  for (let i = 0; i < waveCount; i += 1) {
    const frac = i / (waveCount - 1);
    const wAt = 0.06 + frac * 0.18;
    const yOff = bScale * (0.30 - 0.42 * frac) * k;
    const spanX = bScale * (0.74 - 0.08 * frac) * k;
    const wPath = (s: number, u: number): Vec2 => {
      const sw = ease.outCubic(u);
      const x = -spanX + 2 * spanX * s;
      const arc = bScale * 0.12 * k * Math.sin(s * Math.PI);
      const drift = (calm ? 0.03 : 0.14) * bScale * k * sw;
      return [x, 0.04 + yOff + arc + drift];
    };
    const wEnv = (u: number): number => {
      const e = Math.sin(u * Math.PI);
      return flat && e < 0.18 ? 0 : e;
    };
    const wAlpha = (u: number): number => (wEnv(u) > 0.005 ? 1 : 0);
    if (soft) {
      fx.ribbon({
        name: 'sheenWaves',
        at: wAt,
        dur: waveDur,
        path: wPath,
        width: (u) => (0.068 + 0.070 * sheen) * bScale * k * wEnv(u),
        taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
        color: ['accent', 'core', 'accent'],
        alpha: (u) => (0.22 + 0.18 * sheen) * wEnv(u),
        glow: 0.85,
        segments: 16,
      });
    }
    fx.ribbon({
      name: 'sheenWaves',
      at: wAt,
      dur: waveDur,
      path: wPath,
      width: (u) => Math.max((0.038 + 0.034 * sheen) * (flat ? Math.max(1.15, chunk * 0.8) : 1), pix ? 0.085 : 0) * k * wEnv(u),
      taper: (s) => 0.25 + 0.75 * Math.sin(s * Math.PI),
      color: ['accent', 'core', 'accent'],
      alpha: wAlpha,
      glow: 0.82,
      segments: 16,
    });
  }

  // ---- 3. Fracture-lip stress rings pulsing outward as the drying cracks snap open (`fractureArcs`).
  const crackBaseAt = Math.min(0.54, 0.20 + 0.28 / Math.max(0.5, fSpeed));
  const arcN = calm ? 1 : 2;
  for (let i = 0; i < arcN; i += 1) {
    const aAt = crackBaseAt + i * 0.24;
    const aDur = 0.50;
    const aPos: Vec2 = [i === 0 ? -0.10 * bScale : 0.14 * bScale, i === 0 ? 0.16 * bScale : -0.12 * bScale];
    const aPeak = bScale * (0.76 + 0.36 * spread) * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'fractureArcs',
        at: aAt,
        dur: aDur,
        pos: aPos,
        size: aPeak,
        color: 'primary',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.22, 0.92, ease.outCubic),
          width: keys([0, 0.105 * chunk * crackW * 0.75], [0.28, 0.085 * chunk * crackW * 0.75], [0.88, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'fractureArcs',
        at: aAt,
        dur: aDur,
        pos: aPos,
        size: aPeak * ROOM,
        color: 'primary',
        color2: 'core',
        glow: 0.92,
        alpha: keys([0, 0], [0.16, 0.86], [1, 0]),
        p: {
          radius: ramp(0.20 / ROOM, 0.92 / ROOM, ease.outCubic),
          width: ramp((0.095 * crackW) / ROOM, (0.025 * crackW) / ROOM, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 4. Buoyant evening moisture vapor lifting off the drying wet patches (`vapor`, real negative gravity).
  if (vCount > 0) {
    fx.sprites({
      name: 'vapor',
      at: 0.08,
      sprite: 'puff',
      count: vCount * fx.intensity,
      emit: Math.min(0.72, waveDur * 0.82),
      life: [0.38, 0.62],
      from: { shape: 'disc', r: bScale * 0.64, at: [0, 0.24] },
      dir: UP,
      spread: 0.72,
      speed: [0.55, 1.12],
      gravity: -(1.25 + 0.40 * sheen),
      drag: 1.4,
      size: [0.11, 0.21],
      sizeOver: pix
        ? keys([0, 0.45], [0.25, 1], [0.75, 0.72], [1, 0])
        : keys([0, 0.35], [0.25, 1], [0.75, 0.82], [1, 0.25]),
      alphaOver: pix ? undefined : fade(0.14, 0.40),
      wobble: calm ? undefined : { amp: 0.14, freq: 1.3 },
      color: ['core', 'accent'],
      glow: 0.78,
    });
  }

  // ---- 5. Dry clay flakes and crumbs breaking off the widening seams and falling under real gravity (`crumbs`).
  fx.sprites({
    name: 'crumbs',
    at: crackBaseAt * 0.82,
    sprite: 'shard',
    count: cCount * fx.intensity,
    emit: 0.46,
    life: [0.38, 0.56],
    from: { shape: 'ring', r: bScale * 0.72, at: [0, -0.02] },
    dir: DOWN,
    spread: 1.45,
    speed: [0.45, 1.15],
    gravity: 4.2,
    drag: 0.55,
    size: [0.095, 0.165],
    aspect: [1.1, 1.75],
    spin: calm ? [-1.5, 1.5] : [-5.5, 5.5],
    sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.74, 0.76], [1, 0]) : fall(0.28),
    alphaOver: pix ? undefined : fade(0.08, 0.34),
    color: ['primary', 'secondary', 'core'],
    glow: 0.75,
  });

  // ---- 6. Dusk cooling & drying seam light (`light`).
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.46,
    pos: [0, 0.18],
    color: 'primary',
    intensity: (u) => (0.55 + 0.45 * sheen) * keys([0, 0], [0.22, 1.1], [0.68, 0.82], [1, 0])(u),
    radius: bScale * 2.5 + 1,
  });

  fx.feel({ at: crackBaseAt, shake: 0.06, zoom: 0.025 });
  fx.sound('whoosh', { at: 0.06, volume: 0.42, pitch: 0.78 });
  fx.sound('heavy', { at: crackBaseAt, volume: 0.52, pitch: 1.15 });
}

export default defineEffect({
  id: 'earth.clay-golem-drying-cracks',
  title: 'Clay Golem Drying Cracks',
  category: 'earth',
  kind: 'creep',
  objects: ['shell'],
  source: 'clay-golem-drying-cracks/clay-golem-sheen-dims-at-dusk',
  use: 'A wet clay golem torso dims patch by patch as dusk air draws out its glossy sheen, opening branching hairline cracks that shed dry clay crumbs.',
  find: {
    en: [
      'clay golem',
      'drying cracks',
      'wet clay sheen',
      'dusk drying',
      'hairline fracture',
      'terracotta crack',
      'earth construct',
      'clay crumbs',
      'stiffening clay',
    ],
    zh: ['泥偶干裂', '粘土裂纹', '湿润光泽消退', '土系构装体', '干涸龟裂', '碎土剥落'],
  },
  events: ['break.stone', 'shield.break'],
  timing: 'once',
  duration: DUR,
  extent: 2.5,
  center: [0, 0.05],
  // At max params (bodyScale 1.75, sheenStrength 1.5, crackSpread 1.35), the sculpted golem bust & fracture rings
  // reach ~3.0 from center and falling clay crumbs reach ~3.4 below center.
  extentMax: 4.3,
  elemental: true,
  params: {
    sheenStrength: {
      default: 0.95,
      min: 0.25,
      max: 1.5,
      about: 'Brightness of the wet clay surface gloss and dusk evaporation ribbons before they dull.',
    },
    fadeSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How swiftly dusk air dries the wet clay patches and opens the branching crack web.',
    },
    wetPatchCount: {
      default: 5,
      min: 2,
      max: 6,
      about: 'Number of glossy wet clay patches dimming patch by patch across the chest and shoulders; rounded to a whole number.',
    },
    crackSpread: {
      default: 0.95,
      min: 0.35,
      max: 1.35,
      about: 'How far the jagged drying cracks branch across the clay golem torso.',
    },
    crackWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Thickness of the hairline drying seams splitting the matte clay surface.',
    },
    bodyScale: {
      default: 1.32,
      min: 0.88,
      max: 1.75,
      about: 'Size of the sculpted clay golem bust and shoulder plate, in units.',
    },
    vaporCount: {
      default: 18,
      min: 0,
      max: 36,
      about: 'Soft dusk moisture wisps lifting from the drying clay patches; 0 for none.',
    },
    crumbCount: {
      default: 20,
      min: 6,
      max: 38,
      about: 'Dry clay flakes and crumbs breaking loose and falling under gravity as the cracks widen.',
    },
  },
  variants: {
    duskClay: {
      about: 'Warm terracotta wet clay dimming into dusty twilight slate with six soft glossy patches and drifting evening mist.',
      colors: ['#f0b97a', '#6e4532', '#b8e3ff'],
      params: { sheenStrength: 1.15, fadeSpeed: 0.85, wetPatchCount: 6, vaporCount: 26 },
    },
    kilnBaked: {
      about: 'Rapid kiln-hot drying: glowing amber fracture seams, wide deep cracks, heavy falling clay shards and no evening mist.',
      colors: ['#ff8a36', '#522114', '#ffe473'],
      speed: 1.3,
      params: { fadeSpeed: 1.65, crackSpread: 1.3, crackWidth: 1.5, crumbCount: 34, vaporCount: 0 },
    },
    moonlitSlip: {
      about: 'Slow cool silver-blue slip glaze dimming under moonlight with strong glossy ribbons, fine cracks and tall pale vapor.',
      colors: ['#8ec5ff', '#2b346b', '#e0f4ff'],
      speed: 0.78,
      params: { sheenStrength: 1.45, fadeSpeed: 0.62, crackSpread: 0.55, vaporCount: 32 },
    },
    fractureDust: {
      about: 'Exposed crimson-gold drying fracture shockwaves, flaking clay crumbs and wisps with the sculpted clay body switched off.',
      colors: ['#ff6e42', '#732c20', '#ffd86b'],
      params: { crackSpread: 1.2, crumbCount: 32, vaporCount: 24 },
      parts: { shell: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
